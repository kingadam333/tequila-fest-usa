"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { Pencil, Plus, RefreshCw, Trash2, X } from "lucide-react";
import {
  CITY_FACTS, PHASES, PHASE_INFO, PLAN_CITIES, PLATFORMS, PLATFORM_LABEL, STATUSES, itemDates, offsetDate,
  type PlanCity, type PlanItem, type PlanPhase, type PlanPlatform, type PlanStatus,
} from "@/lib/marketingPlan";

// Admin → Marketing Plan: every ad and send planned for each city, laid out on
// the event's timeline (build 60 days out, hit it hard at 4 weeks, retarget in
// the final week). Ads themselves are still proposed and launched from the
// Meta Ads / Google Ads sections; this is the schedule they come from.

type EventDate = { date: string | null; label: string; status: string } | null;
type Draft = { id: string; name: string; platform: string; status: string };
type Data = { season: number; items: PlanItem[]; eventDates: Record<string, EventDate>; drafts: Draft[] };

const PLATFORM_STYLE: Record<PlanPlatform, string> = {
  meta: "bg-blue-500/15 text-blue-300 border-blue-500/30",
  google: "bg-emerald-500/15 text-emerald-300 border-emerald-500/30",
  email: "bg-yellow-500/15 text-yellow-300 border-yellow-500/30",
  sms: "bg-purple-500/15 text-purple-300 border-purple-500/30",
  organic: "bg-white/10 text-white/70 border-white/20",
};
const STATUS_STYLE: Record<PlanStatus, string> = {
  planned: "text-white/70", drafted: "text-yellow-300", live: "text-green-400", done: "text-white/40", skipped: "text-white/30 line-through",
};
const money = (n: number) => `$${Math.round(n).toLocaleString("en-US")}`;
const fmt = (d: string | null) => d ? new Date(d + "T12:00:00Z").toLocaleDateString("en-US", { month: "short", day: "numeric", timeZone: "UTC" }) : null;
const today = () => new Date().toISOString().slice(0, 10);
const daysUntil = (d: string) => Math.round((Date.parse(d + "T12:00:00Z") - Date.parse(today() + "T12:00:00Z")) / 86400000);

function rangeLabel(item: PlanItem, eventDate: string | null) {
  const { start, end } = itemDates(item, eventDate);
  if (start || end) {
    const s = fmt(start), e = fmt(end);
    return s && e && s !== e ? `${s} – ${e}` : (s || e)!;
  }
  if (item.start_offset_days != null) {
    const off = (n: number) => n === 0 ? "event day" : n > 0 ? `${n}d before` : `${-n}d after`;
    return item.end_offset_days != null && item.end_offset_days !== item.start_offset_days
      ? `${off(item.start_offset_days)} → ${off(item.end_offset_days)} (date TBA)` : `${off(item.start_offset_days)} (date TBA)`;
  }
  return "no dates";
}

type FormState = {
  id?: string; platform: PlanPlatform; phase: PlanPhase; title: string; objective: string; audience: string; budget: string;
  timing: "offset" | "fixed"; start_offset_days: string; end_offset_days: string; start_date: string; end_date: string;
  keywords: string; notes: string; status: PlanStatus; ad_draft_id: string;
};
const blankForm = (phase: PlanPhase): FormState => ({
  platform: "meta", phase, title: "", objective: "", audience: "", budget: "0", timing: phase === "holiday" ? "fixed" : "offset",
  start_offset_days: "", end_offset_days: "", start_date: "", end_date: "", keywords: "", notes: "", status: "planned", ad_draft_id: "",
});
const toForm = (i: PlanItem): FormState => ({
  id: i.id, platform: i.platform, phase: i.phase, title: i.title, objective: i.objective || "", audience: i.audience || "", budget: String(i.budget),
  timing: i.start_date || i.end_date ? "fixed" : "offset",
  start_offset_days: i.start_offset_days?.toString() ?? "", end_offset_days: i.end_offset_days?.toString() ?? "",
  start_date: i.start_date || "", end_date: i.end_date || "", keywords: i.keywords.join("\n"), notes: i.notes || "", status: i.status, ad_draft_id: i.ad_draft_id || "",
});

