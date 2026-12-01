"use client";

import { useCallback, useEffect, useState } from "react";
import { AlertTriangle, CheckCircle2, ExternalLink, Pause, Play, RefreshCw } from "lucide-react";
import CustomerListsPanel from "./CustomerListsPanel";
import { META_GOAL_LABEL, budgetLabel, facebookEventUrl, metaAdSets, type MetaGoal, type MetaSpec } from "@/lib/adsShared";

// Admin → Google Ads / Meta Ads. Claude proposes ads as drafts (ad_drafts);
// nothing reaches the ad account until a button here is pressed, what gets
// created starts PAUSED, and "Turn on" is a separate press. See src/lib/adsShared.ts.

type Platform = "google" | "meta";
type Location = { label: string; lat: number; lng: number; radiusMiles: number };
type GoogleGroup = { name: string; url: string; path?: [string, string]; keywords: [string, string][]; headlines: string[]; descriptions: string[] };
type MetaCardUi = { imageUrl: string; headline: string; description?: string; link?: string };
type MetaAd = { name: string; primaryText: string; headline: string; description?: string; imageUrl?: string; cards?: MetaCardUi[]; videoId?: string; thumbnailUrl?: string; link: string; cta?: string; adSets?: string[] };
type Audience = { id: string; name: string };
type Spec = { goal?: MetaGoal; eventId?: string; dailyBudget?: number; lifetimeBudget?: number; adSets?: { name: string; locations: Location[]; audiences?: Audience[]; excludeAudiences?: Audience[]; dailyBudget?: number; lifetimeBudget?: number }[]; locations?: Location[]; negatives?: string[]; groups?: GoogleGroup[]; ads?: MetaAd[]; startDate?: string; endDate?: string; ageMin?: number; ageMax?: number; audiences?: { id: string; name: string }[]; excludeAudiences?: { id: string; name: string }[] };
type Draft = {
  id: string; name: string; rationale: string | null; spec: Spec; status: "draft" | "created" | "rejected" | "error";
  external_ids: Record<string, unknown> | null; last_error: string | null; last_check: { ok: boolean; message: string; at: string } | null;
  created_at: string; launched_at: string | null; problems: string[];
};
type Campaign = { id: string; name: string; status: string; type?: string; dailyBudget: number | null; lifetimeBudget?: number | null; spend: number; impressions: number; clicks: number; conversions: number; conversionValue: number };
type Data = {
  missingEnv: string[]; connected: boolean; account: string; redirectUri: string | null;
  campaigns: Campaign[] | null; campaignsError: string | null; drafts: Draft[];
  videos?: Record<string, { picture: string; length: number; status: string } | null>;
};

