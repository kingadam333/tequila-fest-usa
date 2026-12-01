// Meta (Facebook + Instagram) ads through the Marketing API. Server-only.
//
// Setup (owner, once): in Meta Business Settings create a System User with
// access to the ad account and the Facebook Page, generate a token with
// ads_management + ads_read (+ pages_read_engagement, business_management),
// and set META_ADS_ACCESS_TOKEN, META_AD_ACCOUNT_ID (act_… or the number) and
// META_PAGE_ID (fallback when a draft has no city) in Vercel, then redeploy. META_PIXEL_ID defaults to the pixel
// GTM already fires (1559821735737152). Optional: META_INSTAGRAM_USER_ID to
// show the ads from the Instagram account, META_GRAPH_VERSION to move API
// versions.
//
// Alcohol: every ad set targets 21+ (Meta's alcohol policy requires age
// targeting at or above the local legal age), and optimises for the pixel's
// Purchase event — the same `purchase` the site already sends through GTM.
import { META_CITY_IDENTITY, adInAdSet, facebookEventUrl, isTequilaFestCampaign, metaAdSetBudgets, metaAdSets, metaGoal, type CampaignRow, type MetaAdSet, type MetaSpec } from "@/lib/adsShared";

const env = () => ({
  token: process.env.META_ADS_ACCESS_TOKEN || "",
  account: (process.env.META_AD_ACCOUNT_ID || "").replace(/^act_/, "").replace(/\D/g, ""),
  pageId: process.env.META_PAGE_ID || "",
  pixelId: process.env.META_PIXEL_ID || process.env.NEXT_PUBLIC_META_PIXEL_ID || "1559821735737152",
  instagramUserId: process.env.META_INSTAGRAM_USER_ID || "",
  version: process.env.META_GRAPH_VERSION || "v23.0",
});

export function metaMissingEnv(): string[] {
  const e = env();
  return [!e.token && "META_ADS_ACCESS_TOKEN", !e.account && "META_AD_ACCOUNT_ID"].filter(Boolean) as string[];
}

export const metaAccountId = () => env().account;
export const metaAccountLabel = () => (env().account ? `act_${env().account}` : "");

type Json = Record<string, unknown>;

export async function graph(path: string, opts: { method?: "GET" | "POST" | "DELETE"; params?: Json } = {}): Promise<Json> {
  const e = env();
  const method = opts.method ?? "GET";
  // Token in a header, not the query string, so it never lands in URL logs.
  const params = new URLSearchParams();
  for (const [k, v] of Object.entries(opts.params ?? {})) {
    if (v === undefined) continue;
    params.set(k, typeof v === "string" ? v : JSON.stringify(v));
  }
  const url = `https://graph.facebook.com/${e.version}/${path}`;
  const res = await fetch(method === "GET" ? `${url}?${params}` : url, {
    method,
    headers: { authorization: `Bearer ${e.token}`, ...(method === "GET" ? {} : { "content-type": "application/x-www-form-urlencoded" }) },
    ...(method === "GET" ? {} : { body: params }),
    signal: AbortSignal.timeout(60_000),
  });
  const body = (await res.json().catch(() => ({}))) as Json & { error?: { message?: string; error_user_title?: string; error_user_msg?: string } };
  if (!res.ok || body.error) {
    const err = body.error ?? {};
    throw new Error([err.error_user_title, err.error_user_msg || err.message || `Meta answered ${res.status}.`].filter(Boolean).join(": ").slice(0, 900));
  }
  return body;
}

const num = (v: unknown) => Number(v ?? 0) || 0;
const PURCHASE_TYPES = ["omni_purchase", "purchase", "offsite_conversion.fb_pixel_purchase"];
const pick = (list: unknown) => {
  const arr = (Array.isArray(list) ? list : []) as { action_type?: string; value?: string }[];
  for (const t of PURCHASE_TYPES) {
    const hit = arr.find((a) => a.action_type === t);
    if (hit) return num(hit.value);
  }
  return 0;
};