export default function MarketingPlanSection({ adminToken }: { adminToken: string }) {
  const [season] = useState(2027);
  const [data, setData] = useState<Data | null>(null);
  const [city, setCity] = useState<PlanCity>("cincinnati");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [form, setForm] = useState<FormState | null>(null);
  const [openKeywords, setOpenKeywords] = useState<Record<string, boolean>>({});

  const api = useCallback(async (url: string, method = "GET", body?: unknown) => {
    const res = await fetch(url, { method, cache: "no-store", headers: { "x-admin-token": adminToken, ...(body ? { "content-type": "application/json" } : {}) }, body: body ? JSON.stringify(body) : undefined });
    const d = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(d.error || `Request failed (${res.status})`);
    return d;
  }, [adminToken]);

  const fetchPlan = useCallback(() => api(`/api/admin/marketing-plan?season=${season}`) as Promise<Data>, [api, season]);
  const load = useCallback(async () => {
    setError("");
    try { setData(await fetchPlan()); } catch (e) { setError(e instanceof Error ? e.message : "Failed to load"); }
  }, [fetchPlan]);
  useEffect(() => {
    let cancelled = false;
    fetchPlan().then(d => { if (!cancelled) setData(d); }).catch(e => { if (!cancelled) setError(e instanceof Error ? e.message : "Failed to load"); });
    return () => { cancelled = true; };
  }, [fetchPlan]);

  const run = async (fn: () => Promise<unknown>) => {
    setBusy(true); setError("");
    try { await fn(); await load(); } catch (e) { setError(e instanceof Error ? e.message : "Failed"); } finally { setBusy(false); }
  };

  const eventDate = data?.eventDates[city]?.date ?? null;
  const items = useMemo(() => (data?.items ?? []).filter(i => i.city === city), [data, city]);
  const active = items.filter(i => i.status !== "skipped");
  const total = active.reduce((s, i) => s + Number(i.budget), 0);
  const byPlatform = PLATFORMS.map(p => [p, active.filter(i => i.platform === p).reduce((s, i) => s + Number(i.budget), 0)] as const).filter(([, v]) => v > 0);
  const seasonTotal = (data?.items ?? []).filter(i => i.status !== "skipped").reduce((s, i) => s + Number(i.budget), 0);

  const phaseRange = (p: PlanPhase) => {
    if (!eventDate) return null;
    const r: Partial<Record<PlanPhase, [number, number]>> = { announce: [120, 61], build: [60, 29], push: [28, 8], final: [7, 0], post: [-1, -14] };
    const x = r[p]; return x ? `${fmt(offsetDate(eventDate, x[0]))} – ${fmt(offsetDate(eventDate, x[1]))}` : null;
  };
  const currentPhase: PlanPhase | null = (() => {
    if (!eventDate) return null;
    const d = daysUntil(eventDate);
    return d > 120 ? "holiday" : d > 60 ? "announce" : d >= 29 ? "build" : d >= 8 ? "push" : d >= 0 ? "final" : "post";
  })();

  const save = () => form && run(async () => {
    const body = {
      city, season, platform: form.platform, phase: form.phase, title: form.title, objective: form.objective, audience: form.audience,
      budget: form.budget, keywords: form.keywords, notes: form.notes, status: form.status, ad_draft_id: form.ad_draft_id || null,
      ...(form.timing === "fixed"
        ? { start_date: form.start_date, end_date: form.end_date, start_offset_days: null, end_offset_days: null }
        : { start_offset_days: form.start_offset_days, end_offset_days: form.end_offset_days, start_date: null, end_date: null }),
    };
    if (form.id) await api(`/api/admin/marketing-plan/${form.id}`, "PATCH", body);
    else await api(`/api/admin/marketing-plan`, "POST", body);
    setForm(null);
  });

  const input = "w-full bg-white/5 border border-white/15 rounded-lg px-3 py-2 text-white text-sm outline-none focus:border-yellow-500/50";
  const ev = data?.eventDates[city];

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="font-display text-3xl text-white tracking-wider">MARKETING PLAN {season}</h2>
          <p className="text-white/60 text-sm max-w-2xl">What runs for each city and when: low-cost reach from 60 days out, the heavy push at 4 weeks, retargeting in the final week. Ads are proposed and launched from Meta Ads / Google Ads; this is the schedule they come from.</p>
        </div>
        <button onClick={load} disabled={busy} className="flex items-center gap-2 text-white/70 hover:text-white text-sm cursor-pointer"><RefreshCw size={15} /> Refresh</button>
      </div>

      {error && <p className="text-red-400 text-sm bg-red-500/10 border border-red-500/20 rounded-lg px-3 py-2">{error}</p>}

      <div className="flex flex-wrap gap-2">
        {PLAN_CITIES.map(c => {
          const n = (data?.items ?? []).filter(i => i.city === c && i.status !== "skipped").reduce((s, i) => s + Number(i.budget), 0);
          return (
            <button key={c} onClick={() => setCity(c)} className={`px-4 py-2 rounded-xl border text-sm cursor-pointer ${c === city ? "bg-yellow-500 text-black border-yellow-500 font-bold" : "border-white/15 text-white/80 hover:border-white/40"}`}>
              {CITY_FACTS[c].name} <span className={c === city ? "text-black/70" : "text-white/40"}>· {money(n)}</span>
            </button>
          );
        })}
        <span className="self-center text-white/50 text-sm ml-2">Season total {money(seasonTotal)}</span>
      </div>

      {!data ? <p className="text-white/50 text-sm">Loading…</p> : (
        <>
          <div className="grid gap-3 sm:grid-cols-3">
            <div className="bg-white/5 border border-white/10 rounded-2xl p-4">
              <p className="text-white/50 text-xs uppercase tracking-widest">Event</p>
              <p className="text-white text-lg font-bold">{ev ? (eventDate ? fmt(eventDate) + `, ${eventDate.slice(0, 4)}` : ev.label) : "No event row yet"}</p>
              <p className="text-white/50 text-xs">{eventDate ? (daysUntil(eventDate) >= 0 ? `${daysUntil(eventDate)} days away` : "finished") : "Offset-timed items get dates once the event has one."}{ev ? ` · ${ev.status}` : ""}</p>
            </div>
            <div className="bg-white/5 border border-white/10 rounded-2xl p-4">
              <p className="text-white/50 text-xs uppercase tracking-widest">Budget ({CITY_FACTS[city].name})</p>
              <p className="text-white text-lg font-bold">{money(total)}</p>
              <p className="text-white/50 text-xs">{byPlatform.map(([p, v]) => `${PLATFORM_LABEL[p]} ${money(v)}`).join(" · ") || "—"}</p>
            </div>
            <div className="bg-white/5 border border-white/10 rounded-2xl p-4">
              <p className="text-white/50 text-xs uppercase tracking-widest">Right now</p>
              <p className="text-white text-lg font-bold">{currentPhase ? PHASE_INFO[currentPhase].label : "—"}</p>
              <p className="text-white/50 text-xs">{active.filter(i => i.status === "live").length} live · {active.filter(i => i.status === "planned").length} planned · {active.filter(i => i.status === "drafted").length} drafted</p>
            </div>
          </div>

          {items.length === 0 && (
            <div className="bg-white/5 border border-dashed border-white/20 rounded-2xl p-6 text-center">
              <p className="text-white mb-1">No plan for {CITY_FACTS[city].name} yet.</p>
              <p className="text-white/50 text-sm mb-4">Load the standard plan (Meta + Google Search with competitor keywords + email/text), then edit it.</p>
              <button disabled={busy} onClick={() => run(() => api("/api/admin/marketing-plan", "POST", { action: "seed", city, season }))}
                className="bg-yellow-500 hover:bg-yellow-400 text-black font-bold px-5 py-2 rounded-xl text-sm cursor-pointer disabled:opacity-50">Load standard plan</button>
            </div>
          )}

          {PHASES.map(phase => {
            const list = items.filter(i => i.phase === phase);
            if (!list.length && phase === "holiday") return null;
            const phaseBudget = list.filter(i => i.status !== "skipped").reduce((s, i) => s + Number(i.budget), 0);
            const range = phaseRange(phase);
            return (
              <section key={phase} className={`rounded-2xl border p-4 sm:p-5 ${currentPhase === phase ? "border-yellow-500/50 bg-yellow-500/[0.04]" : "border-white/10 bg-white/[0.02]"}`}>
                <div className="flex flex-wrap items-baseline justify-between gap-2 mb-1">
                  <h3 className="font-display text-xl text-white tracking-wider">
                    {PHASE_INFO[phase].label.toUpperCase()} <span className="text-white/40 text-sm font-sans tracking-normal">{PHASE_INFO[phase].when}{range ? ` · ${range}` : ""}</span>
                    {currentPhase === phase && <span className="ml-2 text-[10px] font-sans tracking-widest bg-yellow-500 text-black px-2 py-0.5 rounded-full align-middle">NOW</span>}
                  </h3>
                  <span className="text-white/70 text-sm">{money(phaseBudget)}</span>
                </div>
                <p className="text-white/50 text-xs mb-3">{PHASE_INFO[phase].why}</p>
                <div className="space-y-2">
                  {list.map(item => {
                    const draft = data.drafts.find(d => d.id === item.ad_draft_id);
                    return (
                      <div key={item.id} className="bg-black/30 border border-white/10 rounded-xl p-3">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className={`text-[11px] px-2 py-0.5 rounded-full border ${PLATFORM_STYLE[item.platform]}`}>{PLATFORM_LABEL[item.platform]}</span>
                          <span className={`font-semibold text-sm ${STATUS_STYLE[item.status]}`}>{item.title}</span>
                          <span className="text-white/40 text-xs">{rangeLabel(item, eventDate)}</span>
                          <span className="ml-auto flex items-center gap-2">
                            {Number(item.budget) > 0 && <span className="text-white text-sm font-bold">{money(Number(item.budget))}</span>}
                            <select value={item.status} disabled={busy}
                              onChange={e => run(() => api(`/api/admin/marketing-plan/${item.id}`, "PATCH", { status: e.target.value }))}
                              className="bg-white/5 border border-white/15 rounded-lg text-xs text-white px-2 py-1 cursor-pointer">
                              {STATUSES.map(s => <option key={s} value={s} className="bg-black">{s}</option>)}
                            </select>
                            <button aria-label="Edit" onClick={() => setForm(toForm(item))} className="text-white/50 hover:text-white cursor-pointer"><Pencil size={15} /></button>
                            <button aria-label="Delete" disabled={busy} onClick={() => confirm(`Delete "${item.title}"?`) && run(() => api(`/api/admin/marketing-plan/${item.id}`, "DELETE"))} className="text-white/40 hover:text-red-400 cursor-pointer"><Trash2 size={15} /></button>
                          </span>
                        </div>
                        {(item.objective || item.audience || item.notes || draft) && (
                          <div className="mt-2 text-xs text-white/60 space-y-0.5">
                            {item.objective && <p><span className="text-white/40">Setup:</span> {item.objective}</p>}
                            {item.audience && <p><span className="text-white/40">Who:</span> {item.audience}</p>}
                            {item.notes && <p><span className="text-white/40">Notes:</span> {item.notes}</p>}
                            {draft && <p><span className="text-white/40">Ad draft:</span> {draft.name} ({draft.status})</p>}
                          </div>
                        )}
                        {item.keywords.length > 0 && (
                          <div className="mt-2">
                            <button onClick={() => setOpenKeywords(k => ({ ...k, [item.id]: !k[item.id] }))} className="text-xs text-emerald-300/80 hover:text-emerald-300 cursor-pointer">
                              {openKeywords[item.id] ? "Hide" : "Show"} {item.keywords.length} keywords
                            </button>
                            {openKeywords[item.id] && (
                              <div className="flex flex-wrap gap-1 mt-1.5">
                                {item.keywords.map(k => <span key={k} className="text-[11px] bg-white/5 border border-white/10 rounded-full px-2 py-0.5 text-white/70">{k}</span>)}
                              </div>
                            )}
                          </div>
                        )}
                      </div>
                    );
                  })}
                  <button onClick={() => setForm(blankForm(phase))} className="flex items-center gap-1.5 text-xs text-white/50 hover:text-white cursor-pointer"><Plus size={14} /> Add to {PHASE_INFO[phase].label.toLowerCase()}</button>
                </div>
              </section>
            );
          })}
          {!items.some(i => i.phase === "holiday") && items.length > 0 && (
            <button onClick={() => setForm(blankForm("holiday"))} className="flex items-center gap-1.5 text-xs text-white/50 hover:text-white cursor-pointer"><Plus size={14} /> Add a holiday / off-season item</button>
          )}
        </>
      )}

      {form && (
        <div className="fixed inset-0 z-[60] bg-black/80 flex items-center justify-center p-4" onClick={e => { if (e.target === e.currentTarget && !busy) setForm(null); }}>
          <div className="bg-[#0d0500] border border-white/15 rounded-2xl p-5 w-full max-w-xl max-h-[90vh] overflow-y-auto space-y-3">
            <div className="flex justify-between items-center">
              <h3 className="font-display text-2xl text-white tracking-wider">{form.id ? "EDIT" : "ADD"} — {CITY_FACTS[city].name.toUpperCase()}</h3>
              <button aria-label="Close" onClick={() => setForm(null)} className="text-white/60 hover:text-white cursor-pointer"><X size={20} /></button>
            </div>
            <input className={input} placeholder="Title" value={form.title} onChange={e => setForm({ ...form, title: e.target.value })} />
            <div className="grid grid-cols-3 gap-2">
              <select className={input} value={form.platform} onChange={e => setForm({ ...form, platform: e.target.value as PlanPlatform })}>{PLATFORMS.map(p => <option key={p} value={p} className="bg-black">{PLATFORM_LABEL[p]}</option>)}</select>
              <select className={input} value={form.phase} onChange={e => setForm({ ...form, phase: e.target.value as PlanPhase })}>{PHASES.map(p => <option key={p} value={p} className="bg-black">{PHASE_INFO[p].label}</option>)}</select>
              <input className={input} type="number" min={0} step={10} placeholder="Budget $" value={form.budget} onChange={e => setForm({ ...form, budget: e.target.value })} />
            </div>
            <div className="flex gap-3 text-sm text-white/70">
              <label className="flex items-center gap-1.5 cursor-pointer"><input type="radio" checked={form.timing === "offset"} onChange={() => setForm({ ...form, timing: "offset" })} /> Days before the event</label>
              <label className="flex items-center gap-1.5 cursor-pointer"><input type="radio" checked={form.timing === "fixed"} onChange={() => setForm({ ...form, timing: "fixed" })} /> Fixed dates</label>
            </div>
            {form.timing === "offset" ? (
              <div className="grid grid-cols-2 gap-2">
                <input className={input} type="number" placeholder="Start: days before (e.g. 60)" value={form.start_offset_days} onChange={e => setForm({ ...form, start_offset_days: e.target.value })} />
                <input className={input} type="number" placeholder="End: days before (e.g. 29)" value={form.end_offset_days} onChange={e => setForm({ ...form, end_offset_days: e.target.value })} />
              </div>
            ) : (
              <div className="grid grid-cols-2 gap-2">
                <input className={input} type="date" value={form.start_date} onChange={e => setForm({ ...form, start_date: e.target.value })} />
                <input className={input} type="date" value={form.end_date} onChange={e => setForm({ ...form, end_date: e.target.value })} />
              </div>
            )}
            <textarea className={input} rows={2} placeholder="Setup (objective, campaign type, daily budget)" value={form.objective} onChange={e => setForm({ ...form, objective: e.target.value })} />
            <textarea className={input} rows={2} placeholder="Who (audience, radius, exclusions)" value={form.audience} onChange={e => setForm({ ...form, audience: e.target.value })} />
            <textarea className={input} rows={4} placeholder="Keywords — one per line (Google)" value={form.keywords} onChange={e => setForm({ ...form, keywords: e.target.value })} />
            <textarea className={input} rows={2} placeholder="Notes (creative, copy)" value={form.notes} onChange={e => setForm({ ...form, notes: e.target.value })} />
            <div className="grid grid-cols-2 gap-2">
              <select className={input} value={form.status} onChange={e => setForm({ ...form, status: e.target.value as PlanStatus })}>{STATUSES.map(s => <option key={s} value={s} className="bg-black">{s}</option>)}</select>
              <select className={input} value={form.ad_draft_id} onChange={e => setForm({ ...form, ad_draft_id: e.target.value })}>
                <option value="" className="bg-black">No linked ad draft</option>
                {(data?.drafts ?? []).filter(d => d.platform === form.platform).map(d => <option key={d.id} value={d.id} className="bg-black">{d.name} ({d.status})</option>)}
              </select>
            </div>
            <div className="flex justify-end gap-2 pt-1">
              <button onClick={() => setForm(null)} className="text-white/60 hover:text-white text-sm px-4 py-2 cursor-pointer">Cancel</button>
              <button disabled={busy || !form.title.trim()} onClick={save} className="bg-yellow-500 hover:bg-yellow-400 text-black font-bold text-sm px-5 py-2 rounded-xl cursor-pointer disabled:opacity-50">{busy ? "Saving…" : "Save"}</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
