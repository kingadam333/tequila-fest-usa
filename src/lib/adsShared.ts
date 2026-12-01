// Shared pieces for Admin → Google Ads / Meta Ads. Safe in the browser (the admin page imports it); server-only crypto is in adsSeal.ts.
//
// How this works (Nov 2026): Claude writes ads as rows in `ad_drafts` (spec =
// the full ad, rationale = why). The admin page shows each draft word for word
// with the problems below; nothing reaches an ad account until an admin presses
// "Create … (paused)", and turning it on is a second, separate press. Modelled
// on the Google Ads admin in the one-million-hearts repo, with drafts in the DB
// instead of in code so new ads don't need a deploy.

export type AdPlatform = "google" | "meta";

/** A circle around a venue: people who are there, not people "interested in" it. */
export type AdLocation = { label: string; lat: number; lng: number; radiusMiles: number };

export type GoogleSearchSpec = {
  dailyBudget: number; // dollars
  locations: AdLocation[];
  negatives?: string[];
  groups: {
    name: string;
    url: string;
    path?: [string, string];
    keywords: [string, "EXACT" | "PHRASE" | "BROAD"][];
    headlines: string[];
    descriptions: string[];
  }[];
};

export type MetaCta = "BUY_TICKETS" | "LEARN_MORE" | "SHOP_NOW" | "SIGN_UP" | "GET_OFFER";

/**
 * What the campaign is for (Dec 2026):
 * - sales: ticket purchases on tequilafestusa.com (pixel Purchase). Default.
 * - video_views: ThruPlay. Cheap reach whose viewers are retargeted later.
 * - event_responses: "Going"/"Interested" on the city Page's Facebook event.
 *   Needs `eventId`; the ad opens the event instead of the website.
 */
export type MetaGoal = "sales" | "video_views" | "event_responses";
export const META_GOAL_LABEL: Record<MetaGoal, string> = { sales: "Ticket sales", video_views: "Video views (ThruPlay)", event_responses: "Facebook event responses" };
export const metaGoal = (spec: { goal?: MetaGoal }): MetaGoal => spec?.goal ?? "sales";
export const facebookEventUrl = (eventId: string) => `https://www.facebook.com/events/${eventId}/`;

// Each city has its own Facebook Page + Instagram account; ads post as that
// city (tickets are still bought on tequilafestusa.com). IDs read from the
// Graph API with the Agave Assistant token, Nov 30 2026.
export const META_CITY_IDENTITY = {
  cincinnati: { label: "Tequila Fest Cincinnati", pageId: "289936744779773", instagramUserId: "17841416520985966" },
  cleveland: { label: "Tequila Fest Cleveland", pageId: "1707054362854354", instagramUserId: "17841414381791435" },
  columbus: { label: "Tequila Fest Columbus", pageId: "1890493487887359", instagramUserId: "17841454449160953" },
  phoenix: { label: "Tequila Fest Phoenix", pageId: "1318823034904316", instagramUserId: "17841426601690911" },
} as const;
export type MetaCity = keyof typeof META_CITY_IDENTITY;

/** The ad account is shared with the owner's other businesses: the admin only
 *  ever lists or switches campaigns whose name says Tequila Fest. */
export const isTequilaFestCampaign = (name: string) => /teq(uila)?\s*fest/i.test(name);

export type MetaAdSet = {
  name: string;
  locations: AdLocation[];
  audiences?: { id: string; name: string }[];
  excludeAudiences?: { id: string; name: string }[];
  // Per-ad-set budget, in dollars (e.g. $200 for past fans, $100 for everyone
  // nearby). Use these OR the campaign budget on the spec, never both; when
  // used, every ad set needs one.
  dailyBudget?: number;
  lifetimeBudget?: number;
};

/** One card of a carousel ad. The link defaults to the ad's link. */
export type MetaCard = { imageUrl: string; headline: string; description?: string; link?: string };

/** True when the budget lives on the ad sets rather than the campaign. */
export const metaAdSetBudgets = (spec: MetaSpec) => metaAdSets(spec).some((s) => s.dailyBudget !== undefined || s.lifetimeBudget !== undefined);

/** The ad sets a Meta draft creates (the single-ad-set shape is one of them). */
export function metaAdSets(spec: MetaSpec): MetaAdSet[] {
  if (spec?.adSets?.length) return spec.adSets;
  return [{ name: "ad set", locations: spec?.locations ?? [], audiences: spec?.audiences, excludeAudiences: spec?.excludeAudiences }];
}

