"use client";

import { useCallback, useEffect, useState } from "react";
import { ExternalLink, RefreshCw, Upload } from "lucide-react";

// Admin → Email (Brevo): each city's list (and sending it to Meta / Google as
// a customer list), the email and text sends planned in the Marketing Plan,
// Brevo drafts waiting to be sent, and how recent campaigns did, as a
// delivered → opened → clicked funnel. Read-only apart from the list upload;
// emails are written as Brevo drafts and sent from Brevo.

type List = { city: string; id: number | null; name: string | null; subscribers: number | null; unique: number | null; blocked: number | null };
type Camp = { id: number; name: string; subject: string; status: string; date: string | null; lists: number[]; sent: number; delivered: number; opened: number; clicked: number; unsubscribed: number; bounced: number };
type Planned = { id: string; city: string; platform: "email" | "sms"; phase: string; title: string; status: string; notes: string | null; start: string | null; end: string | null };
type Data = { lists: List[]; sent: Camp[]; drafts: Camp[]; planned: Planned[]; errors: string[] };
type Audience = { source: string; meta: { id: string; size: number | null } | null; google: { id: string; size: number | null } | null };

const title = (c: string) => c.charAt(0).toUpperCase() + c.slice(1);
const n = (v: number | null | undefined) => (v == null ? "—" : v.toLocaleString("en-US"));
const pct = (a: number, b: number) => (b ? `${((a / b) * 100).toFixed(1)}%` : "—");
const fmt = (d: string | null) => (d ? new Date(d.length === 10 ? d + "T12:00:00Z" : d).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric", timeZone: d.length === 10 ? "UTC" : undefined }) : "date TBA");

function Funnel({ c }: { c: Camp }) {
  const steps = [
    { label: "Sent", v: c.sent },
    { label: "Delivered", v: c.delivered },
    { label: "Opened", v: c.opened },
    { label: "Clicked", v: c.clicked },
  ];
  const top = Math.max(c.sent, 1);
  return (
    <div className="space-y-1">
      {steps.map((s, i) => (
        <div key={s.label} className="flex items-center gap-2 text-xs">
          <span className="w-16 text-white/50">{s.label}</span>
          <div className="flex-1 h-3 rounded bg-white/5 overflow-hidden">
            <div className="h-full rounded bg-[#F5A623]" style={{ width: `${Math.max((s.v / top) * 100, s.v ? 1 : 0)}%`, opacity: 1 - i * 0.18 }} />
          </div>
          <span className="w-28 text-right text-white/80 tabular-nums">{n(s.v)}{i > 0 ? <span className="text-white/40"> · {pct(s.v, i === 1 ? c.sent : c.delivered)}</span> : null}</span>
        </div>
      ))}
      <p className="text-[11px] text-white/40">Unsubscribed {n(c.unsubscribed)} · Bounced {n(c.bounced)}. Opens include Apple Mail auto-opens, so clicks are the truer number.</p>
    </div>
  );
}

export default function BrevoSection({ adminToken }: { adminToken: string }) {
  const [data, setData] = useState<Data | null>(null);
  const [aud, setAud] = useState<Record<string, Audience>>({});
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState<string | null>(null);
  const [notice, setNotice] = useState<{ ok: boolean; text: string } | null>(null);

  const load = useCallback(async () => {
    setErr("");
    try {
      const [b, a] = await Promise.all([
        fetch("/api/admin/brevo", { headers: { "x-admin-token": adminToken }, cache: "no-store" }).then(async r => { const d = await r.json(); if (!r.ok) throw new Error(d.error || "Failed to load Brevo"); return d as Data; }),
        fetch("/api/admin/ads/audiences", { headers: { "x-admin-token": adminToken }, cache: "no-store" }).then(r => r.json()).catch(() => ({ sources: [] })),
      ]);
      setData(b);
      setAud(Object.fromEntries(((a.sources ?? []) as Audience[]).filter(s => s.source.startsWith("brevo:")).map(s => [s.source, s])));
    } catch (e) { setErr(e instanceof Error ? e.message : "Failed to load"); }
  }, [adminToken]);

  useEffect(() => {
    let cancelled = false;
    (async () => { if (!cancelled) await load(); })();
    return () => { cancelled = true; };
  }, [load]);

  const upload = async (source: string, platform: "meta" | "google") => {
    setBusy(`${source}:${platform}`); setNotice(null);
    try {
      const res = await fetch("/api/admin/ads/audiences", { method: "POST", headers: { "x-admin-token": adminToken, "content-type": "application/json" }, body: JSON.stringify({ source, platform }) });
      const d = await res.json().catch(() => ({}));
      setNotice({ ok: res.ok, text: res.ok ? d.message : d.error || "Upload failed" });
      if (res.ok) await load();
    } finally { setBusy(null); }
  };

  const listName = (id: number) => data?.lists.find(l => l.id === id)?.city;

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between gap-3">
        <div>
          <h2 className="font-display text-3xl text-white tracking-wider">EMAIL (BREVO)</h2>
          <p className="text-white/50 text-sm">City lists, planned sends and how past emails did. Emails are written as drafts in Brevo and only go out when you send them there.</p>
        </div>
        <button onClick={load} className="text-white/60 hover:text-white cursor-pointer" aria-label="Refresh"><RefreshCw size={16} /></button>
      </div>
      {err && <p className="text-red-300 text-sm">{err}</p>}
      {data?.errors.map(e => <p key={e} className="text-red-300 text-xs">{e}</p>)}
      {notice && <p className={`text-sm rounded-lg px-3 py-2 ${notice.ok ? "bg-green-500/10 text-green-300" : "bg-red-500/10 text-red-300"}`}>{notice.text}</p>}
      {!data && !err && <p className="text-white/50 text-sm">Loading…</p>}

      {data && (
        <>
          <section className="rounded-2xl border border-white/10 bg-white/[0.02] p-4 sm:p-5 space-y-3">
            <h3 className="font-display text-xl text-white tracking-wider">CITY LISTS</h3>
            <p className="text-white/50 text-xs">Everyone on each city&apos;s Brevo list: past buyers from every ticket platform plus email sign-ups. Send a list to Meta or Google to show ads to these people (emails are hashed on our server first). Uploading again adds anyone new.</p>
            <div className="divide-y divide-white/5">
              {data.lists.map(l => {
                const src = `brevo:${l.city}`;
                const a = aud[src];
                return (
                  <div key={l.city} className="flex flex-wrap items-center gap-x-4 gap-y-2 py-2">
                    <div className="min-w-[10rem] flex-1">
                      <p className="text-white text-sm">{title(l.city)}</p>
                      <p className="text-white/40 text-xs">{l.id ? `List #${l.id}${l.name ? ` · ${l.name}` : ""}` : "No Brevo list set"}</p>
                    </div>
                    <div className="text-sm text-white/80 w-36"><span className="tabular-nums">{n(l.unique)}</span> <span className="text-white/40 text-xs">people</span>{l.blocked ? <p className="text-white/40 text-xs">{n(l.blocked)} unsubscribed</p> : null}</div>
                    {(["meta", "google"] as const).map(p => {
                      const have = a?.[p];
                      return (
                        <div key={p} className="flex items-center gap-2 text-xs">
                          <span className="text-white/50 w-28">{p === "meta" ? "Meta" : "Google"}: {have ? (have.size != null ? `~${n(have.size)}` : "uploaded") : "not sent"}</span>
                          <button disabled={!!busy || !l.id} onClick={() => upload(src, p)}
                            className="flex items-center gap-1 rounded-lg border border-white/15 px-2 py-1 text-white/80 hover:text-white hover:border-white/40 cursor-pointer disabled:opacity-40">
                            <Upload size={11} /> {busy === `${src}:${p}` ? "Sending…" : have ? "Update" : "Send"}
                          </button>
                        </div>
                      );
                    })}
                  </div>
                );
              })}
            </div>
          </section>

          <section className="rounded-2xl border border-white/10 bg-white/[0.02] p-4 sm:p-5 space-y-3">
            <h3 className="font-display text-xl text-white tracking-wider">PLANNED EMAILS &amp; TEXTS</h3>
            <p className="text-white/50 text-xs">From the Marketing Plan (edit them there). Dates fill in once a city&apos;s event date is set.</p>
            {!data.planned.length ? <p className="text-white/50 text-sm">Nothing planned yet.</p> : (
              <div className="divide-y divide-white/5">
                {data.planned.map(p => (
                  <div key={p.id} className="py-2 grid gap-1 sm:grid-cols-[7rem_1fr_9rem_5rem] sm:items-center">
                    <span className="text-white/70 text-sm">{title(p.city)} <span className="text-[10px] uppercase tracking-wider text-white/40">{p.platform === "sms" ? "Text" : "Email"}</span></span>
                    <span className="text-white text-sm">{p.title}{p.notes ? <span className="block text-white/40 text-xs">{p.notes}</span> : null}</span>
                    <span className="text-white/60 text-xs">{p.start ? (p.end && p.end !== p.start ? `${fmt(p.start)} – ${fmt(p.end)}` : fmt(p.start)) : "date TBA"}</span>
                    <span className="text-xs capitalize text-white/60">{p.status}</span>
                  </div>
                ))}
              </div>
            )}
          </section>

          <section className="rounded-2xl border border-white/10 bg-white/[0.02] p-4 sm:p-5 space-y-3">
            <h3 className="font-display text-xl text-white tracking-wider">DRAFTS IN BREVO</h3>
            {!data.drafts.length ? <p className="text-white/50 text-sm">No drafts.</p> : (
              <div className="divide-y divide-white/5">
                {data.drafts.map(c => (
                  <div key={c.id} className="py-2 flex flex-wrap items-center gap-x-3 gap-y-1">
                    <span className="text-white text-sm flex-1 min-w-[12rem]">{c.name}<span className="block text-white/40 text-xs">{c.subject}</span></span>
                    <span className="text-white/50 text-xs">{c.lists.map(id => listName(id) ? title(listName(id)!) : `List #${id}`).join(", ") || "no list yet"}</span>
                    <a href={`https://app.brevo.com/marketing-campaign/edit/${c.id}`} target="_blank" rel="noreferrer" className="flex items-center gap-1 text-xs text-[#F5A623] hover:underline">Open in Brevo <ExternalLink size={11} /></a>
                  </div>
                ))}
              </div>
            )}
          </section>

          <section className="rounded-2xl border border-white/10 bg-white/[0.02] p-4 sm:p-5 space-y-4">
            <h3 className="font-display text-xl text-white tracking-wider">RECENT CAMPAIGNS</h3>
            {!data.sent.length ? <p className="text-white/50 text-sm">No sent campaigns.</p> : data.sent.map(c => (
              <div key={c.id} className="rounded-xl border border-white/10 bg-black/20 p-3 space-y-2">
                <div className="flex flex-wrap items-baseline justify-between gap-2">
                  <p className="text-white text-sm">{c.name}<span className="block text-white/40 text-xs">{c.subject}</span></p>
                  <span className="text-white/50 text-xs">{fmt(c.date)}{c.lists.length ? ` · ${c.lists.map(id => listName(id) ? title(listName(id)!) : `List #${id}`).join(", ")}` : ""}</span>
                </div>
                <Funnel c={c} />
              </div>
            ))}
          </section>
        </>
      )}
    </div>
  );
}
