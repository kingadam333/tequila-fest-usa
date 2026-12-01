import { NextRequest, NextResponse } from "next/server";
import type { SupabaseClient } from "@supabase/supabase-js";
import { supabaseAdmin } from "@/lib/supabase";
import { verifyAdminToken, unauthorizedResponse } from "@/lib/adminAuth";
import { AUDIENCE_CITIES, audienceName, audiencePeople, isAudienceSource, syncGoogleAudience, syncMetaAudience, type AudienceSource } from "@/lib/customerAudiences";
import { graph, metaAccountId, metaMissingEnv } from "@/lib/metaAds";
import { adsQuery, googleConnected, googleMissingEnv } from "@/lib/googleAds";

export const maxDuration = 300;
const db = () => supabaseAdmin as unknown as SupabaseClient;

const SOURCES: AudienceSource[] = ["buyers:all", ...AUDIENCE_CITIES.flatMap((c) => [`buyers:${c}`, `vip:${c}`, `brevo:${c}`] as AudienceSource[])];

// Admin → Meta Ads / Google Ads → Customer lists. GET: every list we can
// upload and what each platform currently has under that name (Meta's size
// estimate, Google's matched size). POST { source, platform } uploads one.
export async function GET(req: NextRequest) {
  if (!verifyAdminToken(req)) return unauthorizedResponse();
  const meta: Record<string, { id: string; size: number | null; status: string }> = {};
  const google: Record<string, { id: string; size: number | null; status: string }> = {};
  const errors: string[] = [];
  if (!metaMissingEnv().length) {
    try {
      const rows = ((await graph(`act_${metaAccountId()}/customaudiences`, { params: { fields: "id,name,approximate_count_lower_bound,operation_status", limit: "500" } })).data ?? []) as Record<string, unknown>[];
      for (const r of rows) meta[String(r.name)] = { id: String(r.id), size: r.approximate_count_lower_bound != null ? Number(r.approximate_count_lower_bound) : null, status: String((r.operation_status as { description?: string })?.description ?? "") };
    } catch (e) { errors.push(`Meta: ${e instanceof Error ? e.message : e}`); }
  }
  if (!googleMissingEnv().length && (await googleConnected(db()))) {
    try {
      const rows = await adsQuery(db(), "SELECT user_list.resource_name, user_list.name, user_list.size_for_search, user_list.size_for_display, user_list.membership_status FROM user_list WHERE user_list.type = 'CRM_BASED'");
      for (const r of rows) {
        const u = r.userList as Record<string, unknown>;
        google[String(u.name)] = { id: String(u.resourceName), size: u.sizeForDisplay != null ? Number(u.sizeForDisplay) : null, status: String(u.membershipStatus ?? "") };
      }
    } catch (e) { errors.push(`Google: ${e instanceof Error ? e.message : e}`); }
  }
  return NextResponse.json({
    sources: SOURCES.map((s) => ({ source: s, name: audienceName(s), meta: meta[audienceName(s)] ?? null, google: google[audienceName(s)] ?? null })),
    errors,
  });
}

export async function POST(req: NextRequest) {
  if (!verifyAdminToken(req)) return unauthorizedResponse();
  const body = await req.json().catch(() => ({}));
  const source = String(body.source || "");
  const platform = body.platform;
  if (!isAudienceSource(source)) return NextResponse.json({ error: "Unknown list" }, { status: 400 });
  if (platform !== "meta" && platform !== "google") return NextResponse.json({ error: "platform must be meta or google" }, { status: 400 });
  try {
    const people = await audiencePeople(db(), source);
    if (people.length < 20) return NextResponse.json({ error: `Only ${people.length} people on this list — too few to upload.` }, { status: 400 });
    const name = audienceName(source);
    const description = `Uploaded from the Tequila Fest admin (${source}); emails/phones hashed before sending.`;
    if (platform === "meta") {
      const r = await syncMetaAudience(name, description, people);
      return NextResponse.json({ ok: true, message: `Meta received ${r.received.toLocaleString()} of ${people.length.toLocaleString()} people. Its size estimate updates within a few hours.`, id: r.id });
    }
    const r = await syncGoogleAudience(db(), name, description, people);
    return NextResponse.json({ ok: true, message: `Sent ${r.sent.toLocaleString()} people to Google. Matching takes up to 48 hours.`, id: r.list });
  } catch (e) {
    return NextResponse.json({ error: e instanceof Error ? e.message : String(e) }, { status: 502 });
  }
}