/** "$150 total" / "$15/day" for a Meta or Google draft. */
export function budgetLabel(spec: { dailyBudget?: number; lifetimeBudget?: number; adSets?: MetaAdSet[] }): string {
  const m = (n: number) => `$${n.toLocaleString("en-US", { maximumFractionDigits: 2 })}`;
  const sets = spec?.adSets ?? [];
  if (sets.some((s) => s.lifetimeBudget || s.dailyBudget)) {
    const total = sets.reduce((n, s) => n + (s.lifetimeBudget ?? 0), 0);
    const daily = sets.reduce((n, s) => n + (s.dailyBudget ?? 0), 0);
    return [total && `${m(total)} total`, daily && `${m(daily)}/day`].filter(Boolean).join(" + ") + " (split by ad set)";
  }
  return spec?.lifetimeBudget ? `${m(spec.lifetimeBudget)} total` : spec?.dailyBudget ? `${m(spec.dailyBudget)}/day` : "no budget";
}

export type MetaSpec = {
  city?: MetaCity; // which city's Page / Instagram the ads post as
  goal?: MetaGoal; // default "sales"
  eventId?: string; // Facebook event id — required for goal "event_responses"
  // Set exactly one, in dollars, on the campaign (Advantage campaign budget —
  // Meta splits it between the ad sets), or instead give each ad set its own
  // budget (see MetaAdSet). A total budget needs an endDate.
  dailyBudget?: number;
  lifetimeBudget?: number;
  startDate?: string; // YYYY-MM-DD; omitted = starts when turned on
  endDate?: string;
  // One ad set: use locations/audiences/excludeAudiences below. Several (e.g.
  // "past fans" + "general Cincinnati"): list them in adSets instead.
  adSets?: MetaAdSet[];
  locations?: AdLocation[];
  ageMin?: number; // never below 21 — alcohol
  ageMax?: number;
  // The owner's saved Custom/Lookalike audiences (Meta audience ids). With
  // `audiences` set, only people in them AND inside `locations` are reached.
  audiences?: { id: string; name: string }[];
  excludeAudiences?: { id: string; name: string }[]; // e.g. people who already bought
  ads: {
    name: string;
    primaryText: string;
    headline: string;
    description?: string;
    imageUrl?: string; // single-image ad; leave out when `cards` or `videoId` is set
    // Video ad: the video's id in the ad account's video library (finished
    // cuts are uploaded there first). thumbnailUrl is optional — Meta's own
    // frame is used without it.
    videoId?: string;
    thumbnailUrl?: string;
    // Carousel ad: 2–10 cards shown in this order (Meta's auto-reordering is
    // turned off, so the first card — the event creative — stays first).
    cards?: MetaCard[];
    link: string; // ignored for event_responses (the ad opens the Facebook event)
    cta?: MetaCta;
    // Only these ad sets (by name) get this ad, e.g. the VIP video in the VIP
    // ad set of a ticket campaign. Leave out to put the ad in every ad set.
    adSets?: string[];
  }[];
};

/** Does this ad go into this ad set? (No `adSets` list = every ad set.) */
export const adInAdSet = (ad: { adSets?: string[] }, setName: string) => !ad.adSets?.length || ad.adSets.includes(setName);

export type AdDraft = {
  id: string;
  platform: AdPlatform;
  name: string;
  rationale: string | null;
  spec: GoogleSearchSpec | MetaSpec;
  status: "draft" | "created" | "rejected" | "error";
  external_ids: Record<string, unknown> | null;
  last_error: string | null;
  last_check: { ok: boolean; message: string; at: string } | null;
  created_by: string;
  created_at: string;
  updated_at: string;
  launched_at: string | null;
  reviewed_at: string | null;
};

const SITE = /^https:\/\/www\.tequilafestusa\.com(\/|$)/;

function locationProblems(locations: AdLocation[] | undefined): string[] {
  if (!Array.isArray(locations) || !locations.length) return ["No locations — every Tequila Fest ad must target the area around an event."];
  return locations.flatMap((l, i) => {
    const out: string[] = [];
    if (!l || typeof l.lat !== "number" || typeof l.lng !== "number" || Math.abs(l.lat) > 90 || Math.abs(l.lng) > 180) out.push(`Location ${i + 1} has no valid latitude/longitude.`);
    if (!(l?.radiusMiles >= 1 && l.radiusMiles <= 50)) out.push(`Location ${i + 1} radius must be 1–50 miles.`);
    return out;
  });
}

function budgetProblems(dailyBudget: number): string[] {
  if (!(typeof dailyBudget === "number" && dailyBudget >= 1)) return ["Daily budget must be at least $1."];
  if (dailyBudget > 500) return [`Daily budget $${dailyBudget} is over the $500/day safety limit — split it or raise the limit in code on purpose.`];
  return [];
}

