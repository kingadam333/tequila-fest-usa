// One customer, one inbox, one thread. Server-only.
//
// Every path that files a customer message (contact form, website chat's
// "talk to a live person", inbound email that isn't a recognised reply) asks
// this first and appends to the thread it returns instead of opening a new
// ticket. Before Nov 2026 the chat path never asked at all and the others only
// looked back 3 days, so a customer chasing one problem (Tiffany Roberts, Nov
// 11 + Nov 13) showed up as separate tickets and the follow-up was answered
// without the history.
//
// A CLOSED ticket is never reopened: once an admin closes it, the next message
// is treated as a new issue.
import type { SupabaseClient } from "@supabase/supabase-js";
import { fetchAllRows } from "@/lib/fetchAllRows";
import { normalizeEmail } from "@/lib/spamGuard";

export const THREAD_WINDOW_DAYS = 30;

/** Id of the customer's most recent open ticket in this inbox, or null. */
export async function findOpenThread(db: SupabaseClient, email: string, inbox: string): Promise<string | null> {
  const target = normalizeEmail(email || "");
  if (!target) return null;
  const since = new Date(Date.now() - THREAD_WINDOW_DAYS * 86400000).toISOString();
  // Matched on the NORMALIZED address in memory (Gmail dot/plus variants of one
  // mailbox are the same customer), which SQL can't do without a migration.
  const rows = await fetchAllRows<{ id: string; email: string | null }>((from, to) =>
    db
      .from("contact_submissions")
      .select("id, email")
      .eq("inbox", inbox)
      .neq("status", "closed")
      .gte("created_at", since)
      .order("created_at", { ascending: false })
      .range(from, to) as unknown as PromiseLike<{ data: { id: string; email: string | null }[] | null; error: unknown }>
  );
  return rows.find((r) => normalizeEmail(r.email || "") === target)?.id ?? null;
}
