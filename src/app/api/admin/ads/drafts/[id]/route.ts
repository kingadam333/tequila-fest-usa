import { NextRequest, NextResponse } from "next/server";
import type { SupabaseClient } from "@supabase/supabase-js";
import { supabaseAdmin } from "@/lib/supabase";
import { verifyAdminToken, unauthorizedResponse } from "@/lib/adminAuth";
import { googleProblems, metaProblems, type AdDraft, type GoogleSearchSpec, type MetaSpec } from "@/lib/adsShared";
import { adsMutate, googleCampaignIdByName, googleSearchOperations } from "@/lib/googleAds";
import { metaCheck, metaCreate } from "@/lib/metaAds";

export const maxDuration = 60;

type TextEdit = { primaryText?: string; headline?: string; cards?: { headline?: string; description?: string }[] };

// One draft: check | create | reject | restore | edit_text. "create" is the only action
// that writes to an ad account, and what it creates is PAUSED — turning it on
// is a separate press on the campaign (POST /api/admin/ads/campaigns).
export async function POST(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  if (!verifyAdminToken(req)) return unauthorizedResponse();
  const { id } = await params;
  const body = (await req.json().catch(() => ({}))) as { action?: string; ads?: TextEdit[] };
  const action = body.action;
  const db = supabaseAdmin as unknown as SupabaseClient;
  const now = new Date().toISOString();

  const { data } = await db.from("ad_drafts").select("*").eq("id", id).maybeSingle();
  const draft = data as AdDraft | null;
  if (!draft) return NextResponse.json({ error: "Draft not found" }, { status: 404 });

  if (action === "reject" || action === "restore") {
    if (draft.status === "created") return NextResponse.json({ error: "Already created in the ad account — pause it there instead." }, { status: 409 });
    await db.from("ad_drafts").update({ status: action === "reject" ? "rejected" : "draft", reviewed_at: now, updated_at: now }).eq("id", id);
    return NextResponse.json({ ok: true });
  }
  if (action === "edit_text") {
    // Only the words change — images, links, audiences and budgets stay as proposed.
    if (draft.status === "created") return NextResponse.json({ error: "Already created in the ad account — edit it in Ads Manager instead." }, { status: 409 });
    if (draft.platform !== "meta") return NextResponse.json({ error: "Text editing is only for Meta drafts." }, { status: 400 });
    const spec = structuredClone(draft.spec as MetaSpec);
    const edits = Array.isArray(body.ads) ? body.ads : [];
    if (edits.length !== spec.ads.length) return NextResponse.json({ error: "The draft changed — refresh and try again." }, { status: 409 });
    const str = (v: unknown, fallback: string) => (typeof v === "string" ? v.trim() : fallback);
    spec.ads = spec.ads.map((ad, i) => {
      const e = edits[i] ?? {};
      return {
        ...ad,
        primaryText: str(e.primaryText, ad.primaryText),
        headline: str(e.headline, ad.headline),
        ...(ad.cards ? { cards: ad.cards.map((c, j) => {
          const ce = e.cards?.[j] ?? {};
          const description = str(ce.description, c.description ?? "");
          return { ...c, headline: str(ce.headline, c.headline), ...(description ? { description } : { description: undefined }) };
        }) } : {}),
      };
    });
    const problems = metaProblems(spec);
    if (problems.length) return NextResponse.json({ error: `Not saved: ${problems.join(" ")}` }, { status: 400 });
    // The last check was for the old words, so clear it.
    await db.from("ad_drafts").update({ spec, last_check: null, updated_at: now }).eq("id", id);
    return NextResponse.json({ ok: true });
  }
  if (action !== "check" && action !== "create") return NextResponse.json({ error: "Unknown action" }, { status: 400 });
  if (draft.status === "created") return NextResponse.json({ error: "This draft was already created in the ad account." }, { status: 409 });
  if (draft.status === "rejected") return NextResponse.json({ error: "This draft was rejected — restore it first." }, { status: 409 });

  const problems = draft.platform === "google" ? googleProblems(draft.spec as GoogleSearchSpec) : metaProblems(draft.spec as MetaSpec);
  if (problems.length) return NextResponse.json({ error: `Fix these first: ${problems.join(" ")}` }, { status: 400 });

  try {
    if (action === "check") {
      let message: string;
      if (draft.platform === "google") {
        await adsMutate(db, googleSearchOperations(draft.name, draft.spec as GoogleSearchSpec), true);
        message = "Google accepted the whole campaign (nothing was created).";
      } else {
        message = await metaCheck(draft.name, draft.spec as MetaSpec);
      }
      await db.from("ad_drafts").update({ last_check: { ok: true, message, at: now }, updated_at: now }).eq("id", id);
      return NextResponse.json({ ok: true, message });
    }

    // create — claim the draft first so a double-click can't create it twice.
    const { data: claimed } = await db.from("ad_drafts").update({ status: "created", updated_at: now }).eq("id", id).in("status", ["draft", "error"]).select("id");
    if (!claimed?.length) return NextResponse.json({ error: "This draft is already being created." }, { status: 409 });
    try {
      let externalIds: Record<string, unknown>;
      if (draft.platform === "google") {
        await adsMutate(db, googleSearchOperations(draft.name, draft.spec as GoogleSearchSpec));
        externalIds = { campaignId: await googleCampaignIdByName(db, draft.name) };
      } else {
        externalIds = await metaCreate(draft.name, draft.spec as MetaSpec);
      }
      await db.from("ad_drafts").update({ external_ids: externalIds, launched_at: now, reviewed_at: now, last_error: null, updated_at: now }).eq("id", id);
      return NextResponse.json({ ok: true, externalIds, message: "Created, paused. Turn it on from the campaign list when you're ready." });
    } catch (err) {
      const message = err instanceof Error ? err.message : String(err);
      await db.from("ad_drafts").update({ status: "error", last_error: message, updated_at: new Date().toISOString() }).eq("id", id);
      throw err;
    }
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    if (action === "check") await db.from("ad_drafts").update({ last_check: { ok: false, message, at: now }, updated_at: now }).eq("id", id);
    return NextResponse.json({ error: message }, { status: 502 });
  }
}