/** Google's own limits for a responsive search ad, plus this site's rules. Empty = ready. */
export function googleProblems(spec: GoogleSearchSpec): string[] {
  const p = [...budgetProblems(spec?.dailyBudget), ...locationProblems(spec?.locations)];
  if (!Array.isArray(spec?.groups) || !spec.groups.length) return [...p, "No ad groups."];
  for (const g of spec.groups) {
    const n = `Ad group "${g.name}"`;
    if (!SITE.test(g.url || "")) p.push(`${n}: the landing page must be on https://www.tequilafestusa.com.`);
    if (!(g.headlines?.length >= 3 && g.headlines.length <= 15)) p.push(`${n}: needs 3–15 headlines (has ${g.headlines?.length ?? 0}).`);
    for (const h of g.headlines ?? []) if (h.length > 30) p.push(`${n}: headline over 30 characters: "${h}" (${h.length}).`);
    if (!(g.descriptions?.length >= 2 && g.descriptions.length <= 4)) p.push(`${n}: needs 2–4 descriptions (has ${g.descriptions?.length ?? 0}).`);
    for (const d of g.descriptions ?? []) if (d.length > 90) p.push(`${n}: description over 90 characters (${d.length}).`);
    for (const part of g.path ?? []) if (part && part.length > 15) p.push(`${n}: URL path part "${part}" is over 15 characters.`);
    if (!g.keywords?.length) p.push(`${n}: no keywords.`);
    for (const [text, match] of g.keywords ?? []) {
      if (!["EXACT", "PHRASE", "BROAD"].includes(match)) p.push(`${n}: keyword "${text}" has match type "${match}".`);
      if (!text || text.length > 80 || text.split(/\s+/).length > 10) p.push(`${n}: keyword "${text}" is empty or too long (80 characters / 10 words).`);
    }
  }
  return p;
}

