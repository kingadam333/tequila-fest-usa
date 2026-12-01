import { NextRequest, NextResponse } from "next/server";
import type { SupabaseClient } from "@supabase/supabase-js";
import { supabaseAdmin } from "@/lib/supabase";
import { verifyAdminToken, unauthorizedResponse } from "@/lib/adminAuth";
import { isDateTBA } from "@/lib/eventSales";
import { PLAN_CITIES, parsePlanInput, planTemplate, type PlanCity } from "@/lib/marketingPlan";

const db = () => supabaseAdmin as unknown as SupabaseClient;

// Admin → Marketing Plan. GET: every item for a season plus each city's event
// date (null while it is To Be Announced, so offset-timed items show "TBA").
export async function GET(req: NextRequest) {
  if (!verifyAdminToken(req)) return unauthorizedResponse();
  const season = Number(req.nextUrl.searchParams.get("season") || 2027);

  const [{ data: items, error }, { data: events }, { data: drafts }] = await Promise.all([
    db().from("marketing_plan_items").select("*").eq("season", season).order("sort_order").order("created_at"),
    db().from("events").select("city, date, date_iso, status").gte("date_iso", `${season}-01-01`).lt("date_iso", `${season + 1}-01-01`),
    db().from("ad_drafts").select("id, name, platform, status"),
  ]);
  if (error) return NextResponse.json({ error: error.message }, { status: 500 });

  const eventDates: Record<string, { date: string | null; label: string; status: string } | null> = {};
  for (const city of PLAN_CITIES) {
    const ev = (events ?? []).find((e: { city: string }) => e.city?.toLowerCase().trim() === city) as { date: string; date_iso: string; status: string } | undefined;
    eventDates[city] = ev ? { date: isDateTBA(ev.date) ? null : ev.date_iso.slice(0, 10), label: ev.date, status: ev.status } : null;
  }
  return NextResponse.json({ season, items: items ?? [], eventDates, drafts: drafts ?? [] });
}

// POST { action: "seed", city, season } loads the standard plan for a city that
// has none yet; anything else creates one item.
export async function POST(req: NextRequest) {
  if (!verifyAdminToken(req)) return unauthorizedResponse();
  const body = await req.json().catch(() => ({}));

  if (body.action === "seed") {
    const city = body.city as PlanCity;
    const season = Number(body.season || 2027);
    if (!PLAN_CITIES.includes(city)) return NextResponse.json({ error: "Unknown city" }, { status: 400 });
    const { count } = await db().from("marketing_plan_items").select("id", { count: "exact", head: true }).eq("city", city).eq("season", season);
    if (count) return NextResponse.json({ error: "This city already has a plan — edit it instead." }, { status: 409 });
    const rows = planTemplate(city).map(t => ({ ...t, city, season }));
    const { error } = await db().from("marketing_plan_items").insert(rows);
    if (error) return NextResponse.json({ error: error.message }, { status: 500 });
    return NextResponse.json({ ok: true, added: rows.length });
  }

  const parsed = parsePlanInput(body, false);
  if ("error" in parsed) return NextResponse.json({ error: parsed.error }, { status: 400 });
  const { data, error } = await db().from("marketing_plan_items").insert(parsed.data).select().single();
  if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  return NextResponse.json({ item: data });
}
