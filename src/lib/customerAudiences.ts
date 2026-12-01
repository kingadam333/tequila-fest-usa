// Customer lists → Meta Custom Audiences and Google Customer Match. Server-only.
//
// Owner approved uploading these on Dec 1 2026. Emails, phones and names are
// SHA-256 hashed here before they leave the server (both platforms match on
// the hashes and never receive the plain values).
//
// Sources:
//   buyers:<city> / buyers:all — paid ticket buyers from our own orders (any
//     year, comps excluded). Seeds "people like our buyers" (lookalike) and is
//     the exclusion list for ticket ads.
//   vip:<city> — VIP buyers only, the seed for the VIP ads.
//   brevo:<city> — the city's Brevo list (buyers from every platform we've
//     used, plus email signups). Bigger, but not everyone on it bought, so it
//     is for retargeting and lookalikes, never for excluding buyers.
//
// Re-running a sync adds anyone new; nobody is removed (both platforms ignore
// repeats). Each audience is found by name, so a re-run reuses it.
import { createHash } from "crypto";
import type { SupabaseClient } from "@supabase/supabase-js";
import { fetchAllRows } from "@/lib/fetchAllRows";
import { normalizeTicketType } from "@/lib/normalizeTicketType";
import { graph, metaAccountId } from "@/lib/metaAds";
import { adsCall, adsQuery } from "@/lib/googleAds";

export const AUDIENCE_CITIES = ["cincinnati", "cleveland", "columbus", "phoenix"] as const;
export type AudienceCity = (typeof AUDIENCE_CITIES)[number];
export type AudienceSource = `buyers:${AudienceCity | "all"}` | `vip:${AudienceCity}` | `brevo:${AudienceCity}`;

const title = (c: string) => c.charAt(0).toUpperCase() + c.slice(1);
export function audienceName(source: AudienceSource): string {
  const [kind, city] = source.split(":");
  const where = city === "all" ? "All cities" : title(city);
  return `Tequila Fest — ${where} — ${kind === "buyers" ? "Ticket buyers" : kind === "vip" ? "VIP buyers" : "Brevo list"}`;
}
export function isAudienceSource(s: string): s is AudienceSource {
  const [kind, city] = s.split(":");
  if (kind === "buyers") return city === "all" || (AUDIENCE_CITIES as readonly string[]).includes(city);
  return (kind === "vip" || kind === "brevo") && (AUDIENCE_CITIES as readonly string[]).includes(city);
}

type Person = { email: string; phone?: string; first?: string; last?: string };

const sha = (s: string) => createHash("sha256").update(s).digest("hex");
const cleanEmail = (e: string) => e.trim().toLowerCase();
/** US numbers → 1XXXXXXXXXX (no +). */
const phoneDigits = (p?: string) => {
  const d = (p || "").replace(/\D/g, "");
  return d.length === 10 ? `1${d}` : d.length === 11 && d.startsWith("1") ? d : "";
};
const nameClean = (s?: string) => (s || "").trim().toLowerCase().replace(/[^a-zÀ-ɏ]/g, "");

function dedupe(people: Person[]): Person[] {
  const seen = new Map<string, Person>();
  for (const p of people) {
    const email = cleanEmail(p.email || "");
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) continue;
    const prev = seen.get(email);
    seen.set(email, { email, phone: p.phone || prev?.phone, first: p.first || prev?.first, last: p.last || prev?.last });
  }
  return [...seen.values()];
}

async function fromOrders(db: SupabaseClient, city: string, vipOnly: boolean): Promise<Person[]> {
  type Row = { customer_email: string; customer_name: string | null; ticket_type: string | null; customer_accounts: { phone: string | null } | null };
  const rows = await fetchAllRows<Row>((from, to) => {
    let q = db.from("ticket_orders").select("customer_email, customer_name, ticket_type, customer_accounts(phone)")
      .eq("status", "paid").neq("source", "media_comp").order("created_at").range(from, to);
    if (city !== "all") q = q.ilike("event_city", city);
    return q as unknown as PromiseLike<{ data: Row[] | null; error: unknown }>;
  });
  return rows
    .filter((r) => !vipOnly || normalizeTicketType(r.ticket_type || "") === "VIP Experience")
    .map((r) => {
      const [first, ...rest] = (r.customer_name || "").trim().split(/\s+/);
      return { email: r.customer_email, phone: r.customer_accounts?.phone || undefined, first, last: rest.join(" ") };
    });
}

