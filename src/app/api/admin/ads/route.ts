import { NextRequest, NextResponse } from "next/server";
import type { SupabaseClient } from "@supabase/supabase-js";
import { supabaseAdmin } from "@/lib/supabase";
import { verifyAdminToken, unauthorizedResponse } from "@/lib/adminAuth";
import { googleProblems, metaProblems, type AdDraft, type GoogleSearchSpec, type MetaSpec } from "@/lib/adsShared";
import { googleCampaigns, googleConnected, googleMissingEnv, googleRedirectUri } from "@/lib/googleAds";
import { metaAccountLabel, metaCampaigns, metaMissingEnv, metaVideoPreviews } from "@/lib/metaAds";

export const maxDuration = 60;

// Admin → Google Ads / Meta Ads: connection state, last-30-day campaigns, and
// the drafts Claude has proposed (each with the problems that would stop it).
export async function GET(req: NextRequest) {
  if (!verifyAdminToken(req)) return unauthorizedResponse();
  const platform = req.nextUrl.searchParams.get("platform");
  if (platform !== "google" && platform !== "meta") return NextResponse.json({ error: "platform must be google or meta" }, { status: 400 });
  const db = supabaseAdmin as unknown as SupabaseClient;

  const { data: draftRows } = await db.from("ad_drafts").select("*").eq("platform", platform).order("created_at", { ascending: false }).limit(100);
  const drafts = ((draftRows ?? []) as AdDraft[]).map((d) => ({
    ...d,
    problems: platform === "google" ? googleProblems(d.spec as GoogleSearchSpec) : metaProblems(d.spec as MetaSpec),
  }));

  const missing = platform === "google" ? googleMissingEnv() : metaMissingEnv();
  const connected = missing.length ? false : platform === "google" ? !!(await googleConnected(db)) : true;

  let campaigns = null;
  let campaignsError: string | null = null;
  if (connected) {
    try {
      campaigns = platform === "google" ? await googleCampaigns(db) : await metaCampaigns();
    } catch (err) {
      campaignsError = err instanceof Error ? err.message : String(err);
    }
  }

  // Thumbnails and lengths of library videos the Meta drafts use.
  let videos = {};
  if (platform === "meta" && connected) {
    const ids = drafts.flatMap((d) => ((d.spec as MetaSpec).ads ?? []).map((a) => a.videoId).filter((v): v is string => !!v));
    if (ids.length) videos = await metaVideoPreviews(ids).catch(() => ({}));
  }

  return NextResponse.json({
    platform,
    videos,
    missingEnv: missing,
    connected,
    account: platform === "google" ? (process.env.GOOGLE_ADS_CUSTOMER_ID || "") : metaAccountLabel(),
    redirectUri: platform === "google" ? googleRedirectUri() : null,
    campaigns,
    campaignsError,
    drafts,
  });
}
