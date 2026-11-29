import { NextRequest, NextResponse } from "next/server";
import type { SupabaseClient } from "@supabase/supabase-js";
import { supabaseAdmin } from "@/lib/supabase";
import { verifyAdminToken, unauthorizedResponse } from "@/lib/adminAuth";
import { setGoogleCampaignStatus } from "@/lib/googleAds";
import { setMetaCampaignStatus } from "@/lib/metaAds";

export const maxDuration = 60;

// Turn a campaign on or off. Body: { platform: "google"|"meta", id, on: boolean }.
export async function POST(req: NextRequest) {
  if (!verifyAdminToken(req)) return unauthorizedResponse();
  const { platform, id, on } = (await req.json().catch(() => ({}))) as { platform?: string; id?: string; on?: boolean };
  if (!id || typeof on !== "boolean" || (platform !== "google" && platform !== "meta")) {
    return NextResponse.json({ error: "platform, id and on are required" }, { status: 400 });
  }
  try {
    if (platform === "google") await setGoogleCampaignStatus(supabaseAdmin as unknown as SupabaseClient, id, on ? "ENABLED" : "PAUSED");
    else await setMetaCampaignStatus(id, on ? "ACTIVE" : "PAUSED");
    return NextResponse.json({ ok: true });
  } catch (err) {
    return NextResponse.json({ error: err instanceof Error ? err.message : String(err) }, { status: 502 });
  }
}