/** Campaigns that aren't deleted, with last-30-day results. */
export async function metaCampaigns(): Promise<CampaignRow[]> {
  const body = await graph(`act_${env().account}/campaigns`, {
    params: {
      fields: "id,name,status,effective_status,objective,daily_budget,lifetime_budget,adsets.limit(50){end_time,lifetime_budget,daily_budget},insights.date_preset(last_30d){spend,impressions,clicks,actions,action_values}",
      limit: "200",
    },
  });
  const rows = ((body.data ?? []) as Json[]).filter((c) => isTequilaFestCampaign(String(c.name ?? "")));
  return rows.map((c) => {
    const ins = (((c.insights as Json)?.data as Json[]) ?? [])[0] ?? {};
    // Meta leaves a campaign "ACTIVE" after every ad set's end date has passed
    // (Ads Manager shows "Completed" in its Delivery column instead). Without
    // this, finished 2026 campaigns read as Active with $0 spend.
    const sets = ((c.adsets as Json)?.data as Json[]) ?? [];
    // Budgets set per ad set (e.g. $200 past fans + $100 general) leave the
    // campaign's own budget empty; show their sum instead of "–".
    const setSum = (k: string) => sets.reduce((n, s) => n + num(s[k]), 0) / 100;
    const ends = sets.map((s) => (s.end_time ? Date.parse(String(s.end_time)) : NaN));
    const ended = ends.length > 0 && ends.every((t) => Number.isFinite(t) && t < Date.now());
    return {
      id: String(c.id),
      name: String(c.name ?? ""),
      status: ended ? "ENDED" : String(c.effective_status ?? c.status ?? ""),
      type: String(c.objective ?? ""),
      dailyBudget: c.daily_budget ? num(c.daily_budget) / 100 : setSum("daily_budget") || null,
      lifetimeBudget: c.lifetime_budget ? num(c.lifetime_budget) / 100 : setSum("lifetime_budget") || null,
      spend: num(ins.spend),
      impressions: num(ins.impressions),
      clicks: num(ins.clicks),
      conversions: pick(ins.actions),
      conversionValue: pick(ins.action_values),
    };
  })
    // "Last 30 days" means campaigns that ran in that window or are still to
    // run: drop ones whose ad sets all ended before it and that spent nothing
    // in it (the 2026 Cleveland/Columbus campaigns that ended in Jul/Aug).
    .filter((r) => r.status !== "ENDED" || r.spend > 0 || r.impressions > 0)
    .sort((a, b) => b.spend - a.spend || a.name.localeCompare(b.name));
}

// Goal → campaign objective and ad-set optimisation. Each pair was checked
// against Meta with validate_only on Dec 1 2026: EVENT_RESPONSES is only
// accepted with destination_type ON_EVENT; THRUPLAY under OUTCOME_AWARENESS.
const OBJECTIVE = { sales: "OUTCOME_SALES", video_views: "OUTCOME_AWARENESS", event_responses: "OUTCOME_ENGAGEMENT" } as const;
function adSetGoal(spec: MetaSpec, pageId: string) {
  const goal = metaGoal(spec);
  if (goal === "video_views") return { optimization_goal: "THRUPLAY", promoted_object: { page_id: pageId } };
  if (goal === "event_responses") return { optimization_goal: "EVENT_RESPONSES", destination_type: "ON_EVENT", promoted_object: { page_id: pageId } };
  return { optimization_goal: "OFFSITE_CONVERSIONS", promoted_object: { pixel_id: env().pixelId, custom_event_type: "PURCHASE" } };
}

const campaignParams = (name: string, spec: MetaSpec) => ({
  name,
  objective: OBJECTIVE[metaGoal(spec)],
  status: "PAUSED",
  special_ad_categories: [],
  buying_type: "AUCTION",
  ...(metaAdSetBudgets(spec)
    ? // Budgets live on the ad sets; Meta requires saying whether they may share.
      { is_adset_budget_sharing_enabled: false }
    : {
        // cents; Advantage campaign budget (Meta splits it across the ad sets)
        ...(spec.lifetimeBudget
          ? { lifetime_budget: String(Math.round(spec.lifetimeBudget * 100)) }
          : { daily_budget: String(Math.round((spec.dailyBudget ?? 0) * 100)) }),
        bid_strategy: "LOWEST_COST_WITHOUT_CAP",
      }),
});