async function fromBrevo(city: string): Promise<Person[]> {
  const key = process.env.BREVO_API_KEY;
  const listId = Number(process.env[`BREVO_LIST_ID_${city.toUpperCase()}`]);
  if (!key || !listId) throw new Error(`BREVO_API_KEY / BREVO_LIST_ID_${city.toUpperCase()} isn't set.`);
  const out: Person[] = [];
  for (let offset = 0; offset < 100_000; offset += 500) {
    const res = await fetch(`https://api.brevo.com/v3/contacts/lists/${listId}/contacts?limit=500&offset=${offset}`, {
      headers: { "api-key": key, accept: "application/json" },
      signal: AbortSignal.timeout(30_000),
    });
    if (!res.ok) throw new Error(`Brevo answered ${res.status} for list ${listId}.`);
    const body = (await res.json()) as { contacts?: { email?: string; emailBlacklisted?: boolean; attributes?: Record<string, unknown> }[] };
    const page = body.contacts ?? [];
    for (const c of page) {
      if (!c.email) continue;
      const a = c.attributes ?? {};
      out.push({ email: c.email, phone: String(a.SMS ?? a.PHONE ?? "") || undefined, first: String(a.FIRSTNAME ?? "") || undefined, last: String(a.LASTNAME ?? "") || undefined });
    }
    if (page.length < 500) break;
  }
  return out;
}

export async function audiencePeople(db: SupabaseClient, source: AudienceSource): Promise<Person[]> {
  const [kind, city] = source.split(":");
  const people = kind === "brevo" ? await fromBrevo(city) : await fromOrders(db, city, kind === "vip");
  return dedupe(people);
}

// ---------------------------------------------------------------- Meta

export async function syncMetaAudience(name: string, description: string, people: Person[]) {
  const act = `act_${metaAccountId()}`;
  const existing = ((await graph(`${act}/customaudiences`, { params: { fields: "id,name", limit: "500" } })).data ?? []) as { id: string; name: string }[];
  let id = existing.find((a) => a.name === name)?.id;
  if (!id) {
    const created = await graph(`${act}/customaudiences`, {
      method: "POST",
      params: { name, description, subtype: "CUSTOM", customer_file_source: "USER_PROVIDED_ONLY" },
    });
    id = String(created.id);
  }
  let received = 0;
  for (let i = 0; i < people.length; i += 5000) {
    const data = people.slice(i, i + 5000).map((p) => [sha(p.email), phoneDigits(p.phone) ? sha(phoneDigits(p.phone)) : "", p.first ? sha(nameClean(p.first)) : "", p.last ? sha(nameClean(p.last)) : ""]);
    const res = await graph(`${id}/users`, { method: "POST", params: { payload: { schema: ["EMAIL", "PHONE", "FN", "LN"], data } } });
    received += Number(res.num_received ?? 0);
  }
  return { id, received };
}

// ---------------------------------------------------------------- Google

export async function syncGoogleAudience(db: SupabaseClient, name: string, description: string, people: Person[]) {
  const safe = name.replace(/'/g, "");
  const found = await adsQuery(db, `SELECT user_list.resource_name, user_list.name FROM user_list WHERE user_list.name = '${safe}'`);
  let list = String(found[0]?.userList?.resourceName ?? "");
  if (!list) {
    const created = (await adsCall(db, "userLists:mutate", {
      operations: [{ create: { name: safe, description, membershipLifeSpan: 540, crmBasedUserList: { uploadKeyType: "CONTACT_INFO", dataSourceType: "FIRST_PARTY" } } }],
    })) as { results?: { resourceName?: string }[] };
    list = String(created.results?.[0]?.resourceName ?? "");
    if (!list) throw new Error("Google didn't return the new customer list.");
  }
  const job = (await adsCall(db, "offlineUserDataJobs:create", {
    job: { type: "CUSTOMER_MATCH_USER_LIST", customerMatchUserListMetadata: { userList: list, consent: { adUserData: "GRANTED", adPersonalization: "GRANTED" } } },
  })) as { resourceName?: string };
  if (!job.resourceName) throw new Error("Google didn't start the upload job.");
  for (let i = 0; i < people.length; i += 2000) {
    const operations = people.slice(i, i + 2000).map((p) => {
      const ph = phoneDigits(p.phone);
      return {
        create: {
          userIdentifiers: [
            { hashedEmail: sha(p.email) },
            ...(ph ? [{ hashedPhoneNumber: sha(`+${ph}`) }] : []),
          ],
        },
      };
    });
    await adsCall(db, `${job.resourceName}:addOperations`, { enablePartialFailure: true, operations });
  }
  await adsCall(db, `${job.resourceName}:run`, {});
  return { list, sent: people.length };
}