/** Meta's limits for a link ad plus the alcohol rules this business has to follow. Empty = ready. */
export function metaProblems(spec: MetaSpec): string[] {
  const p: string[] = [];
  const sets = metaAdSets(spec);
  const budget = (b: { dailyBudget?: number; lifetimeBudget?: number }, who: string) => {
    if (b.dailyBudget !== undefined && b.lifetimeBudget !== undefined) p.push(`${who}: set a daily budget or a total budget, not both.`);
    else if (b.lifetimeBudget !== undefined) {
      if (!(typeof b.lifetimeBudget === "number" && b.lifetimeBudget >= 10)) p.push(`${who}: total budget must be at least $10.`);
      else if (b.lifetimeBudget > 5000) p.push(`${who}: total budget $${b.lifetimeBudget} is over the $5,000 safety limit — raise it in code on purpose.`);
      if (!spec.endDate) p.push(`${who}: a total budget needs an end date.`);
      else if (typeof b.lifetimeBudget === "number") {
        // Meta refuses a total budget under about $1 a day per ad set
        // ("Budget Is Too Low") — hit Dec 1 2026 by a $50 ad set over 61 days.
        const start = spec.startDate ? Date.parse(spec.startDate + "T12:00:00Z") : Date.now();
        const days = Math.ceil((Date.parse(spec.endDate + "T12:00:00Z") - start) / 86400000) + 1;
        if (days > 0 && b.lifetimeBudget < days * 1.05) {
          p.push(`${who}: $${b.lifetimeBudget} over ${days} days is under Meta's minimum of about $1 a day — make it at least $${Math.ceil(days * 1.05)} or shorten the dates.`);
        }
      }
    } else p.push(...budgetProblems(b.dailyBudget as number).map((x) => `${who}: ${x}`));
  };
  if (metaAdSetBudgets(spec)) {
    if (spec.dailyBudget !== undefined || spec.lifetimeBudget !== undefined) p.push("Budget is set on both the campaign and the ad sets — use one.");
    for (const s of sets) budget(s, `Ad set "${s.name}"`);
  } else budget(spec ?? {}, "Campaign");
  if (sets.length > 5) p.push("At most 5 ad sets per draft.");
  for (const s of sets) {
    p.push(...locationProblems(s.locations).map((x) => (sets.length > 1 ? `Ad set "${s.name}": ${x}` : x)));
    for (const a of [...(s.audiences ?? []), ...(s.excludeAudiences ?? [])]) {
      if (!a || !/^\d{6,25}$/.test(String(a.id))) p.push(`Audience "${a?.name ?? "?"}" needs a numeric Meta audience id.`);
    }
  }
  if (spec?.ageMin !== undefined && spec.ageMin < 21) p.push("Minimum age is below 21 — alcohol ads must target 21+.");
  if (spec?.ageMax !== undefined && (spec.ageMax < 21 || spec.ageMax > 65)) p.push("Maximum age must be 21–65.");
  if (spec?.city !== undefined && !(spec.city in META_CITY_IDENTITY)) p.push(`Unknown city "${spec.city}".`);
  for (const d of [spec?.startDate, spec?.endDate]) if (d && !/^\d{4}-\d{2}-\d{2}$/.test(d)) p.push(`Date "${d}" must be YYYY-MM-DD.`);
  if (spec?.startDate && spec?.endDate && spec.endDate <= spec.startDate) p.push("End date must be after the start date.");
  const goal = metaGoal(spec);
  if (!(goal in META_GOAL_LABEL)) p.push(`Unknown goal "${spec.goal}".`);
  if (goal === "event_responses") {
    if (!/^\d{6,25}$/.test(String(spec.eventId ?? ""))) p.push("Event-response ads need the Facebook event id (eventId).");
    if (!spec.city) p.push("Event-response ads need a city — the event belongs to that city's Page.");
  } else if (spec?.eventId !== undefined) p.push("eventId only applies to goal \"event_responses\".");
  if (!Array.isArray(spec?.ads) || !spec.ads.length) return [...p, "No ads."];
  if (spec.ads.length > 10) p.push("At most 10 ads per draft.");
  const setNames = sets.map((s) => s.name);
  for (const a of spec.ads) for (const n of a.adSets ?? []) if (!setNames.includes(n)) p.push(`Ad "${a.name}" names ad set "${n}", which isn't in this draft.`);
  for (const n of setNames) if (!spec.ads.some((a) => adInAdSet(a, n))) p.push(`Ad set "${n}" has no ads.`);
  for (const a of spec.ads) {
    const n = `Ad "${a.name}"`;
    if (a.videoId !== undefined) {
      if (!/^\d{6,25}$/.test(String(a.videoId))) p.push(`${n}: videoId must be the numeric id from the ad account's video library.`);
      if (a.imageUrl || a.cards) p.push(`${n}: a video ad can't also have imageUrl or cards.`);
      if (a.thumbnailUrl && !/^https:\/\//.test(a.thumbnailUrl)) p.push(`${n}: thumbnail must be an https:// URL.`);
    } else if (goal === "video_views") p.push(`${n}: video-view campaigns need a video (videoId).`);
    if (goal === "event_responses" && a.cards) p.push(`${n}: event-response ads are a single image or a video, not a carousel.`);
    if (!a.primaryText?.trim()) p.push(`${n}: no primary text.`);
    else if (a.primaryText.length > 2200) p.push(`${n}: primary text is over 2,200 characters.`);
    if (!a.headline?.trim()) p.push(`${n}: no headline.`);
    else if (a.headline.length > 255) p.push(`${n}: headline is over 255 characters.`);
    if (a.cards !== undefined) {
      if (a.imageUrl) p.push(`${n}: a carousel uses its cards' images — remove imageUrl.`);
      if (!Array.isArray(a.cards) || a.cards.length < 2 || a.cards.length > 10) p.push(`${n}: a carousel needs 2–10 cards.`);
      for (const [i, c] of (a.cards ?? []).entries()) {
        const cn = `${n} card ${i + 1}`;
        if (!/^https:\/\//.test(c?.imageUrl || "")) p.push(`${cn}: image must be an https:// URL.`);
        if (!c?.headline?.trim()) p.push(`${cn}: no headline.`);
        else if (c.headline.length > 45) p.push(`${cn}: headline over 45 characters (${c.headline.length}) gets cut off.`);
        if (c?.description && c.description.length > 30) p.push(`${cn}: description over 30 characters (${c.description.length}).`);
        if (c?.link && !SITE.test(c.link)) p.push(`${cn}: the link must be on https://www.tequilafestusa.com.`);
      }
    } else if (a.videoId === undefined && !/^https:\/\//.test(a.imageUrl || "")) p.push(`${n}: image must be an https:// URL.`);
    if (goal !== "event_responses" && !SITE.test(a.link || "")) p.push(`${n}: the link must be on https://www.tequilafestusa.com.`);
  }
  return p;
}

/** Last-30-day row for the admin table, the same shape for both platforms. */
export type CampaignRow = {
  id: string;
  name: string;
  status: string; // ENABLED/PAUSED (Google) or ACTIVE/PAUSED (Meta), as the platform says
  type?: string;
  lifetimeBudget?: number | null; dailyBudget: number | null; // dollars
  spend: number; // dollars
  impressions: number;
  clicks: number;
  conversions: number;
  conversionValue: number;
};