const cents = (n: number) => String(Math.round(n * 100));
const adSetBudget = (set: MetaAdSet) =>
  set.lifetimeBudget !== undefined
    ? { lifetime_budget: cents(set.lifetimeBudget), bid_strategy: "LOWEST_COST_WITHOUT_CAP" }
    : set.dailyBudget !== undefined
      ? { daily_budget: cents(set.dailyBudget), bid_strategy: "LOWEST_COST_WITHOUT_CAP" }
      : {};

/** Every image a draft uses (single-image ads, carousel cards, video thumbnails). */
const adImages = (spec: MetaSpec) =>
  spec.ads.flatMap((ad) =>
    ad.videoId
      ? ad.thumbnailUrl ? [{ label: `${ad.name} thumbnail`, url: ad.thumbnailUrl }] : []
      : ad.cards?.length ? ad.cards.map((c, i) => ({ label: `${ad.name} card ${i + 1}`, url: c.imageUrl })) : [{ label: ad.name, url: ad.imageUrl ?? "" }]);

/** A library video must be finished processing before an ad can use it. */
async function videoInfo(videoId: string) {
  const v = await graph(videoId, { params: { fields: "status,picture,length,title" } });
  const status = String(((v.status as Json)?.video_status) ?? "");
  return { ready: status === "ready", status, picture: String(v.picture ?? ""), length: num(v.length), title: String(v.title ?? "") };
}

/** Thumbnails/lengths for the admin preview; a missing video comes back as null. */
export async function metaVideoPreviews(ids: string[]): Promise<Record<string, { picture: string; length: number; status: string } | null>> {
  const out: Record<string, { picture: string; length: number; status: string } | null> = {};
  for (const id of [...new Set(ids)].slice(0, 30)) {
    try { const v = await videoInfo(id); out[id] = { picture: v.picture, length: v.length, status: v.status }; } catch { out[id] = null; }
  }
  return out;
}

const targeting = (spec: MetaSpec, set: MetaAdSet) => ({
  geo_locations: {
    custom_locations: set.locations.map((l) => ({ latitude: l.lat, longitude: l.lng, radius: l.radiusMiles, distance_unit: "mile" })),
  },
  age_min: Math.max(21, spec.ageMin ?? 21),
  ...(spec.ageMax ? { age_max: spec.ageMax } : {}),
  ...(set.audiences?.length ? { custom_audiences: set.audiences.map((a) => ({ id: a.id })) } : {}),
  ...(set.excludeAudiences?.length ? { excluded_custom_audiences: set.excludeAudiences.map((a) => ({ id: a.id })) } : {}),
  // Keep Meta from widening the audience past the 21+ / location limits above.
  targeting_automation: { advantage_audience: 0 },
  // Event RSVPs happen on Facebook only.
  ...(metaGoal(spec) === "event_responses" ? { publisher_platforms: ["facebook"] } : {}),
});

/** Meta checks the campaign without creating it; every image must also load. */
/** The Page/Instagram the ads post as: the draft's city, else META_PAGE_ID. */
function identity(spec: MetaSpec) {
  const e = env();
  const who = spec.city ? META_CITY_IDENTITY[spec.city] : { pageId: e.pageId, instagramUserId: e.instagramUserId };
  if (!who?.pageId) throw new Error("No Facebook Page for this draft — set its city (cincinnati, cleveland, columbus or phoenix).");
  return who;
}
// Campaign names must say Tequila Fest so the admin can tell ours apart in the shared ad account.
const campaignName = (name: string) => (isTequilaFestCampaign(name) ? name : `Tequila Fest — ${name}`);

