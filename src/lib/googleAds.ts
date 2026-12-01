// Google Ads API over REST, ported from the one-million-hearts admin (which
// has run against a live account since Nov 2026). Server-only.
//
// Setup (owner, once): a Google Cloud project with the Google Ads API enabled
// and API access approved (One Million Hearts' notes: developer tokens were
// retired 2026-09-09 and access now belongs to the Cloud project — set
// GOOGLE_ADS_DEVELOPER_TOKEN only if Google still asks for one), an OAuth
// client whose redirect URI is <site>/api/admin/ads/google/callback, then
// Admin → Google Ads → Connect.
import type { SupabaseClient } from "@supabase/supabase-js";
import { createHmac, randomBytes, timingSafeEqual } from "crypto";
import { type CampaignRow, type GoogleSearchSpec } from "@/lib/adsShared";
import { seal, unseal } from "@/lib/adsSeal";

const ADS_API = "https://googleads.googleapis.com/v26";
// One Google sign-in covers everything Claude works on for the owner: Ads,
// Tag Manager (edit, version, publish) and Analytics. Adding a scope means
// pressing Connect again so Google asks for the new permission.
const SCOPE = [
  "https://www.googleapis.com/auth/adwords",
  "https://www.googleapis.com/auth/tagmanager.edit.containers",
  "https://www.googleapis.com/auth/tagmanager.edit.containerversions",
  "https://www.googleapis.com/auth/tagmanager.publish",
  "https://www.googleapis.com/auth/tagmanager.readonly",
  "https://www.googleapis.com/auth/analytics.edit",
  "https://www.googleapis.com/auth/analytics.readonly",
].join(" ");

const env = () => ({
  clientId: process.env.GOOGLE_ADS_CLIENT_ID || "",
  clientSecret: process.env.GOOGLE_ADS_CLIENT_SECRET || "",
  customerId: (process.env.GOOGLE_ADS_CUSTOMER_ID || "").replace(/\D/g, ""),
  developerToken: process.env.GOOGLE_ADS_DEVELOPER_TOKEN || "",
  loginCustomerId: (process.env.GOOGLE_ADS_LOGIN_CUSTOMER_ID || "").replace(/\D/g, ""),
  appUrl: process.env.NEXT_PUBLIC_APP_URL || "https://www.tequilafestusa.com",
});

export const googleRedirectUri = () => `${env().appUrl}/api/admin/ads/google/callback`;

export function googleMissingEnv(): string[] {
  const e = env();
  return [
    !e.clientId && "GOOGLE_ADS_CLIENT_ID",
    !e.clientSecret && "GOOGLE_ADS_CLIENT_SECRET",
    !e.customerId && "GOOGLE_ADS_CUSTOMER_ID",
  ].filter(Boolean) as string[];
}

// ── connecting (OAuth) ───────────────────────────────────────────────────────
// The admin is authenticated by a header, which a browser redirect can't carry,
// so the OAuth `state` is signed with ADMIN_PASSWORD and expires in 10 minutes.

const sign = (payload: string) => createHmac("sha256", `google-ads-state:${process.env.ADMIN_PASSWORD || ""}`).update(payload).digest("base64url");

export function googleAuthUrl(): string {
  const payload = Buffer.from(JSON.stringify({ t: Date.now(), n: randomBytes(8).toString("hex") })).toString("base64url");
  const state = `${payload}.${sign(payload)}`;
  return `https://accounts.google.com/o/oauth2/v2/auth?${new URLSearchParams({
    client_id: env().clientId, redirect_uri: googleRedirectUri(), state, response_type: "code",
    scope: SCOPE, access_type: "offline", prompt: "consent",
  })}`;
}

export function googleStateValid(state: string | null): boolean {
  if (!state || !process.env.ADMIN_PASSWORD) return false;
  const [payload, sig] = state.split(".");
  if (!payload || !sig) return false;
  const expected = sign(payload);
  if (expected.length !== sig.length || !timingSafeEqual(Buffer.from(expected), Buffer.from(sig))) return false;
  try {
    const { t } = JSON.parse(Buffer.from(payload, "base64url").toString("utf8"));
    return typeof t === "number" && Date.now() - t < 10 * 60 * 1000;
  } catch {
    return false;
  }
}

