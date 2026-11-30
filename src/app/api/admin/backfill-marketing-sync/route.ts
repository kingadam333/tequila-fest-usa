import { NextRequest, NextResponse } from "next/server";
import type { SupabaseClient } from "@supabase/supabase-js";
import { verifyAdminToken, unauthorizedResponse } from "@/lib/adminAuth";
import { supabaseAdmin } from "@/lib/supabase";
import { fetchAllRows } from "@/lib/fetchAllRows";
import { syncTicketBuyerToBrevo, syncTicketBuyerToTextMagic } from "@/lib/marketingSync";

// ~1,400 buyers × two external calls; run in small parallel batches and allow
// the full 5 minutes.
export const maxDuration = 300;

// Pushes every paid ticket buyer into their city's Brevo + TextMagic list.
// Safe to re-run: Brevo updates existing contacts (updateEnabled) and
// TextMagic answers "already on file" for known numbers.
//
// Rewritten Nov 30 2026. The first version (Jul 7) ran while the Brevo sync
// still sent unformatted phone numbers, which Brevo rejects along with the
// whole contact — and it counted every buyer as "synced" regardless, because
// the sync function returned nothing. A check on Nov 30 found 105 of 297
// Cincinnati 2026 buyers and 572 of 800 Cleveland 2026 buyers missing from
// their lists. It also read orders with one unpaginated select (1,000-row
// cap; there are 1,536 paid orders) and joined phones with a huge .in() list.
type Order = { customer_email: string | null; customer_name: string | null; event_city: string | null };
type Account = { email: string | null; phone: string | null };

export async function POST(req: NextRequest) {
  if (!verifyAdminToken(req)) return unauthorizedResponse();
  const db = supabaseAdmin as unknown as SupabaseClient;
  const city = (req.nextUrl.searchParams.get("city") || "").trim().toLowerCase();
  // Worked through in chunks (?offset=) so each request stays well inside the
  // function time limit now that Brevo calls go a few at a time.
  const offset = Math.max(0, Number(req.nextUrl.searchParams.get("offset")) || 0);
  const CHUNK = 150;

  let orders: Order[];
  let accounts: Account[];
  try {
    [orders, accounts] = await Promise.all([
      fetchAllRows<Order>((from, to) => {
        let q = db.from("ticket_orders").select("customer_email, customer_name, event_city").eq("status", "paid").order("created_at", { ascending: true });
        if (city) q = q.ilike("event_city", city);
        return q.range(from, to);
      }),
      fetchAllRows<Account>((from, to) => db.from("customer_accounts").select("email, phone").not("phone", "is", null).order("id").range(from, to)),
    ]);
  } catch (err) {
    return NextResponse.json({ error: (err as { message?: string })?.message || "Could not read orders" }, { status: 500 });
  }

  const phoneByEmail = new Map(accounts.filter((a) => a.email && a.phone).map((a) => [a.email!.trim().toLowerCase(), a.phone!]));

  // One push per buyer per city.
  const seen = new Set<string>();
  const buyers: { email: string; name: string; city: string }[] = [];
  for (const o of orders) {
    const email = o.customer_email?.trim().toLowerCase();
    if (!email || !o.event_city) continue;
    const key = `${email}|${o.event_city.toLowerCase()}`;
    if (seen.has(key)) continue;
    seen.add(key);
    buyers.push({ email, name: (o.customer_name || "").trim(), city: o.event_city });
  }

  const byCity: Record<string, { buyers: number; added: number; failed: number; withPhone: number; texts: number; textFailed: number }> = {};
  const failed: { email: string; city: string; error: string }[] = [];
  const textFailed: { email: string; city: string; error: string }[] = [];
  const skipped = new Map<string, number>();

  // 3 at a time: the first version sent 12 at once and Brevo answered 429 to
  // most of them (Nov 30 2026: 394 "rejected", nearly all rate limits).
  const chunk = buyers.slice(offset, offset + CHUNK);
  const BATCH = 3;
  for (let i = 0; i < chunk.length; i += BATCH) {
    await Promise.all(chunk.slice(i, i + BATCH).map(async (b) => {
      const parts = b.name.split(/\s+/).filter(Boolean);
      const info = { city: b.city, email: b.email, firstName: parts[0] || "", lastName: parts.slice(1).join(" ") || undefined, phone: phoneByEmail.get(b.email) || null };
      const tally = (byCity[b.city] ??= { buyers: 0, added: 0, failed: 0, withPhone: 0, texts: 0, textFailed: 0 });
      tally.buyers++;
      const [brevo, text] = await Promise.all([syncTicketBuyerToBrevo(info), syncTicketBuyerToTextMagic(info)]);
      if (text.ok) { tally.withPhone++; tally.texts++; }
      else if (!text.skipped) { tally.withPhone++; tally.textFailed++; textFailed.push({ email: b.email, city: b.city, error: text.error || "unknown" }); }
      if (brevo.ok) tally.added++;
      else if (brevo.skipped) skipped.set(brevo.skipped, (skipped.get(brevo.skipped) ?? 0) + 1);
      else { tally.failed++; failed.push({ email: b.email, city: b.city, error: brevo.error || "unknown" }); }
    }));
  }

  return NextResponse.json({
    ok: true,
    paidOrders: orders.length,
    uniqueBuyers: buyers.length,
    processed: chunk.length,
    nextOffset: offset + CHUNK < buyers.length ? offset + CHUNK : null,
    byCity,
    added: Object.values(byCity).reduce((n, c) => n + c.added, 0),
    failed: failed.slice(0, 50),
    failedCount: failed.length,
    textMagic: { added: Object.values(byCity).reduce((n, c) => n + c.texts, 0), withPhone: Object.values(byCity).reduce((n, c) => n + c.withPhone, 0), failed: textFailed.slice(0, 50), failedCount: textFailed.length },
    skipped: Object.fromEntries(skipped),
  });
}