export async function metaCheck(name: string, spec: MetaSpec): Promise<string> {
  identity(spec);
  name = campaignName(name);
  await graph(`act_${env().account}/campaigns`, { method: "POST", params: { ...campaignParams(name, spec), execution_options: ["validate_only"] } });
  for (const ad of spec.ads) if (ad.videoId) {
    const v = await videoInfo(ad.videoId).catch(() => null);
    if (!v) throw new Error(`Video ${ad.videoId} for "${ad.name}" isn't in the ad account's video library.`);
    if (!v.ready) throw new Error(`Video ${ad.videoId} for "${ad.name}" is still processing (${v.status}) — try again in a few minutes.`);
  }
  if (metaGoal(spec) === "event_responses") {
    const ev = await graph(String(spec.eventId), { params: { fields: "name,start_time,is_canceled" } }).catch(() => null);
    if (!ev) throw new Error(`Facebook event ${spec.eventId} can't be read — check the id and that it belongs to the city's Page.`);
    if (ev.is_canceled) throw new Error(`Facebook event "${ev.name}" is cancelled.`);
    if (Date.parse(String(ev.start_time)) < Date.now()) throw new Error(`Facebook event "${ev.name}" has already started or passed.`);
  }
  for (const img of adImages(spec)) {
    const res = await fetch(img.url, { method: "GET", signal: AbortSignal.timeout(20_000) });
    const type = res.headers.get("content-type") || "";
    if (!res.ok || !type.startsWith("image/")) throw new Error(`The image for "${img.label}" didn't load as an image (${res.status} ${type || "no type"}).`);
  }
  return "Meta accepted the campaign settings; every image loads and every video is ready. Ad text is reviewed by Meta when the ads are created.";
}

async function uploadImage(url: string): Promise<string> {
  const res = await fetch(url, { signal: AbortSignal.timeout(30_000) });
  if (!res.ok) throw new Error(`Couldn't download ${url} (${res.status}).`);
  const bytes = Buffer.from(await res.arrayBuffer()).toString("base64");
  const body = await graph(`act_${env().account}/adimages`, { method: "POST", params: { bytes } });
  const first = Object.values((body.images ?? {}) as Record<string, { hash?: string }>)[0];
  if (!first?.hash) throw new Error("Meta didn't return an image hash.");
  return first.hash;
}

/**
 * Creates campaign → ad set → creatives → ads, everything PAUSED. If any step
 * fails the campaign is deleted again, so a half-built campaign never sits in
 * the account.
 */