async function tokenCall(params: Record<string, string>) {
  const res = await fetch("https://oauth2.googleapis.com/token", {
    method: "POST",
    headers: { "content-type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams(params),
    signal: AbortSignal.timeout(30_000),
  });
  const body = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(String(body?.error_description || body?.error || `Google answered ${res.status}.`));
  return body as Record<string, string>;
}

/** Swaps the one-time code for a lasting refresh token and stores it sealed. */
export async function connectGoogle(db: SupabaseClient, code: string) {
  const e = env();
  const tokens = await tokenCall({ grant_type: "authorization_code", client_id: e.clientId, client_secret: e.clientSecret, redirect_uri: googleRedirectUri(), code });
  if (!tokens.refresh_token) throw new Error("Google didn't return a lasting permission. Remove this app's access in your Google account settings, then connect again.");
  const { error } = await db.from("ad_connections").upsert({
    platform: "google", sealed: seal(e.clientSecret, { refreshToken: tokens.refresh_token, scope: tokens.scope || "" }),
    account_label: e.customerId, connected_at: new Date().toISOString(),
  });
  if (error) throw new Error(`Couldn't save the connection: ${error.message}`);
}

export async function googleConnected(db: SupabaseClient): Promise<{ refreshToken: string } | null> {
  const { data } = await db.from("ad_connections").select("sealed").eq("platform", "google").maybeSingle();
  return data?.sealed ? unseal<{ refreshToken: string }>(env().clientSecret, data.sealed) : null;
}

// ── calling the API ──────────────────────────────────────────────────────────

function adsError(body: unknown, status: number) {
  const first = (Array.isArray(body) ? body[0] : body) as { error?: { message?: string; details?: { errors?: { message?: string }[] }[] } } | null;
  const reasons = (first?.error?.details ?? []).flatMap((d) => (d.errors ?? []).map((e) => String(e.message ?? ""))).filter(Boolean);
  const unique = [...new Set(reasons)];
  return (unique.length ? unique.slice(0, 6).join(" ") : String(first?.error?.message ?? `Google Ads answered ${status}.`)).slice(0, 900);
}

/** A fresh (1-hour) access token from the stored refresh token. */
export async function googleAccessToken(db: SupabaseClient): Promise<string> {
  const e = env();
  const conn = await googleConnected(db);
  if (!conn) throw new Error("Google isn't connected — Admin → Google Ads → Connect.");
  const { access_token } = await tokenCall({ grant_type: "refresh_token", client_id: e.clientId, client_secret: e.clientSecret, refresh_token: conn.refreshToken });
  return access_token;
}

/** Headers the Google Ads API wants on top of the bearer token. */
export function googleAdsHeaders(): Record<string, string> {
  const e = env();
  return {
    ...(e.developerToken ? { "developer-token": e.developerToken } : {}),
    ...(e.loginCustomerId ? { "login-customer-id": e.loginCustomerId } : {}),
  };
}

/** POST to customers/<id>/<method>, or to a full resource path ("customers/…/offlineUserDataJobs/…:run"). */
export async function adsCall(db: SupabaseClient, method: string, payload: unknown) {
  const e = env();
  const access_token = await googleAccessToken(db);
  const url = method.startsWith("customers/") ? `${ADS_API}/${method}` : `${ADS_API}/customers/${e.customerId}/${method}`;
  const res = await fetch(url, {
    method: "POST",
    headers: {
      "content-type": "application/json",
      authorization: `Bearer ${access_token}`,
      ...(e.developerToken ? { "developer-token": e.developerToken } : {}),
      ...(e.loginCustomerId ? { "login-customer-id": e.loginCustomerId } : {}),
    },
    body: JSON.stringify(payload),
    signal: AbortSignal.timeout(60_000),
  });
  const body = await res.json().catch(() => null);
  if (!res.ok) throw new Error(adsError(body, res.status));
  return body;
}

type Row = Record<string, Record<string, unknown>>;

export async function adsQuery(db: SupabaseClient, query: string): Promise<Row[]> {
  const body = await adsCall(db, "googleAds:searchStream", { query });
  return (Array.isArray(body) ? body : []).flatMap((chunk: { results?: Row[] }) => chunk.results ?? []);
}

/** All of them happen or none do; with validateOnly Google only checks. */
export async function adsMutate(db: SupabaseClient, mutateOperations: Record<string, unknown>[], validateOnly = false) {
  await adsCall(db, "googleAds:mutate", { mutateOperations, validateOnly, partialFailure: false });
}

// ── reading ──────────────────────────────────────────────────────────────────

const num = (v: unknown) => Number(v ?? 0) || 0;

/** Every campaign that isn't removed, with last-30-day results (Performance Max included). */
export async function googleCampaigns(db: SupabaseClient): Promise<CampaignRow[]> {
  const base = "campaign.id, campaign.name, campaign.status, campaign.serving_status, campaign.advertising_channel_type, campaign_budget.amount_micros";
  // Two queries: a campaign with no activity has no rows once a date range is applied.
  const [all, stats] = await Promise.all([
    adsQuery(db, `SELECT ${base} FROM campaign WHERE campaign.status != 'REMOVED'`),
    adsQuery(db, `SELECT campaign.id, metrics.impressions, metrics.clicks, metrics.cost_micros, metrics.conversions, metrics.conversions_value FROM campaign WHERE campaign.status != 'REMOVED' AND segments.date DURING LAST_30_DAYS`),
  ]);
  const byId = new Map(stats.map((r) => [String(r.campaign?.id), r.metrics ?? {}]));
  return all.map((r) => {
    const m = byId.get(String(r.campaign?.id)) ?? {};
    return {
      id: String(r.campaign?.id),
      name: String(r.campaign?.name ?? ""),
      // Google keeps a finished campaign ENABLED (serving_status ENDED); show
      // it as ENDED so it doesn't read as running.
      status: r.campaign?.servingStatus === "ENDED" ? "ENDED" : String(r.campaign?.status ?? ""),
      type: String(r.campaign?.advertisingChannelType ?? ""),
      dailyBudget: r.campaignBudget?.amountMicros ? num(r.campaignBudget.amountMicros) / 1_000_000 : null,
      spend: num(m.costMicros) / 1_000_000,
      impressions: num(m.impressions),
      clicks: num(m.clicks),
      conversions: num(m.conversions),
      conversionValue: num(m.conversionsValue),
    };
  })
    // Same rule as the Meta table: hide campaigns that had ended and did nothing in the window.
    .filter((r) => r.status !== "ENDED" || r.spend > 0 || r.impressions > 0)
    .sort((a, b) => b.spend - a.spend || a.name.localeCompare(b.name));
}

// ── changing ─────────────────────────────────────────────────────────────────

export async function setGoogleCampaignStatus(db: SupabaseClient, campaignId: string, status: "ENABLED" | "PAUSED") {
  const id = campaignId.replace(/\D/g, "");
  await adsMutate(db, [{
    campaignOperation: { update: { resourceName: `customers/${env().customerId}/campaigns/${id}`, status }, updateMask: "status" },
  }]);
}

/**
 * One all-or-nothing request that creates a Search campaign from a draft:
 * budget, campaign (PAUSED, maximize conversions, Google Search only), a radius
 * around each venue, negatives, ad groups, keywords and one responsive search
 * ad per group. Temporary negative ids tie the pieces together.
 */
export function googleSearchOperations(name: string, spec: GoogleSearchSpec): Record<string, unknown>[] {
  const base = `customers/${env().customerId}`;
  let temp = 0;
  const next = (kind: string) => `${base}/${kind}/${--temp}`;
  const ops: Record<string, unknown>[] = [];

  const budget = next("campaignBudgets");
  ops.push({ campaignBudgetOperation: { create: { resourceName: budget, name: `${name} budget ${Date.now()}`, amountMicros: String(Math.round(spec.dailyBudget * 1_000_000)), deliveryMethod: "STANDARD", explicitlyShared: false } } });

  const campaign = next("campaigns");
  ops.push({
    campaignOperation: {
      create: {
        resourceName: campaign,
        name,
        status: "PAUSED",
        advertisingChannelType: "SEARCH",
        campaignBudget: budget,
        maximizeConversions: {},
        networkSettings: { targetGoogleSearch: true, targetSearchNetwork: false, targetContentNetwork: false, targetPartnerSearchNetwork: false },
        // People who are in the area, not people merely interested in it.
        geoTargetTypeSetting: { positiveGeoTargetType: "PRESENCE", negativeGeoTargetType: "PRESENCE" },
        containsEuPoliticalAdvertising: "DOES_NOT_CONTAIN_EU_POLITICAL_ADVERTISING",
      },
    },
  });
  for (const l of spec.locations) {
    ops.push({
      campaignCriterionOperation: {
        create: {
          campaign,
          proximity: {
            geoPoint: { latitudeInMicroDegrees: Math.round(l.lat * 1_000_000), longitudeInMicroDegrees: Math.round(l.lng * 1_000_000) },
            radius: l.radiusMiles,
            radiusUnits: "MILES",
          },
        },
      },
    });
  }
  for (const text of spec.negatives ?? []) ops.push({ campaignCriterionOperation: { create: { campaign, negative: true, keyword: { text, matchType: "PHRASE" } } } });

  for (const g of spec.groups) {
    const adGroup = next("adGroups");
    ops.push({ adGroupOperation: { create: { resourceName: adGroup, campaign, name: g.name, status: "ENABLED", type: "SEARCH_STANDARD" } } });
    for (const [text, matchType] of g.keywords) ops.push({ adGroupCriterionOperation: { create: { adGroup, status: "ENABLED", keyword: { text, matchType } } } });
    ops.push({
      adGroupAdOperation: {
        create: {
          adGroup,
          status: "ENABLED",
          ad: {
            finalUrls: [g.url],
            responsiveSearchAd: {
              headlines: g.headlines.map((text) => ({ text })),
              descriptions: g.descriptions.map((text) => ({ text })),
              ...(g.path?.[0] ? { path1: g.path[0] } : {}),
              ...(g.path?.[1] ? { path2: g.path[1] } : {}),
            },
          },
        },
      },
    });
  }
  return ops;
}

/** Finds the campaign a draft just created, by its exact name. */
export async function googleCampaignIdByName(db: SupabaseClient, name: string): Promise<string | null> {
  const rows = await adsQuery(db, `SELECT campaign.id, campaign.name FROM campaign WHERE campaign.status != 'REMOVED' AND campaign.name = '${name.replace(/\\/g, "\\\\").replace(/'/g, "\\'")}'`);
  return rows[0]?.campaign?.id ? String(rows[0].campaign.id) : null;
}
