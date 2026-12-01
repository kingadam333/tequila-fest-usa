// Meta Conversions API — server-side Purchase events, sent from the Stripe
// webhook once an order is saved. Server-only.
//
// Why this exists (Dec 2026): Meta had received ZERO server events. The
// Conversions API was meant to run through a server-side GTM container on
// Cloud Run, and that container was answering 503 — so only the browser
// pixel reached Meta, and any buyer who blocked it or closed the tab before
// the confirmation page loaded was invisible to ad optimisation.
//
// De-duplication: the browser pixel fires the same Purchase. Meta merges the
// two only when event_name AND event_id match, so both sides use
// metaPurchaseEventId(orderNumber) — PurchaseDataLayerPush puts it in
// eventModel.event_id, and the GTM Meta tag must read it for purchases.
// Until that GTM change is live the two ids differ and Meta would count every
// sale twice, so sending is OFF unless META_CAPI_PURCHASES=on.
//
// This is not the old direct-CAPI code that was deleted in 2026: that one
// fired alongside GTM's tags with no shared event_id. This one shares it.
import { createHash } from "crypto";

export const metaPurchaseEventId = (orderNumber: string) => `purchase_${orderNumber}`;

/** Browser details captured at checkout start, carried in Stripe metadata. */
export type MetaBrowserContext = { fbp?: string; fbc?: string; clientIp?: string; clientUa?: string };

/** Reads the browser details from a checkout request, sized for Stripe metadata (500 chars/value). */
export function metaBrowserContext(req: { headers: Headers; cookies: { get(name: string): { value: string } | undefined } }): Record<string, string> {
  const ip = (req.headers.get("cf-connecting-ip") || req.headers.get("x-forwarded-for") || "").split(",")[0].trim();
  return {
    fbp: (req.cookies.get("_fbp")?.value || "").slice(0, 200),
    fbc: (req.cookies.get("_fbc")?.value || "").slice(0, 300),
    clientIp: ip.slice(0, 64),
    clientUa: (req.headers.get("user-agent") || "").slice(0, 450),
  };
}

type Purchase = {
  orderNumber: string;
  value: number; // dollars, what the buyer paid
  email?: string | null;
  phone?: string | null;
  name?: string | null;
  address?: { city?: string | null; state?: string | null; postal_code?: string | null; country?: string | null } | null;
  contentName: string;
  quantity?: number;
  sourcePath: string; // the page that shows the confirmation, e.g. /ticket-confirmation
  browser?: MetaBrowserContext;
};

const sha = (s: string) => createHash("sha256").update(s).digest("hex");
const norm = (s?: string | null) => (s || "").trim().toLowerCase();
const hashed = (s?: string | null, clean: (x: string) => string = norm) => {
  const v = clean(s || "");
  return v ? [sha(v)] : undefined;
};
const phoneDigits = (p: string) => {
  const d = p.replace(/\D/g, "");
  return d.length === 10 ? `1${d}` : d; // US numbers need the country code
};

export const metaCapiEnabled = () => (process.env.META_CAPI_PURCHASES || "").toLowerCase() === "on";

/** Sends one Purchase. Never throws — a tracking failure must not fail the webhook. */
export async function sendMetaPurchase(p: Purchase): Promise<{ ok: boolean; skipped?: string; error?: string }> {
  if (!metaCapiEnabled()) return { ok: false, skipped: "META_CAPI_PURCHASES is not on" };
  const token = process.env.META_ADS_ACCESS_TOKEN;
  const pixel = process.env.META_PIXEL_ID || process.env.NEXT_PUBLIC_META_PIXEL_ID || "1559821735737152";
  if (!token) return { ok: false, skipped: "META_ADS_ACCESS_TOKEN not set" };

  const [first, ...rest] = (p.name || "").trim().split(/\s+/);
  const b = p.browser || {};
  const event = {
    event_name: "Purchase",
    event_time: Math.floor(Date.now() / 1000),
    event_id: metaPurchaseEventId(p.orderNumber),
    action_source: "website",
    event_source_url: `${process.env.NEXT_PUBLIC_SITE_URL || "https://www.tequilafestusa.com"}${p.sourcePath}`,
    user_data: {
      em: hashed(p.email),
      ph: hashed(p.phone, phoneDigits),
      fn: hashed(first),
      ln: hashed(rest.join(" ")),
      ct: hashed(p.address?.city, (s) => norm(s).replace(/[^a-z]/g, "")),
      st: hashed(p.address?.state, (s) => norm(s).replace(/[^a-z]/g, "")),
      zp: hashed(p.address?.postal_code, (s) => norm(s).replace(/\s/g, "").slice(0, 5)),
      country: hashed(p.address?.country || "us"),
      external_id: hashed(p.email),
      ...(b.fbp ? { fbp: b.fbp } : {}),
      ...(b.fbc ? { fbc: b.fbc } : {}),
      ...(b.clientIp ? { client_ip_address: b.clientIp } : {}),
      ...(b.clientUa ? { client_user_agent: b.clientUa } : {}),
    },
    custom_data: {
      currency: "USD",
      value: Math.round(p.value * 100) / 100,
      order_id: p.orderNumber,
      content_name: p.contentName,
      content_type: "product",
      num_items: p.quantity ?? 1,
    },
  };

  try {
    const res = await fetch(`https://graph.facebook.com/${process.env.META_GRAPH_VERSION || "v23.0"}/${pixel}/events`, {
      method: "POST",
      headers: { "content-type": "application/json", authorization: `Bearer ${token}` },
      // META_CAPI_TEST_CODE (from Events Manager → Test events) marks events as
      // test traffic that Meta doesn't count — for checking a setup, never leave set.
      body: JSON.stringify({ data: [event], ...(process.env.META_CAPI_TEST_CODE ? { test_event_code: process.env.META_CAPI_TEST_CODE } : {}) }),
      signal: AbortSignal.timeout(8000),
    });
    const body = (await res.json().catch(() => ({}))) as { events_received?: number; error?: { message?: string } };
    if (!res.ok || !body.events_received) {
      const error = (body.error?.message || `Meta answered ${res.status}`).slice(0, 300);
      console.error(`[meta-capi] Purchase ${p.orderNumber} not accepted:`, error);
      return { ok: false, error };
    }
    console.log(`[meta-capi] Purchase ${p.orderNumber} sent ($${event.custom_data.value})`);
    return { ok: true };
  } catch (err) {
    const error = err instanceof Error ? err.message : String(err);
    console.error(`[meta-capi] Purchase ${p.orderNumber} failed:`, error);
    return { ok: false, error };
  }
}
