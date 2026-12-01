import { NextRequest, NextResponse } from "next/server";
import type { SupabaseClient } from "@supabase/supabase-js";
import { timingSafeEqual } from "crypto";
import { supabaseAdmin } from "@/lib/supabase";
import { verifyAdminToken } from "@/lib/adminAuth";
import { googleAccessToken, googleAdsHeaders } from "@/lib/googleAds";

export const maxDuration = 60;

// A narrow pass-through to Google's Tag Manager, Analytics and Ads APIs using
// the owner's stored Google sign-in, so Claude can audit and edit GTM / GA4 /
// Ads from a cloud session without a third-party connector (owner's rule: no
// outside companies in the middle). Added Dec 2026.
//
// Auth: x-agent-token must equal AGENT_API_TOKEN (its own secret, so a leak
// opens only this route, not the rest of admin), or the normal admin token.
// Only the hosts below are reachable — never an arbitrary URL.
const ALLOWED_HOSTS = new Set([
  "tagmanager.googleapis.com",
  "analyticsadmin.googleapis.com",
  "analyticsdata.googleapis.com",
  "googleads.googleapis.com",
]);
const METHODS = new Set(["GET", "POST", "PUT", "PATCH", "DELETE"]);

function agentAuthorized(req: NextRequest): boolean {
  const expected = process.env.AGENT_API_TOKEN || "";
  const given = req.headers.get("x-agent-token") || "";
  if (expected.length < 24 || given.length !== expected.length) return false;
  return timingSafeEqual(Buffer.from(given), Buffer.from(expected));
}

export async function POST(req: NextRequest) {
  if (!agentAuthorized(req) && !verifyAdminToken(req)) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const { method = "GET", url, body } = (await req.json().catch(() => ({}))) as { method?: string; url?: string; body?: unknown };
  let target: URL;
  try {
    target = new URL(String(url));
  } catch {
    return NextResponse.json({ error: "url must be a full https:// Google API URL" }, { status: 400 });
  }
  if (target.protocol !== "https:" || !ALLOWED_HOSTS.has(target.host)) {
    return NextResponse.json({ error: `Only ${[...ALLOWED_HOSTS].join(", ")} are allowed.` }, { status: 400 });
  }
  const verb = String(method).toUpperCase();
  if (!METHODS.has(verb)) return NextResponse.json({ error: "Unsupported method" }, { status: 400 });

  try {
    const token = await googleAccessToken(supabaseAdmin as unknown as SupabaseClient);
    const res = await fetch(target, {
      method: verb,
      headers: {
        authorization: `Bearer ${token}`,
        ...(body !== undefined ? { "content-type": "application/json" } : {}),
        ...(target.host === "googleads.googleapis.com" ? googleAdsHeaders() : {}),
      },
      ...(body !== undefined && verb !== "GET" ? { body: JSON.stringify(body) } : {}),
      signal: AbortSignal.timeout(55_000),
    });
    const text = await res.text();
    let parsed: unknown = text;
    try { parsed = text ? JSON.parse(text) : null; } catch { /* not JSON */ }
    console.log(`[google-proxy] ${verb} ${target.host}${target.pathname} → ${res.status}`);
    return NextResponse.json({ status: res.status, body: parsed });
  } catch (err) {
    return NextResponse.json({ error: err instanceof Error ? err.message : String(err) }, { status: 502 });
  }
}
