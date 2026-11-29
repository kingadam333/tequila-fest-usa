import { NextRequest, NextResponse } from "next/server";
import type { SupabaseClient } from "@supabase/supabase-js";
import { supabaseAdmin } from "@/lib/supabase";
import { connectGoogle, googleStateValid } from "@/lib/googleAds";

// Google sends the admin back here after they allow access. There is no admin
// header on a browser redirect, so the signed, 10-minute `state` from
// googleAuthUrl() is what proves the request started in the admin.
export async function GET(req: NextRequest) {
  const appUrl = process.env.NEXT_PUBLIC_APP_URL || "https://www.tequilafestusa.com";
  const back = (result: string) => NextResponse.redirect(`${appUrl}/admin?googleAds=${encodeURIComponent(result)}`);
  const p = req.nextUrl.searchParams;
  if (p.get("error")) return back(`declined: ${p.get("error")}`);
  if (!googleStateValid(p.get("state"))) return back("expired — start again from Admin → Google Ads");
  const code = p.get("code");
  if (!code) return back("no code from Google");
  try {
    await connectGoogle(supabaseAdmin as unknown as SupabaseClient, code);
    return back("connected");
  } catch (err) {
    return back(err instanceof Error ? err.message.slice(0, 200) : "failed");
  }
}