export async function metaCreate(name: string, spec: MetaSpec) {
  const e = env();
  const who = identity(spec);
  name = campaignName(name);
  const campaign = await graph(`act_${e.account}/campaigns`, { method: "POST", params: campaignParams(name, spec) });
  const campaignId = String(campaign.id);
  try {
    // Creatives are made once and shared by every ad set's copy of each ad.
    const creativeIds: string[] = [];
    const hashes = new Map<string, string>(); // the same image is uploaded once
    const hashFor = async (url: string) => {
      if (!hashes.has(url)) hashes.set(url, await uploadImage(url));
      return hashes.get(url)!;
    };
    const goal = metaGoal(spec);
    const eventLink = goal === "event_responses" ? facebookEventUrl(String(spec.eventId)) : "";
    for (const ad of spec.ads) {
      const cta = ad.cta || "BUY_TICKETS";
      if (ad.videoId) {
        const v = await videoInfo(ad.videoId);
        if (!v.ready) throw new Error(`Video ${ad.videoId} for "${ad.name}" is still processing.`);
        const videoData = {
          video_id: ad.videoId,
          ...(ad.thumbnailUrl ? { image_hash: await hashFor(ad.thumbnailUrl) } : { image_url: v.picture }),
          message: ad.primaryText,
          title: ad.headline,
          ...(ad.description ? { link_description: ad.description } : {}),
          call_to_action: goal === "event_responses"
            ? { type: "EVENT_RSVP", value: { event_id: String(spec.eventId) } }
            : { type: cta, value: { link: ad.link } },
        };
        const creative = await graph(`act_${e.account}/adcreatives`, {
          method: "POST",
          params: {
            name: `${name} — ${ad.name}`,
            object_story_spec: { page_id: who.pageId, ...(who.instagramUserId && goal !== "event_responses" ? { instagram_user_id: who.instagramUserId } : {}), video_data: videoData },
          },
        });
        creativeIds.push(String(creative.id));
        continue;
      }
      const linkData = goal === "event_responses"
        ? {
            link: eventLink,
            event_id: String(spec.eventId),
            message: ad.primaryText,
            name: ad.headline,
            ...(ad.description ? { description: ad.description } : {}),
            image_hash: await hashFor(ad.imageUrl ?? ""),
          }
        : ad.cards?.length
        ? {
            link: ad.link,
            message: ad.primaryText,
            child_attachments: await Promise.all(ad.cards.map(async (c) => ({
              link: c.link || ad.link,
              image_hash: await hashFor(c.imageUrl),
              name: c.headline,
              ...(c.description ? { description: c.description } : {}),
              call_to_action: { type: cta, value: { link: c.link || ad.link } },
            }))),
            // Keep the cards in the order given (event creative first) and
            // don't add Meta's extra "see more" end card.
            multi_share_optimized: false,
            multi_share_end_card: false,
            call_to_action: { type: cta, value: { link: ad.link } },
          }
        : {
            link: ad.link,
            message: ad.primaryText,
            name: ad.headline,
            ...(ad.description ? { description: ad.description } : {}),
            image_hash: await hashFor(ad.imageUrl ?? ""),
            call_to_action: { type: cta, value: { link: ad.link } },
          };
      const creative = await graph(`act_${e.account}/adcreatives`, {
        method: "POST",
        params: {
          name: `${name} — ${ad.name}`,
          object_story_spec: {
            page_id: who.pageId,
            // RSVPs only exist on Facebook, so event ads post from the Page alone.
            ...(who.instagramUserId && goal !== "event_responses" ? { instagram_user_id: who.instagramUserId } : {}),
            link_data: linkData,
          },
        },
      });
      creativeIds.push(String(creative.id));
    }
    const adSetIds: string[] = [];
    const adIds: string[] = [];
    for (const set of metaAdSets(spec)) {
      const adSet = await graph(`act_${e.account}/adsets`, {
        method: "POST",
        params: {
          name: `${name} — ${set.name}`,
          campaign_id: campaignId,
          status: "ACTIVE",
          billing_event: "IMPRESSIONS",
          ...adSetGoal(spec, who.pageId),
          targeting: targeting(spec, set),
          ...adSetBudget(set),
          ...(spec.startDate ? { start_time: `${spec.startDate}T00:00:00-0500` } : {}),
          ...(spec.endDate ? { end_time: `${spec.endDate}T23:59:00-0500` } : {}),
        },
      });
      adSetIds.push(String(adSet.id));
      for (const [i, ad] of spec.ads.entries()) {
        if (!adInAdSet(ad, set.name)) continue;
        const created = await graph(`act_${e.account}/ads`, {
          method: "POST",
          params: { name: `${set.name} — ${ad.name}`, adset_id: String(adSet.id), creative: { creative_id: creativeIds[i] }, status: "ACTIVE" },
        });
        adIds.push(String(created.id));
      }
    }
    return { campaignId, adSetIds, creativeIds, adIds };
  } catch (err) {
    await graph(campaignId, { method: "DELETE" }).catch(() => {});
    throw err;
  }
}

/**
 * ACTIVE also switches on any paused ad sets and ads. Since Dec 1 2026 drafts
 * create the ad sets and ads ACTIVE under a PAUSED campaign (the campaign alone
 * keeps everything from spending), so this is normally one call: switching
 * every child on one by one hit Meta's per-ad-account rate limit ("Ad Account
 * Has Too Many API Calls") on a 3-ad-set, 9-ad campaign. Campaigns created
 * before then still have paused children, which this turns on. PAUSED stops the
 * campaign only, so turning it back on resumes exactly what was running.
 */
export async function setMetaCampaignStatus(campaignId: string, status: "ACTIVE" | "PAUSED") {
  const id = campaignId.replace(/\D/g, "");
  const camp = await graph(id, { params: { fields: "name,account_id" } });
  if (String(camp.account_id ?? "") !== env().account || !isTequilaFestCampaign(String(camp.name ?? ""))) {
    throw new Error("That campaign isn't a Tequila Fest campaign in this ad account — change it in Ads Manager.");
  }
  if (status === "ACTIVE") {
    for (const edge of ["adsets", "ads"]) {
      const children = ((await graph(`${id}/${edge}`, { params: { fields: "id,status", limit: "200" } })).data ?? []) as Json[];
      for (const c of children) if (c.status === "PAUSED") await graph(String(c.id), { method: "POST", params: { status: "ACTIVE" } });
    }
  }
  await graph(id, { method: "POST", params: { status } });
}
