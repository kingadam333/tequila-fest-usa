import { NextRequest, NextResponse } from "next/server";
import type { SupabaseClient } from "@supabase/supabase-js";
import { supabaseAdmin } from "@/lib/supabase";
import { verifyAdminToken, unauthorizedResponse } from "@/lib/adminAuth";
import { isDateTBA } from "@/lib/eventSales";
import { PLAN_CITIES, itemDates, type PlanItem } from "@/lib/marketingPlan";

const db = () => supabaseAdmin as unknown as SupabaseClient;
const CITIES = ["cincinnati", "cleveland", "columbus", "phoenix"] as const;

// Admin → Email (Brevo). Read-only: each city's Brevo list, the email/SMS
// sends in the Marketing Plan, and Brevo's own campaigns (drafts + the last
// sent ones with their delivered → opened → clicked funnel). Nothing is sent
// from here; campaigns are written as drafts in Brevo and sent from there.
async function brevo(path: string) {
  const key = process.env.BREVO_API_KEY;
  if (!key) throw new Error("BREVO_API_KEY isn't set.");
  const res = await fetch(`https://api.brevo.com/v3/${path}`, {
    headers: { "api-key": key, accept: "application/json" },
    signal: AbortSignal.timeout(20_000),
    cache: "no-store",
  });
  if (!res.ok) throw new Error(`Brevo answered ${res.status} for ${path.split("?")[0]}`);
  return (await res.json()) as Record<string, unknown>;
}

type Stats = { sent?: number; delivered?: number; uniqueViews?: number; trackableViews?: number; uniqueClicks?: number; unsubscriptions?: number; hardBounces?: number; softBounces?: number; complaints?: number };
type Campaign = { id: number; name: string; subject?: string; status: string; sentDate?: string; scheduledAt?: string; createdAt?: string; recipients?: { lists?: number[] }; statistics?: { globalStats?: Stats } };

function shape(c: Campaign) {
  const s = c.statistics?.globalStats ?? {};
  return {
    id: c.id, name: c.name, subject: c.subject ?? "", status: c.status,
    date: c.sentDate || c.scheduledAt || c.createdAt || null,
    lists: c.recipients?.lists ?? [],
    sent: s.sent ?? 0, delivered: s.delivered ?? 0,
    opened: s.uniqueViews ?? 0, clicked: s.uniqueClicks ?? 0,
    unsubscribed: s.unsubscriptions ?? 0, bounced: (s.hardBounces ?? 0) + (s.softBounces ?? 0),
  };
}

export async function GET(req: NextRequest) {
  if (!verifyAdminToken(req)) return unauthorizedResponse();
  const errors: string[] = [];

  const lists = await Promise.all(CITIES.map(async (city) => {
    const id = Number(process.env[`BREVO_LIST_ID_${city.toUpperCase()}`]);
    if (!id) return { city, id: null, name: null, subscribers: null, unique: null, blocked: null };
    try {
      const l = await brevo(`contacts/lists/${id}`);
      return { city, id, name: String(l.name ?? ""), subscribers: Number(l.totalSubscribers ?? 0), unique: Number(l.uniqueSubscribers ?? 0), blocked: Number(l.totalBlacklisted ?? 0) };
    } catch (e) {
      errors.push(`${city} list: ${e instanceof Error ? e.message : e}`);
      return { city, id, name: null, subscribers: null, unique: null, blocked: null };
    }
  }));

  let sent: ReturnType<typeof shape>[] = [];
  let drafts: ReturnType<typeof shape>[] = [];
  try {
    const [s, d] = await Promise.all([
      brevo("emailCampaigns?status=sent&limit=50&sort=desc&statistics=globalStats&excludeHtmlContent=true"),
      brevo("emailCampaigns?status=draft&limit=50&sort=desc&excludeHtmlContent=true"),
    ]);
    // The Brevo account is shared with the owner's other organisations, so
    // keep only campaigns sent to a Tequila Fest list or named for it.
    const ours = new Set(lists.map((l) => l.id).filter(Boolean) as number[]);
    const isOurs = (c: Campaign) => (c.recipients?.lists ?? []).some((id) => ours.has(id)) || /teq(uila)?\s*fest/i.test(`${c.name} ${c.subject ?? ""}`);
    sent = ((s.campaigns ?? []) as Campaign[]).filter(isOurs).map(shape);
    drafts = ((d.campaigns ?? []) as Campaign[]).filter(isOurs).map(shape);
  } catch (e) { errors.push(`Campaigns: ${e instanceof Error ? e.message : e}`); }

  // Email and SMS sends from the Marketing Plan, with real dates where the
  // event date is known.
  const season = Number(req.nextUrl.searchParams.get("season") || 2027);
  const [{ data: items }, { data: events }] = await Promise.all([
    db().from("marketing_plan_items").select("*").eq("season", season).in("platform", ["email", "sms"]).order("sort_order").order("created_at"),
    db().from("events").select("city, date, date_iso").gte("date_iso", `${season}-01-01`).lt("date_iso", `${season + 1}-01-01`),
  ]);
  const eventDate: Record<string, string | null> = {};
  for (const city of PLAN_CITIES) {
    const ev = (events ?? []).find((e: { city: string }) => e.city?.toLowerCase().trim() === city) as { date: string; date_iso: string } | undefined;
    eventDate[city] = ev && !isDateTBA(ev.date) ? ev.date_iso.slice(0, 10) : null;
  }
  const planned = ((items ?? []) as PlanItem[]).map((it) => ({ ...it, ...itemDates(it, eventDate[it.city] ?? null) }));

  return NextResponse.json({ lists, sent, drafts, planned, errors });
}
