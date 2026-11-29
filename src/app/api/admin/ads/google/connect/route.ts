import { NextRequest, NextResponse } from "next/server";
import type { SupabaseClient } from "@supabase/supabase-js";
import { supabaseAdmin } from "@/lib/supabase";
import { verifyAdminToken, unauthorizedResponse } from "@/lib/adminAuth";
import { googleAuthUrl, googleMissingEnv } from "@/lib/googleAds";

// POST → the Google sign-in URL to send the admin to; DELETE → disconnect.
export async function POST(req: NextRequest) {
  if (!verifyAdminToken(req)) return unauthorizedResponse();
  const missing = googleMissingEnv();
  if (missing.length) return NextResponse.json({ error: `Set ${missing.join(", ")} in Vercel and redeploy first.` }, { status: 400 });
  return NextResponse.json({ url: googleAuthUrl() });
}

export async function DELETE(req: NextRequest) {
  if (!verifyAdminToken(req)) return unauthorizedResponse();
  await (supabaseAdmin as unknown as SupabaseClient).from("ad_connections").delete().eq("platform", "google");
  return NextResponse.json({ ok: true });
}
