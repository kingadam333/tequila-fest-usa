"use client";

import { useCallback, useEffect, useState } from "react";
import { RefreshCw, Upload } from "lucide-react";

// Admin → Meta Ads / Google Ads: upload our customer lists (hashed on the
// server) as Meta Custom Audiences / Google Customer Match lists. Ad drafts
// then target or exclude them by id. See src/lib/customerAudiences.ts.

type Platform = "meta" | "google";
type Row = { source: string; name: string; meta: { id: string; size: number | null; status: string } | null; google: { id: string; size: number | null; status: string } | null };

export default function CustomerListsPanel({ adminToken, platform }: { adminToken: string; platform: Platform }) {
  const [rows, setRows] = useState<Row[] | null>(null);
  const [errors, setErrors] = useState<string[]>([]);
  const [busy, setBusy] = useState<string | null>(null);
  const [notice, setNotice] = useState<{ ok: boolean; text: string } | null>(null);

  const fetchLists = useCallback(async () => {
    const res = await fetch("/api/admin/ads/audiences", { headers: { "x-admin-token": adminToken }, cache: "no-store" });
    const d = await res.json();
    if (!res.ok) throw new Error(d.error || "Failed to load");
    return d as { sources: Row[]; errors: string[] };
  }, [adminToken]);

  useEffect(() => {
    let cancelled = false;
    fetchLists().then(d => { if (!cancelled) { setRows(d.sources.filter(r => !r.source.startsWith("brevo:"))); setErrors(d.errors); } }).catch(e => { if (!cancelled) setErrors([e.message]); });
    return () => { cancelled = true; };
  }, [fetchLists]);

  const reload = async () => {
    try { const d = await fetchLists(); setRows(d.sources.filter(r => !r.source.startsWith("brevo:"))); setErrors(d.errors); } catch (e) { setErrors([e instanceof Error ? e.message : "Failed to load"]); }
  };

  const upload = async (source: string) => {
    setBusy(source); setNotice(null);
    try {
      const res = await fetch("/api/admin/ads/audiences", { method: "POST", headers: { "x-admin-token": adminToken, "content-type": "application/json" }, body: JSON.stringify({ source, platform }) });
      const d = await res.json().catch(() => ({}));
      setNotice({ ok: res.ok, text: res.ok ? d.message : d.error || "Upload failed" });
      if (res.ok) await reload();
    } finally { setBusy(null); }
  };

  return (
    <section className="rounded-2xl border border-white/10 bg-white/[0.02] p-4 sm:p-5 space-y-3">
      <div className="flex items-center justify-between gap-2">
        <div>
          <h3 className="font-display text-xl text-white tracking-wider">CUSTOMER LISTS</h3>
          <p className="text-white/50 text-xs">Our ticket buyers and VIP buyers (from our own orders), uploaded to {platform === "meta" ? "Meta as Custom Audiences" : "Google as Customer Match lists"}. Emails and phones are hashed before they leave our server. Uploading again adds anyone new. The Brevo city lists are under Email (Brevo).</p>
        </div>
        <button onClick={reload} className="text-white/60 hover:text-white cursor-pointer" aria-label="Refresh"><RefreshCw size={15} /></button>
      </div>
      {notice && <p className={`text-sm rounded-lg px-3 py-2 ${notice.ok ? "bg-green-500/10 text-green-300" : "bg-red-500/10 text-red-300"}`}>{notice.text}</p>}
      {errors.map(e => <p key={e} className="text-red-300 text-xs">{e}</p>)}
      {!rows ? <p className="text-white/50 text-sm">Loading…</p> : (
        <div className="divide-y divide-white/5">
          {rows.map(r => {
            const have = r[platform];
            return (
              <div key={r.source} className="flex flex-wrap items-center gap-2 py-2">
                <span className="text-white text-sm flex-1 min-w-[12rem]">{r.name.replace("Tequila Fest — ", "")}</span>
                <span className="text-white/50 text-xs">
                  {have ? `${have.size != null ? `~${have.size.toLocaleString()} matched` : "size pending"}${have.status ? ` · ${have.status}` : ""} · id ${have.id.split("/").pop()}` : "not uploaded"}
                </span>
                <button disabled={!!busy} onClick={() => upload(r.source)}
                  className="flex items-center gap-1.5 text-xs rounded-lg border border-white/15 px-2.5 py-1 text-white/80 hover:text-white hover:border-white/40 cursor-pointer disabled:opacity-40">
                  <Upload size={12} /> {busy === r.source ? "Uploading…" : have ? "Update" : "Upload"}
                </button>
              </div>
            );
          })}
        </div>
      )}
    </section>
  );
}