const LABEL: Record<Platform, string> = { google: "Google Ads", meta: "Meta Ads" };
const money = (n: number) => `$${n.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
const isOn = (s: string) => s === "ENABLED" || s === "ACTIVE";
const when = (iso: string) => new Date(iso).toLocaleString("en-US", { month: "short", day: "numeric", hour: "numeric", minute: "2-digit" });

const SETUP: Record<Platform, string[]> = {
  google: [
    "Google Cloud project with the Google Ads API enabled and API access approved (One Million Hearts' project already has it).",
    "An OAuth client (Web application) in that project — add the redirect URI shown below.",
    "In Vercel set GOOGLE_ADS_CLIENT_ID, GOOGLE_ADS_CLIENT_SECRET and GOOGLE_ADS_CUSTOMER_ID (the 10-digit Tequila Fest account number), then redeploy.",
    "Come back here and press Connect Google Ads.",
  ],
  meta: [
    "Meta Business Settings → Users → System users → add one with full control of the Tequila Fest ad account and Facebook Page.",
    "Generate a token for it with ads_management, ads_read, pages_read_engagement and business_management.",
    "In Vercel set META_ADS_ACCESS_TOKEN, META_AD_ACCOUNT_ID (act_…) and META_PAGE_ID — optional META_INSTAGRAM_USER_ID to run on Instagram as the brand — then redeploy.",
  ],
};

export default function AdsSection({ adminToken, platform }: { adminToken: string; platform: Platform }) {
  const [data, setData] = useState<Data | null>(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState<string | null>(null);
  const [notice, setNotice] = useState<{ ok: boolean; text: string } | null>(() => {
    if (platform !== "google" || typeof window === "undefined") return null;
    const r = new URLSearchParams(window.location.search).get("googleAds");
    return r ? { ok: r === "connected", text: r === "connected" ? "Google Ads connected." : `Google Ads: ${r}` } : null;
  });
  const [view, setView] = useState<"proposed" | "created" | "rejected">("proposed");
  const [editing, setEditing] = useState<{ id: string; ads: MetaAd[] } | null>(null);

  const load = useCallback(async () => {
    const res = await fetch(`/api/admin/ads?platform=${platform}`, { headers: { "x-admin-token": adminToken }, cache: "no-store" });
    const d = await res.json();
    if (!res.ok) throw new Error(d.error || "Failed to load");
    return d as Data;
  }, [adminToken, platform]);

  useEffect(() => {
    let cancelled = false;
    load().then(d => { if (!cancelled) setData(d); }).catch(err => { if (!cancelled) setError(err.message); });
    return () => { cancelled = true; };
  }, [load]);

  const refresh = async () => {
    setError("");
    try { setData(await load()); } catch (err) { setError(err instanceof Error ? err.message : "Failed to load"); }
  };

  const post = async (key: string, url: string, body: unknown, method = "POST") => {
    setBusy(key);
    setNotice(null);
    try {
      const res = await fetch(url, { method, headers: { "Content-Type": "application/json", "x-admin-token": adminToken }, body: JSON.stringify(body ?? {}) });
      const d = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(d.error || "Request failed");
      return d;
    } catch (err) {
      setNotice({ ok: false, text: err instanceof Error ? err.message : "Request failed" });
      return null;
    } finally {
      setBusy(null);
    }
  };

  const saveText = async () => {
    if (!editing) return;
    const ads = editing.ads.map(a => ({ primaryText: a.primaryText, headline: a.headline, cards: a.cards?.map(c => ({ headline: c.headline, description: c.description ?? "" })) }));
    if (await post(`edit-${editing.id}`, `/api/admin/ads/drafts/${editing.id}`, { action: "edit_text", ads })) {
      setEditing(null);
      setNotice({ ok: true, text: "Text saved. Press Check with Meta again before creating." });
      await refresh();
    }
  };
  const setAd = (i: number, patch: Partial<MetaAd>) => setEditing(e => e && { ...e, ads: e.ads.map((a, k) => (k === i ? { ...a, ...patch } : a)) });
  const setCard = (i: number, j: number, patch: Partial<MetaCardUi>) =>
    setEditing(e => e && { ...e, ads: e.ads.map((a, k) => (k === i ? { ...a, cards: a.cards?.map((c, m) => (m === j ? { ...c, ...patch } : c)) } : a)) });

  const connectGoogle = async () => {
    const d = await post("connect", "/api/admin/ads/google/connect", {});
    if (d?.url) window.location.href = d.url;
  };
  const disconnectGoogle = async () => {
    if (!confirm("Disconnect Google Ads? The admin will stop reading or changing the account until you connect again.")) return;
    if (await post("disconnect", "/api/admin/ads/google/connect", {}, "DELETE")) await refresh();
  };

  const toggleCampaign = async (c: Campaign) => {
    const on = !isOn(c.status);
    const msg = on
      ? `Turn ON "${c.name}"?${c.dailyBudget ? ` It can spend up to about ${money(c.dailyBudget)} a day.` : c.lifetimeBudget ? ` It can spend up to ${money(c.lifetimeBudget)} in total.` : ""}`
      : `Pause "${c.name}"?`;
    if (!confirm(msg)) return;
    const d = await post(`camp-${c.id}`, "/api/admin/ads/campaigns", { platform, id: c.id, on });
    if (d) { setNotice({ ok: true, text: `${on ? "Turned on" : "Paused"}: ${c.name}` }); await refresh(); }
  };

  const draftAction = async (d: Draft, action: "check" | "create" | "reject" | "restore") => {
    if (action === "create" && !confirm(`Create "${d.name}" in ${LABEL[platform]}?\n\nIt is created PAUSED — nothing spends until you press Turn on in the campaign list. Budget once on: ${budgetLabel(d.spec)}.`)) return;
    if (action === "reject" && !confirm(`Reject "${d.name}"? It stays here under Rejected and can be restored.`)) return;
    const r = await post(`${action}-${d.id}`, `/api/admin/ads/drafts/${d.id}`, { action });
    if (r) { setNotice({ ok: true, text: r.message || "Done." }); await refresh(); }
    else await refresh();
  };

  const drafts = (data?.drafts ?? []).filter(d =>
    view === "proposed" ? d.status === "draft" || d.status === "error" : view === "created" ? d.status === "created" : d.status === "rejected");
  const counts = {
    proposed: (data?.drafts ?? []).filter(d => d.status === "draft" || d.status === "error").length,
    created: (data?.drafts ?? []).filter(d => d.status === "created").length,
    rejected: (data?.drafts ?? []).filter(d => d.status === "rejected").length,
  };
  const totals = (data?.campaigns ?? []).reduce((t, c) => ({ spend: t.spend + c.spend, clicks: t.clicks + c.clicks, conv: t.conv + c.conversions }), { spend: 0, clicks: 0, conv: 0 });

  const btn = "inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-bold cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed";

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="font-display text-white text-3xl mb-1">{LABEL[platform].toUpperCase()}</h2>
          <p className="text-white/80 text-sm max-w-2xl">
            Claude proposes ads here. Nothing reaches {LABEL[platform]} until you press <strong>Create (paused)</strong>, and nothing spends until you press <strong>Turn on</strong>.
          </p>
        </div>
        <button onClick={refresh} className={`${btn} border border-white/15 text-white/80 hover:text-white`}><RefreshCw size={13} /> Refresh</button>
      </div>

      {notice && (
        <div className={`rounded-xl border px-4 py-3 text-sm ${notice.ok ? "border-green-500/30 bg-green-500/10 text-green-300" : "border-red-500/30 bg-red-500/10 text-red-300"}`}>{notice.text}</div>
      )}
      {error && <p className="text-red-400 text-sm">{error}</p>}
      {!data && !error && <p className="text-white/60 text-sm">Loading…</p>}

      {data && (
        <>
          {/* Connection */}
          <div className="rounded-2xl border border-white/10 bg-white/[0.03] p-5">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <p className="text-white font-bold">Account</p>
                <p className="text-white/70 text-sm">
                  {data.account ? <span className="font-mono">{data.account}</span> : "No account set"} ·{" "}
                  {data.connected ? <span className="text-green-400">Connected</span> : <span className="text-yellow-400">Not connected</span>}
                </p>
              </div>
              {platform === "google" && !data.missingEnv.length && (
                data.connected
                  ? <button onClick={disconnectGoogle} disabled={busy !== null} className={`${btn} border border-white/15 text-white/70 hover:text-white`}>Disconnect</button>
                  : <button onClick={connectGoogle} disabled={busy !== null} className={`${btn} bg-yellow-500 hover:bg-yellow-400 text-black`}>Connect Google Ads</button>
              )}
            </div>
            {data.missingEnv.length > 0 && (
              <div className="mt-4 text-sm text-white/80">
                <p className="text-yellow-400 font-semibold mb-2">Setup needed — missing in Vercel: {data.missingEnv.join(", ")}</p>
                <ol className="list-decimal pl-5 space-y-1">{SETUP[platform].map(s => <li key={s}>{s}</li>)}</ol>
              </div>
            )}
            {platform === "google" && data.redirectUri && (
              <p className="mt-3 text-white/50 text-xs">OAuth redirect URI: <span className="font-mono text-white/70">{data.redirectUri}</span></p>
            )}
          </div>

          {/* Campaigns */}
          {data.connected && (
            <div className="rounded-2xl border border-white/10 bg-white/[0.03] p-5">
              <div className="flex flex-wrap items-baseline justify-between gap-2 mb-3">
                <p className="text-white font-bold">Campaigns · last 30 days</p>
                {data.campaigns && <p className="text-white/70 text-sm">{money(totals.spend)} spent · {totals.clicks.toLocaleString()} clicks · {totals.conv.toLocaleString(undefined, { maximumFractionDigits: 1 })} purchases</p>}
              </div>
              {data.campaignsError && <p className="text-red-400 text-sm">{LABEL[platform]} refused: {data.campaignsError}</p>}
              {data.campaigns && data.campaigns.length === 0 && <p className="text-white/60 text-sm">No campaigns in the account.</p>}
              {data.campaigns && data.campaigns.length > 0 && (
                <div className="overflow-x-auto">
                  <table className="w-full text-sm min-w-[760px]">
                    <thead>
                      <tr className="text-white/50 text-xs uppercase tracking-wider text-left">
                        <th className="py-2 pr-2">Campaign</th><th className="py-2 px-2">Status</th><th className="py-2 px-2 text-right">Budget/day</th>
                        <th className="py-2 px-2 text-right">Spent</th><th className="py-2 px-2 text-right">Clicks</th><th className="py-2 px-2 text-right">Purchases</th>
                        <th className="py-2 px-2 text-right">Cost / purchase</th><th className="py-2 px-2 text-right">Revenue</th><th />
                      </tr>
                    </thead>
                    <tbody>
                      {data.campaigns.map(c => (
                        <tr key={c.id} className="border-t border-white/5 text-white/85">
                          <td className="py-2 pr-2"><p className="font-semibold text-white">{c.name}</p>{c.type && <p className="text-white/40 text-[11px]">{c.type}</p>}</td>
                          <td className="py-2 px-2"><span className={`text-[11px] rounded-full px-2 py-0.5 border ${isOn(c.status) ? "border-green-500/30 bg-green-500/10 text-green-400" : "border-white/15 text-white/60"}`}>{c.status}</span></td>
                          <td className="py-2 px-2 text-right">{c.dailyBudget != null ? money(c.dailyBudget) : c.lifetimeBudget != null ? `${money(c.lifetimeBudget)} total` : "–"}</td>
                          <td className="py-2 px-2 text-right">{money(c.spend)}</td>
                          <td className="py-2 px-2 text-right">{c.clicks.toLocaleString()}</td>
                          <td className="py-2 px-2 text-right">{c.conversions.toLocaleString(undefined, { maximumFractionDigits: 1 })}</td>
                          <td className="py-2 px-2 text-right">{c.conversions ? money(c.spend / c.conversions) : "–"}</td>
                          <td className="py-2 px-2 text-right">{c.conversionValue ? money(c.conversionValue) : "–"}</td>
                          <td className="py-2 pl-2 text-right">
                            {(isOn(c.status) || c.status === "PAUSED") && (
                              <button onClick={() => toggleCampaign(c)} disabled={busy !== null}
                                className={`${btn} ${isOn(c.status) ? "border border-white/15 text-white/80 hover:text-white" : "bg-green-600 hover:bg-green-500 text-white"}`}>
                                {isOn(c.status) ? <><Pause size={12} /> Pause</> : <><Play size={12} /> Turn on</>}
                              </button>
                            )}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          )}

          {data.connected && <CustomerListsPanel adminToken={adminToken} platform={platform} />}

          {/* Drafts */}
          <div className="space-y-4">
            <div className="flex flex-wrap gap-2">
              {(["proposed", "created", "rejected"] as const).map(v => (
                <button key={v} onClick={() => setView(v)}
                  className={`${btn} ${view === v ? "bg-yellow-500 text-black" : "border border-white/15 text-white/70 hover:text-white"}`}>
                  {v === "proposed" ? "Proposed by Claude" : v === "created" ? "Created" : "Rejected"} ({counts[v]})
                </button>
              ))}
            </div>
            {drafts.length === 0 && (
              <p className="text-white/60 text-sm">
                {view === "proposed" ? `No ${LABEL[platform]} drafts waiting. Ask Claude to propose some — they'll appear here for review.` : "Nothing here."}
              </p>
            )}
            {drafts.map(d => (
              <div key={d.id} className="rounded-2xl border border-white/10 bg-white/[0.03] p-5 space-y-4">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <p className="text-white font-bold text-lg">{d.name}</p>
                    <p className="text-white/60 text-xs">
                      Proposed {when(d.created_at)} · {budgetLabel(d.spec)}
                      {d.spec.startDate && ` · from ${d.spec.startDate}`}{d.spec.endDate && ` to ${d.spec.endDate}`}
                      {d.launched_at && ` · created ${when(d.launched_at)}`}
                    </p>
                  </div>
                  <span className={`text-[11px] rounded-full px-2 py-0.5 border ${d.status === "created" ? "border-green-500/30 text-green-400" : d.status === "error" ? "border-red-500/30 text-red-400" : d.status === "rejected" ? "border-white/15 text-white/50" : "border-yellow-500/30 text-yellow-400"}`}>
                    {d.status === "draft" ? "awaiting review" : d.status}
                  </span>
                </div>

                {d.rationale && <p className="text-white/80 text-sm whitespace-pre-wrap border-l-2 border-yellow-500/40 pl-3">{d.rationale}</p>}

                {platform === "google" ? (
                  <p className="text-white/70 text-sm"><span className="text-white/50">Where:</span> {d.spec.locations?.map(l => `${l.label} (${l.radiusMiles} mi)`).join(" · ") || "—"}</p>
                ) : (
                  <div className="space-y-2">
                    <p className="text-white/70 text-sm"><span className="text-white/50">Goal:</span> {META_GOAL_LABEL[d.spec.goal ?? "sales"]}
                      {d.spec.goal === "event_responses" && d.spec.eventId && <a href={facebookEventUrl(d.spec.eventId)} target="_blank" rel="noreferrer" className="text-yellow-400 text-xs inline-flex items-center gap-1 ml-2">Facebook event<ExternalLink size={11} /></a>}</p>
                    <p className="text-white/70 text-sm"><span className="text-white/50">Ages:</span> {Math.max(21, d.spec.ageMin ?? 21)}–{d.spec.ageMax ?? "65+"}</p>
                    {metaAdSets(d.spec as unknown as MetaSpec).map(s => (
                      <div key={s.name} className="rounded-lg border border-white/10 px-3 py-2 text-sm text-white/75">
                        <p className="text-white font-semibold">Ad set: {s.name}{(s.lifetimeBudget || s.dailyBudget) ? <span className="text-yellow-400 font-normal"> · {budgetLabel(s)}</span> : null}</p>
                        <p><span className="text-white/50">Where:</span> {s.locations?.map(l => `${l.label} (${l.radiusMiles} mi)`).join(" · ") || "—"}</p>
                        <p><span className="text-white/50">Who:</span> {s.audiences?.length ? s.audiences.map(a => a.name).join(", ") : "Everyone 21+ in that area"}</p>
                        {!!s.excludeAudiences?.length && <p><span className="text-white/50">Excluding:</span> {s.excludeAudiences.map(a => a.name).join(", ")}</p>}
                      </div>
                    ))}
                  </div>
                )}

                {platform === "google" && d.spec.groups?.map(g => (
                  <div key={g.name} className="rounded-xl border border-white/10 p-4 space-y-2">
                    <p className="text-white font-semibold">{g.name} <a href={g.url} target="_blank" rel="noreferrer" className="text-yellow-400 text-xs inline-flex items-center gap-1 ml-2">{g.url.replace("https://www.", "")}<ExternalLink size={11} /></a></p>
                    <div><p className="text-white/50 text-xs uppercase tracking-wider">Headlines</p><p className="text-white/85 text-sm">{g.headlines.join(" | ")}</p></div>
                    <div><p className="text-white/50 text-xs uppercase tracking-wider">Descriptions</p>{g.descriptions.map(x => <p key={x} className="text-white/85 text-sm">{x}</p>)}</div>
                    <div><p className="text-white/50 text-xs uppercase tracking-wider">Keywords</p><p className="text-white/70 text-sm">{g.keywords.map(([t, m]) => m === "EXACT" ? `[${t}]` : m === "PHRASE" ? `"${t}"` : t).join(", ")}</p></div>
                  </div>
                ))}
                {platform === "google" && !!d.spec.negatives?.length && <p className="text-white/50 text-xs">Never show for: {d.spec.negatives.join(", ")}</p>}

                {platform === "meta" && (
                  <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                    {d.spec.ads?.map(a => (
                      <div key={a.name} className={`rounded-xl border border-white/10 bg-black/30 overflow-hidden ${a.cards?.length ? "sm:col-span-2 lg:col-span-3" : ""}`}>
                        <p className="px-3 pt-3 text-white/50 text-[11px] uppercase tracking-wider">{a.name}{a.adSets?.length ? ` · only in: ${a.adSets.join(", ")}` : ""}</p>
                        <p className="px-3 py-2 text-white/90 text-sm whitespace-pre-wrap">{a.primaryText}</p>
                        {a.cards?.length ? (
                          <div className="flex gap-2 overflow-x-auto px-3 pb-3 snap-x">
                            {a.cards.map((c, i) => (
                              <div key={i} className="w-48 flex-shrink-0 snap-start rounded-lg border border-white/10 overflow-hidden">
                                {/* eslint-disable-next-line @next/next/no-img-element -- ad creative preview */}
                                <img src={c.imageUrl} alt="" className="w-full aspect-square object-cover bg-white/5" />
                                <div className="px-2 py-1.5 bg-white/[0.04]">
                                  <p className="text-white text-xs font-semibold">{c.headline}</p>
                                  {c.description && <p className="text-white/60 text-[11px]">{c.description}</p>}
                                </div>
                              </div>
                            ))}
                          </div>
                        ) : a.videoId ? (
                          <div className="relative">
                            {/* eslint-disable-next-line @next/next/no-img-element -- video thumbnail from Meta */}
                            <img src={a.thumbnailUrl || data?.videos?.[a.videoId]?.picture || ""} alt="" className="w-full aspect-[9/16] max-h-96 object-cover bg-white/5" />
                            <span className="absolute left-2 top-2 rounded bg-black/70 px-2 py-0.5 text-[11px] text-white">
                              ▶ Video {data?.videos?.[a.videoId] ? `· ${Math.round(data.videos[a.videoId]!.length)}s${data.videos[a.videoId]!.status !== "ready" ? ` · ${data.videos[a.videoId]!.status}` : ""}` : "· not found in the ad account"}
                            </span>
                          </div>
                        ) : (
                          <>
                            {/* eslint-disable-next-line @next/next/no-img-element -- external ad creative preview */}
                            <img src={a.imageUrl} alt="" className="w-full aspect-square object-cover bg-white/5" />
                          </>
                        )}
                        <div className="flex items-center justify-between gap-2 px-3 py-2 bg-white/[0.04]">
                          <div className="min-w-0">
                            <p className="text-white/40 text-[10px] uppercase truncate">{d.spec.goal === "event_responses" ? "Facebook event" : a.link.replace("https://", "")}</p>
                            {!a.cards?.length && <p className="text-white text-sm font-semibold">{a.headline}</p>}
                            {!a.cards?.length && a.description && <p className="text-white/60 text-xs">{a.description}</p>}
                            {!!a.cards?.length && <p className="text-white/60 text-xs">Carousel · {a.cards.length} cards, shown in this order</p>}
                          </div>
                          <span className="flex-shrink-0 rounded-md bg-white/10 px-2 py-1 text-[11px] text-white">{(d.spec.goal === "event_responses" ? "INTERESTED" : a.cta || "BUY_TICKETS").replace(/_/g, " ").toLowerCase().replace(/^./, c => c.toUpperCase())}</span>
                        </div>
                      </div>
                    ))}
                  </div>
                )}

                {d.problems.length > 0 && d.status !== "created" && (
                  <div className="rounded-xl border border-red-500/30 bg-red-500/10 p-3 text-sm text-red-300">
                    <p className="flex items-center gap-1.5 font-semibold mb-1"><AlertTriangle size={14} /> Must be fixed before it can go to {LABEL[platform]}</p>
                    <ul className="list-disc pl-5">{d.problems.map(p => <li key={p}>{p}</li>)}</ul>
                  </div>
                )}
                {d.last_check && d.status !== "created" && (
                  <p className={`text-sm flex items-start gap-1.5 ${d.last_check.ok ? "text-green-400" : "text-red-400"}`}>
                    {d.last_check.ok ? <CheckCircle2 size={14} className="mt-0.5 flex-shrink-0" /> : <AlertTriangle size={14} className="mt-0.5 flex-shrink-0" />}
                    <span>Last check ({when(d.last_check.at)}): {d.last_check.message}</span>
                  </p>
                )}
                {d.last_error && d.status === "error" && <p className="text-red-400 text-sm">Creating failed: {d.last_error}</p>}
                {d.status === "created" && (
                  <p className="text-green-400 text-sm">In {LABEL[platform]}, paused at creation{d.external_ids?.campaignId ? ` (campaign ${String(d.external_ids.campaignId)})` : ""}. Turn it on from the campaign list above.</p>
                )}

                {editing?.id === d.id && (
                  <div className="rounded-xl border border-yellow-500/30 bg-yellow-500/[0.04] p-4 space-y-4">
                    <p className="text-white font-semibold text-sm">Edit the words — images, audiences and budget stay the same.</p>
                    {editing.ads.map((a, i) => (
                      <div key={i} className="space-y-2">
                        <p className="text-white/50 text-[11px] uppercase tracking-wider">{a.name}</p>
                        <label className="block text-white/60 text-xs">Main text (above the images)
                          <textarea value={a.primaryText} onChange={e => setAd(i, { primaryText: e.target.value })} rows={13}
                            className="mt-1 w-full rounded-lg bg-black/40 border border-white/15 p-2 text-sm text-white" />
                        </label>
                        {!a.cards?.length && (
                          <label className="block text-white/60 text-xs">Headline
                            <input value={a.headline} onChange={e => setAd(i, { headline: e.target.value })} className="mt-1 w-full rounded-lg bg-black/40 border border-white/15 p-2 text-sm text-white" />
                          </label>
                        )}
                        {a.cards?.map((c, j) => (
                          <div key={j} className="grid gap-2 sm:grid-cols-[3rem_1fr_1fr] items-center">
                            {/* eslint-disable-next-line @next/next/no-img-element -- ad creative thumbnail */}
                            <img src={c.imageUrl} alt="" className="w-12 h-12 rounded object-cover" />
                            <input value={c.headline} maxLength={45} onChange={e => setCard(i, j, { headline: e.target.value })} placeholder="Card headline (45 max)"
                              className="rounded-lg bg-black/40 border border-white/15 p-2 text-sm text-white" />
                            <input value={c.description ?? ""} maxLength={30} onChange={e => setCard(i, j, { description: e.target.value })} placeholder="Card line 2 (30 max)"
                              className="rounded-lg bg-black/40 border border-white/15 p-2 text-sm text-white" />
                          </div>
                        ))}
                      </div>
                    ))}
                    <div className="flex gap-2">
                      <button onClick={saveText} disabled={busy !== null} className={`${btn} bg-yellow-500 hover:bg-yellow-400 text-black`}>{busy === `edit-${d.id}` ? "Saving…" : "Save text"}</button>
                      <button onClick={() => setEditing(null)} disabled={busy !== null} className={`${btn} text-white/60 hover:text-white`}>Cancel</button>
                    </div>
                  </div>
                )}

                {d.status !== "created" && (
                  <div className="flex flex-wrap gap-2 pt-1">
                    {d.status !== "rejected" ? (
                      <>
                        <button onClick={() => draftAction(d, "check")} disabled={busy !== null || !data.connected || d.problems.length > 0}
                          className={`${btn} border border-white/15 text-white/80 hover:text-white`}>{busy === `check-${d.id}` ? "Checking…" : `Check with ${platform === "google" ? "Google" : "Meta"}`}</button>
                        <button onClick={() => draftAction(d, "create")} disabled={busy !== null || !data.connected || d.problems.length > 0}
                          className={`${btn} bg-yellow-500 hover:bg-yellow-400 text-black`}>{busy === `create-${d.id}` ? "Creating…" : `Create in ${LABEL[platform]} (paused)`}</button>
                        {platform === "meta" && editing?.id !== d.id && (
                          <button onClick={() => setEditing({ id: d.id, ads: structuredClone(d.spec.ads ?? []) })} disabled={busy !== null}
                            className={`${btn} border border-white/15 text-white/80 hover:text-white`}>Edit text</button>
                        )}
                        <button onClick={() => draftAction(d, "reject")} disabled={busy !== null} className={`${btn} text-white/50 hover:text-red-400`}>Reject</button>
                      </>
                    ) : (
                      <button onClick={() => draftAction(d, "restore")} disabled={busy !== null} className={`${btn} border border-white/15 text-white/70 hover:text-white`}>Restore</button>
                    )}
                    {!data.connected && <span className="text-white/50 text-xs self-center">Connect {LABEL[platform]} above first.</span>}
                  </div>
                )}
              </div>
            ))}
          </div>
        </>
      )}
    </div>
  );
}
