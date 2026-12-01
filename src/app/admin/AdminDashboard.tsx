"use client";

import { useState, useEffect, useCallback, useRef } from "react";
import { motion, AnimatePresence } from "framer-motion";
import Link from "next/link";
import Image from "next/image";
import {
  LayoutDashboard, Ticket, CalendarDays, Users, Tag, QrCode,
  MessageSquare, FileText, LogOut, Menu, X, TrendingUp, DollarSign,
  RefreshCw, Download, Send, CheckCircle, Search, Plus,
  Trash2, Edit2, Eye, AlertCircle, BarChart2, Mail, Utensils, Share2, Copy,
  Star, Gift, UserCheck, ChevronRight, Megaphone, ShieldCheck, Wrench, Sparkles, Bot, Link2, MapPin,
  ShieldAlert, Ban, Handshake, Trophy, BellRing,
} from "lucide-react";
import SocialShareSection from "./SocialShareSection";
import SecuritySection from "./SecuritySection";
import SponsorsSection from "./SponsorsSection";
import CouponsSection from "./CouponsSection";
import ContestSection from "./ContestSection";
import BlogSection from "./BlogSection";
import PushSection from "./PushSection";
import AdsSection from "./AdsSection";
import MarketingPlanSection from "./MarketingPlanSection";
import BrevoSection from "./BrevoSection";
import { BRAND_TIER_PRICES, BRAND_CITY_LABELS } from "@/lib/brandPackages";

// ─── Types ────────────────────────────────────────────────────────────────────
interface Order {
  id: string;
  orderNumber: string;
  customer: string;
  email: string;
  event: string;
  ticketType: string;
  quantity: number;
  total: number;
  status: string;
  date: string;
  paymentIntentId: string | null;
  receiptUrl: string | null;
}

interface StatsData {
  totalRevenue: number;
  totalTickets: number;
  totalOrders: number;
  ordersToday: number;
  source?: string;
  totalServiceFees?: number;
  totalPlatformFees?: number;
  totalStripeFees?: number;
  totalTicketRevenue?: number;
  byCity: Record<string, { revenue: number; tickets: number; byType?: Record<string, number> }>;
  byEvent?: Record<string, { revenue: number; tickets: number; byType?: Record<string, number> }>;
}

// ─── Data hook ────────────────────────────────────────────────────────────────
function useAdminData(adminToken: string) {
  const [orders, setOrders] = useState<Order[]>([]);
  const [stats, setStats] = useState<StatsData | null>(null);
  const [events, setEvents] = useState<EventRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const headers = { "x-admin-token": adminToken };

  const fetchAll = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const [ordersRes, statsRes, eventsRes] = await Promise.all([
        fetch("/api/admin/orders", { headers, cache: "no-store" }),
        fetch("/api/admin/stats", { headers, cache: "no-store" }),
        fetch("/api/admin/events", { headers, cache: "no-store" }),
      ]);

      if (ordersRes.status === 401 || statsRes.status === 401) {
        setError("unauthorized");
        setLoading(false);
        return;
      }

      const [ordersData, statsData, eventsData] = await Promise.all([
        ordersRes.json(),
        statsRes.json(),
        eventsRes.json(),
      ]);

      setOrders(ordersData.orders || []);
      setStats(statsData);
      setEvents(eventsData.events || []);
    } catch {
      setError("Failed to load data");
    } finally {
      setLoading(false);
    }
  }, [adminToken]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    if (adminToken) fetchAll();
  }, [adminToken, fetchAll]);

  // Auto-refresh every 60 seconds while logged in
  useEffect(() => {
    if (!adminToken) return;
    const interval = setInterval(() => fetchAll(), 60_000);
    return () => clearInterval(interval);
  }, [adminToken, fetchAll]);

  return { orders, stats, events, loading, error, refetch: fetchAll };
}

// Real event config — capacities, venues, colors (not dynamic data)
const EVENTS_CONFIG = [
  { id: 1, city: "Cincinnati", date: "June 13, 2026", venue: "Fountain Square", capacity: 500, status: "on_sale", color: "#F5A623" },
  { id: 2, city: "Cleveland", date: "July 25, 2026", venue: "Cuyahoga County Fairgrounds", capacity: 800, status: "on_sale", color: "#C8102E" },
  { id: 3, city: "Columbus", date: "August 8, 2026", venue: "Gravity / GCCC", capacity: 600, status: "on_sale", color: "#00A878" },
  { id: 4, city: "Phoenix", date: "To Be Announced", venue: "Phoenix Convention Center", capacity: 1000, status: "on_sale", color: "#7B2FBE" },
];

// ─── Sub-components ───────────────────────────────────────────────────────────

function StatCard({ icon, label, value, sub, color }: { icon: React.ReactNode; label: string; value: string; sub?: string; color: string }) {
  return (
    <div className="bg-white/[0.03] border border-white/10 rounded-2xl p-5">
      <div className="flex items-start justify-between mb-3">
        <div className="w-10 h-10 rounded-xl flex items-center justify-center" style={{ background: `${color}20`, color }}>
          {icon}
        </div>
      </div>
      <p className="font-display text-white text-3xl">{value}</p>
      <p className="text-white/80 text-sm mt-0.5">{label}</p>
      {sub && <p className="text-white/80 text-xs mt-1">{sub}</p>}
    </div>
  );
}

function StatusBadge({ status }: { status: string }) {
  const styles: Record<string, string> = {
    confirmed: "bg-green-500/15 text-green-400 border-green-500/30",
    refunded: "bg-red-500/15 text-red-400 border-red-500/30",
    pending: "bg-yellow-500/15 text-yellow-400 border-yellow-500/30",
    new: "bg-blue-500/15 text-blue-400 border-blue-500/30",
    read: "bg-white/10 text-white/80 border-white/20",
    replied: "bg-green-500/15 text-green-400 border-green-500/30",
    on_sale:        "bg-green-500/15 text-green-400 border-green-500/30",
    coming_soon:    "bg-yellow-500/15 text-yellow-400 border-yellow-500/30",
    sold_out:       "bg-red-500/15 text-red-400 border-red-500/30",
    cancelled:      "bg-red-900/20 text-red-500/70 border-red-900/30",
    draft:          "bg-white/5 text-white/80 border-white/10",
    "auto-replied": "bg-blue-500/15 text-blue-400 border-blue-500/30",
    "needs-review": "bg-orange-500/15 text-orange-400 border-orange-500/30",
    closed: "bg-white/5 text-white/80 border-white/10",
  };
  return (
    <span className={`text-xs font-bold px-2.5 py-0.5 rounded-full border uppercase tracking-wide ${styles[status as keyof typeof styles] || "bg-white/10 text-white/80 border-white/20"}`}>
      {status.replace(/_/g, " ")}
    </span>
  );
}

// ─── Sections ────────────────────────────────────────────────────────────────

const OVERVIEW_CITIES = ["All Cities", "Cincinnati", "Cleveland", "Columbus", "Phoenix"];
const OVERVIEW_YEARS = ["All Years", "2026", "2027"];

function OverviewSection({ stats: globalStats, orders, events, loading: globalLoading, adminToken }: { stats: StatsData | null; orders: Order[]; events: EventRow[]; loading: boolean; adminToken: string }) {
  const [filterCity, setFilterCity] = useState("All Cities");
  const [filterYear, setFilterYear] = useState("All Years");
  const [filteredStats, setFilteredStats] = useState<StatsData | null>(null);
  const [filtering, setFiltering] = useState(false);

  const isFiltered = filterCity !== "All Cities" || filterYear !== "All Years";
  const stats = isFiltered ? filteredStats : globalStats;
  const loading = isFiltered ? filtering : globalLoading;

  useEffect(() => {
    if (!isFiltered) { setFilteredStats(null); return; }
    setFiltering(true);
    const params = new URLSearchParams();
    if (filterCity !== "All Cities") params.set("city", filterCity);
    if (filterYear !== "All Years") params.set("year", filterYear);
    fetch(`/api/admin/stats?${params}`, { headers: { "x-admin-token": adminToken } })
      .then(r => r.json())
      .then(d => { setFilteredStats(d); setFiltering(false); });
  }, [filterCity, filterYear, adminToken, isFiltered]);

  return (
    <div className="space-y-8">
      <div>
        <div className="flex items-center gap-3 mb-6 flex-wrap">
          <h2 className="font-display text-white text-3xl">OVERVIEW</h2>
          <select
            value={filterCity}
            onChange={e => setFilterCity(e.target.value)}
            className="bg-white/[0.06] border border-white/15 text-white text-sm rounded-xl px-3 py-1.5 cursor-pointer focus:outline-none focus:border-yellow-500/50">
            {OVERVIEW_CITIES.map(c => <option key={c} value={c} className="bg-[#1a0e00]">{c}</option>)}
          </select>
          <select
            value={filterYear}
            onChange={e => setFilterYear(e.target.value)}
            className="bg-white/[0.06] border border-white/15 text-white text-sm rounded-xl px-3 py-1.5 cursor-pointer focus:outline-none focus:border-yellow-500/50">
            {OVERVIEW_YEARS.map(y => <option key={y} value={y} className="bg-[#1a0e00]">{y}</option>)}
          </select>
          {isFiltered && (
            <button onClick={() => { setFilterCity("All Cities"); setFilterYear("All Years"); }}
              className="text-white/80 hover:text-white text-xs border border-white/10 px-2 py-1 rounded-lg transition-all cursor-pointer">
              Clear
            </button>
          )}
        </div>
        {loading ? (
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
            {[...Array(4)].map((_, i) => <div key={i} className="h-28 bg-white/5 rounded-2xl animate-pulse" />)}
          </div>
        ) : (
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          <StatCard icon={<DollarSign size={18} />} label="Gross Revenue" value={`$${(stats?.totalRevenue || 0).toLocaleString()}`} sub="Tickets + fees" color="#F5A623" />
          <StatCard icon={<Ticket size={18} />} label="Tickets Sold" value={(stats?.totalTickets || 0).toString()} sub="Across all cities" color="#00A878" />
          <StatCard icon={<TrendingUp size={18} />} label="Orders Today" value={(stats?.ordersToday || 0).toString()} color="#7B2FBE" />
          <div className="bg-white/[0.03] border border-white/10 rounded-2xl p-5">
            <div className="flex items-start justify-between mb-3">
              <div className="w-10 h-10 rounded-xl flex items-center justify-center" style={{ background: "#C8102E20", color: "#C8102E" }}>
                <CheckCircle size={18} />
              </div>
            </div>
            <p className="font-display text-white text-3xl">${(stats?.totalServiceFees || 0).toFixed(2)}</p>
            <p className="text-white/80 text-sm mt-0.5">Service Fees</p>
            <div className="mt-2 space-y-0.5">
              <div className="flex justify-between text-xs">
                <span className="text-white/80">Platform</span>
                <span className="text-white/60">${(stats?.totalPlatformFees || 0).toFixed(2)}</span>
              </div>
              <div className="flex justify-between text-xs">
                <span className="text-white/80">Processing</span>
                <span className="text-white/60">${(stats?.totalStripeFees || 0).toFixed(2)}</span>
              </div>
            </div>
          </div>
        </div>
        )}
      </div>

      {/* Event capacity bars — real DB events, not a hardcoded city list, so
          a new year (e.g. Cincinnati 2027) shows up automatically and each
          year gets its own row instead of being merged by city name. */}
      <div>
        <h3 className="text-white/80 text-xs font-bold uppercase tracking-wider mb-4">Ticket Sales by City</h3>
        <div className="space-y-3">
          {events
            .filter(ev => ev.status !== "draft" && ev.status !== "cancelled")
            .sort((a, b) => {
              const aCompleted = a.status === "completed" ? 1 : 0;
              const bCompleted = b.status === "completed" ? 1 : 0;
              if (aCompleted !== bCompleted) return aCompleted - bCompleted; // active events first, completed last
              return aCompleted
                ? new Date(b.date_iso).getTime() - new Date(a.date_iso).getTime()  // completed: most recent first
                : new Date(a.date_iso).getTime() - new Date(b.date_iso).getTime(); // upcoming: soonest first
            })
            .map(ev => {
            const eventStats = stats?.byEvent?.[ev.id];
            const sold = eventStats?.tickets ?? 0;
            const capacity = ev.ticket_types.length > 0
              ? ev.ticket_types.reduce((s, t) => s + t.capacity, 0)
              : 500;
            const year = ev.date_iso ? new Date(ev.date_iso).getFullYear() : "";
            return (
            <div key={ev.id} className={`bg-white/[0.03] border border-white/10 rounded-xl p-4 ${ev.status === "completed" ? "opacity-60" : ""}`}>
              <div className="flex items-center justify-between mb-2">
                <span className="font-display text-lg" style={{ color: ev.color }}>
                  {ev.city} <span className="text-white/80 text-base">{year}</span>
                  {ev.status === "completed" && <span className="text-white/80 text-xs font-sans uppercase tracking-wider ml-2 align-middle">Completed</span>}
                </span>
                <div className="text-right">
                  <span className="text-white/80 text-sm">{sold} / {capacity} sold</span>
                  {eventStats?.revenue ? <span className="text-white/80 text-xs ml-2">${eventStats.revenue.toLocaleString()}</span> : null}
                </div>
              </div>
              <div className="h-2 bg-white/10 rounded-full overflow-hidden mb-2">
                <div className="h-full rounded-full transition-all duration-500" style={{ width: `${Math.min((sold / capacity) * 100, 100)}%`, background: ev.color }} />
              </div>
              {/* Ticket type breakdown */}
              {eventStats?.byType && Object.keys(eventStats.byType).length > 0 && (
                <div className="flex flex-wrap gap-1.5 mt-2">
                  {Object.entries(eventStats.byType).map(([type, count]) => (
                    <span key={type} className="text-xs px-2 py-0.5 rounded-full bg-white/5 border border-white/10 text-white/80">
                      {type}: <span className="text-white/80 font-semibold">{count}</span>
                    </span>
                  ))}
                </div>
              )}
              <p className="text-white/80 text-xs mt-1">{Math.round((sold / capacity) * 100)}% capacity · {ev.date}</p>
            </div>
          );})}
        </div>
      </div>

      {/* Recent orders */}
      <div>
        <h3 className="text-white/80 text-xs font-bold uppercase tracking-wider mb-4">Recent Orders</h3>
        <div className="space-y-2">
          {orders.slice(0, 5).map(order => (
            <div key={order.id} className="flex items-center justify-between bg-white/[0.03] border border-white/10 rounded-xl px-4 py-3">
              <div>
                <p className="text-white text-sm font-semibold">{order.customer}</p>
                <p className="text-white/80 text-xs">{order.event} · {order.ticketType}</p>
              </div>
              <div className="flex items-center gap-3">
                <StatusBadge status={order.status} />
                <span className="text-white font-bold text-sm">${order.total}</span>
              </div>
            </div>
          ))}
          {orders.length === 0 && !loading && (
            <p className="text-white/80 text-sm text-center py-4">No orders yet</p>
          )}
        </div>
      </div>
    </div>
  );
}

function OrdersSection({ orders, loading, adminToken, onRefetch }: { orders: Order[]; loading: boolean; adminToken: string; onRefetch: () => void }) {
  const [search, setSearch] = useState("");
  const [filter, setFilter] = useState("all");
  const [refunding, setRefunding] = useState<string | null>(null);
  const [resending, setResending] = useState<string | null>(null);
  const [backfilling, setBackfilling] = useState(false);
  const [backfillStatus, setBackfillStatus] = useState("");

  const filtered = orders.filter(o => {
    const matchSearch = o.customer.toLowerCase().includes(search.toLowerCase()) ||
      o.id.toLowerCase().includes(search.toLowerCase()) ||
      o.email.toLowerCase().includes(search.toLowerCase());
    const matchFilter = filter === "all" || o.status === filter;
    return matchSearch && matchFilter;
  });

  const handleRefund = async (order: Order) => {
    if (!order.paymentIntentId) return alert("No payment intent found for this order.");
    if (!confirm(`Refund $${order.total} to ${order.customer}?`)) return;
    setRefunding(order.id);
    try {
      const res = await fetch("/api/admin/refund", {
        method: "POST",
        headers: { "Content-Type": "application/json", "x-admin-token": adminToken },
        body: JSON.stringify({ paymentIntentId: order.paymentIntentId }),
      });
      const data = await res.json();
      if (data.success) {
        alert("Refund issued successfully.");
        onRefetch();
      } else {
        alert(`Refund failed: ${data.error}`);
      }
    } catch {
      alert("Network error. Please try again.");
    } finally {
      setRefunding(null);
    }
  };

  const handleResendTicket = async (order: Order) => {
    if (!confirm(`Resend ticket email to ${order.email}?`)) return;
    setResending(order.id);
    try {
      const res = await fetch("/api/admin/resend-email", {
        method: "POST",
        headers: { "Content-Type": "application/json", "x-admin-token": adminToken },
        body: JSON.stringify({ order_number: order.orderNumber }),
      });
      const data = await res.json();
      if (data.success) {
        alert(`✅ Ticket email sent to ${order.email}`);
      } else {
        alert(`Failed: ${data.error}`);
      }
    } catch {
      alert("Network error. Please try again.");
    } finally {
      setResending(null);
    }
  };

  const handleBackfillMarketingSync = async () => {
    if (!confirm("Push every paid ticket buyer (all cities, all-time) into the correct Brevo and TextMagic lists? This is safe to run more than once.")) return;
    setBackfilling(true);
    setBackfillStatus("");
    // One city per request so each stays well inside the 5-minute server limit.
    const parts: string[] = [];
    let rejected = 0;
    for (const city of ["Cincinnati", "Cleveland", "Columbus", "Phoenix"]) {
      let offset: number | null = 0;
      let added = 0, total = 0, cityRejected = 0, texts = 0, textTotal = 0, textRejected = 0;
      const skippedWhy = new Map<string, number>();
      let failedMsg = "";
      while (offset !== null) {
        setBackfillStatus(`Syncing ${city}${total ? ` (${offset}/${total})` : ""}…${parts.length ? ` — done: ${parts.join(", ")}` : ""}`);
        try {
          const res: Response = await fetch(`/api/admin/backfill-marketing-sync?city=${encodeURIComponent(city)}&offset=${offset}`, {
            method: "POST",
            headers: { "x-admin-token": adminToken },
          });
          const data: { error?: string; uniqueBuyers?: number; byCity?: Record<string, { added: number }>; failedCount?: number; skipped?: Record<string, number>; nextOffset?: number | null; textMagic?: { added: number; withPhone: number; failedCount: number } } = await res.json().catch(() => ({}));
          if (!res.ok) { failedMsg = `error ${data.error || res.status}`; break; }
          total = data.uniqueBuyers || 0;
          for (const v of Object.values(data.byCity || {}) as { added: number }[]) added += v.added;
          cityRejected += data.failedCount || 0;
          texts += data.textMagic?.added || 0; textTotal += data.textMagic?.withPhone || 0; textRejected += data.textMagic?.failedCount || 0;
          for (const [why, n] of Object.entries(data.skipped || {})) skippedWhy.set(why, (skippedWhy.get(why) ?? 0) + Number(n));
          offset = data.nextOffset ?? null;
        } catch (e) {
          failedMsg = `error ${e instanceof Error ? e.message : "failed"}`;
          break;
        }
      }
      if (failedMsg) { parts.push(`${city}: ${failedMsg}`); continue; }
      if (!total) continue;
      const skipped = [...skippedWhy].map(([why, n]) => `${n} skipped: ${why}`).join("; ");
      parts.push(`${city} email ${added}/${total}, text ${texts}/${textTotal}${textRejected ? ` (${textRejected} text failed)` : ""}${skipped ? ` (${skipped})` : ""}`);
      rejected += cityRejected;
    }
    setBackfillStatus(`Lists — ${parts.join(", ")}${rejected ? ` — ${rejected} rejected by Brevo` : ""}`);
    setBackfilling(false);
  };

  return (
    <div>
      <div className="flex items-center justify-between mb-6 flex-wrap gap-3">
        <h2 className="font-display text-white text-3xl">ORDERS</h2>
        <div className="flex items-center gap-3">
          {backfillStatus && (
            <p className={`text-xs ${backfillStatus.startsWith("Error") ? "text-red-400" : "text-green-400"}`}>{backfillStatus}</p>
          )}
          <button onClick={handleBackfillMarketingSync} disabled={backfilling}
            className="flex items-center gap-2 bg-white/5 border border-white/15 disabled:opacity-60 text-white/60 hover:text-white text-sm px-4 py-2 rounded-xl transition-all cursor-pointer">
            {backfilling ? "Syncing…" : "Backfill Marketing Lists"}
          </button>
          <button className="flex items-center gap-2 bg-white/5 border border-white/15 text-white/60 hover:text-white text-sm px-4 py-2 rounded-xl transition-all cursor-pointer">
            <Download size={14} /> Export CSV
          </button>
        </div>
      </div>

      <div className="flex gap-3 mb-5 flex-wrap">
        <div className="relative flex-1 min-w-[200px]">
          <Search size={14} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-white/80" />
          <input value={search} onChange={e => setSearch(e.target.value)}
            placeholder="Search by name, email, order ID..."
            className="w-full bg-white/5 border border-white/15 rounded-xl pl-9 pr-4 py-2.5 text-white placeholder-white/30 text-sm outline-none focus:border-yellow-500/40" />
        </div>
        {["all", "confirmed", "refunded", "pending"].map(f => (
          <button key={f} onClick={() => setFilter(f)}
            className={`px-4 py-2 rounded-xl text-sm font-semibold transition-all cursor-pointer capitalize ${filter === f ? "bg-yellow-500 text-black" : "bg-white/5 border border-white/15 text-white/80 hover:text-white"}`}>
            {f}
          </button>
        ))}
      </div>

      {loading ? (
        <div className="space-y-3">{[...Array(5)].map((_, i) => <div key={i} className="h-20 bg-white/5 rounded-2xl animate-pulse" />)}</div>
      ) : (
      <div className="space-y-3">
        {filtered.map(order => (
          <div key={order.id} className="bg-white/[0.03] border border-white/10 rounded-2xl p-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="flex-1">
                <div className="flex items-center gap-2 mb-1 flex-wrap">
                  <StatusBadge status={order.status} />
                  <span className="text-white/80 text-xs font-mono">{order.orderNumber}</span>
                  <span className="text-white/80 text-xs">{order.date}</span>
                </div>
                <p className="text-white font-semibold">{order.customer}</p>
                <p className="text-white/80 text-xs">{order.email} · {order.event} · {order.quantity}× {order.ticketType}</p>
              </div>
              <div className="flex items-center gap-2 flex-shrink-0">
                <span className="font-display text-yellow-400 text-xl">${order.total}</span>
                {order.receiptUrl && (
                  <a href={order.receiptUrl} target="_blank" rel="noopener noreferrer"
                    className="p-2 bg-white/5 hover:bg-white/10 border border-white/10 rounded-lg text-white/80 hover:text-white transition-all cursor-pointer" title="View in Stripe">
                    <Eye size={13} />
                  </a>
                )}
                <button
                  onClick={() => handleResendTicket(order)}
                  disabled={resending === order.id}
                  className="p-2 bg-white/5 hover:bg-white/10 border border-white/10 rounded-lg text-white/80 hover:text-white transition-all cursor-pointer disabled:opacity-50"
                  title="Resend ticket email">
                  <Send size={13} className={resending === order.id ? "animate-pulse" : ""} />
                </button>
                {order.status === "paid" || order.status === "confirmed" ? (
                  <button
                    onClick={() => handleRefund(order)}
                    disabled={refunding === order.id}
                    className="p-2 bg-red-500/10 hover:bg-red-500/20 border border-red-500/20 rounded-lg text-red-400 hover:text-red-300 transition-all cursor-pointer disabled:opacity-50" title="Issue refund">
                    <RefreshCw size={13} className={refunding === order.id ? "animate-spin" : ""} />
                  </button>
                ) : null}
              </div>
            </div>
          </div>
        ))}
        {filtered.length === 0 && (
          <p className="text-center text-white/80 py-10">No orders found</p>
        )}
      </div>
      )}
    </div>
  );
}

interface TicketType {
  id: string;
  name: string;
  price: number;
  platform_fee: number;
  capacity: number;
  sold_count: number;
  sort_order: number;
  is_active: boolean;
  is_ga: boolean;
}

interface EventRow {
  id: string;
  slug: string;
  city: string;
  state: string;
  title: string;
  date: string;
  date_iso: string;
  time: string;
  venue: string;
  venue_detail: string;
  venue_address: string;
  description: string;
  color: string;
  tag: string;
  emoji: string;
  free_parking: boolean;
  capacity: number;
  status: string;
  ticket_types: TicketType[];
}

const TICKET_TYPE_ORDER = ["Early Bird", "Regular Rate", "Late Registration", "VIP Experience", "GA"];

function EventEditor({ event, adminToken, onSaved }: { event: EventRow; adminToken: string; onSaved: () => void }) {
  const [ev, setEv] = useState(event);
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);
  const [newTypeName, setNewTypeName] = useState("");
  const [newTypePrice, setNewTypePrice] = useState("");
  const [newTypeCapacity, setNewTypeCapacity] = useState("");
  const [addingType, setAddingType] = useState(false);
  const [imageUploading, setImageUploading] = useState(false);
  const [imagePreview, setImagePreview] = useState<string | null>((event as any).og_image || null);
  const imageInputRef = useRef<HTMLInputElement>(null);

  const handleImageUpload = async (file: File) => {
    if (!file) return;
    setImageUploading(true);
    try {
      // Resize + compress client-side via Canvas before uploading
      const resizedBlob = await new Promise<Blob>((resolve, reject) => {
        const img = new window.Image();
        const url = URL.createObjectURL(file);
        img.onload = () => {
          URL.revokeObjectURL(url);
          // Target: max 1600px wide, maintain aspect ratio
          const MAX_W = 1600;
          const scale = img.width > MAX_W ? MAX_W / img.width : 1;
          const w = Math.round(img.width * scale);
          const h = Math.round(img.height * scale);
          const canvas = document.createElement("canvas");
          canvas.width = w;
          canvas.height = h;
          const ctx = canvas.getContext("2d")!;
          ctx.drawImage(img, 0, 0, w, h);
          canvas.toBlob(
            (blob) => blob ? resolve(blob) : reject(new Error("Canvas toBlob failed")),
            "image/webp",
            0.88 // quality
          );
        };
        img.onerror = reject;
        img.src = url;
      });

      // Show local preview immediately
      setImagePreview(URL.createObjectURL(resizedBlob));

      // Upload as multipart form data
      const form = new FormData();
      form.append("eventId", ev.id);
      form.append("file", resizedBlob, `${ev.id}.webp`);

      const res = await fetch("/api/admin/events/upload-image", {
        method: "POST",
        headers: { "x-admin-token": adminToken },
        body: form,
      });
      const data = await res.json();
      if (data.url) {
        setImagePreview(data.url);
        setEv(p => ({ ...p, og_image: data.url } as any));
      } else {
        alert(data.error || "Upload failed");
      }
    } catch (err: any) {
      alert("Upload error: " + err.message);
    } finally {
      setImageUploading(false);
    }
  };

  const field = (k: keyof EventRow) => (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>) =>
    setEv(prev => ({ ...prev, [k]: e.target.value }));

  const saveEvent = async () => {
    setSaving(true);
    const { ticket_types: _, ...payload } = ev;
    const res = await fetch(`/api/admin/events/${ev.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json", "x-admin-token": adminToken },
      body: JSON.stringify(payload),
    });
    setSaving(false);
    if (res.ok) {
      setSaved(true);
      setTimeout(() => setSaved(false), 2000);
      onSaved();
    } else {
      const err = await res.json().catch(() => ({}));
      alert(`Save failed: ${err.error || res.statusText}`);
    }
  };

  const updateTicketType = async (ttId: string, updates: Partial<TicketType>) => {
    setEv(prev => ({ ...prev, ticket_types: prev.ticket_types.map(t => t.id === ttId ? { ...t, ...updates } : t) }));
    const res = await fetch(`/api/admin/ticket-types/${ttId}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json", "x-admin-token": adminToken },
      body: JSON.stringify(updates),
    });
    if (!res.ok) {
      const err = await res.json().catch(() => ({}));
      alert(`Failed to save ticket type: ${err.error || res.status}`);
      // Revert optimistic update
      setEv(prev => ({ ...prev, ticket_types: prev.ticket_types.map(t => t.id === ttId ? { ...t, ...Object.fromEntries(Object.keys(updates).map(k => [k, (t as any)[k]])) } : t) }));
    }
  };

  const deleteTicketType = async (ttId: string) => {
    if (!confirm("Delete this ticket type?")) return;
    setEv(prev => ({ ...prev, ticket_types: prev.ticket_types.filter(t => t.id !== ttId) }));
    await fetch(`/api/admin/ticket-types/${ttId}`, { method: "DELETE", headers: { "x-admin-token": adminToken } });
  };

  const addTicketType = async () => {
    if (!newTypeName || !newTypePrice) return;
    setAddingType(true);
    const res = await fetch("/api/admin/ticket-types", {
      method: "POST",
      headers: { "Content-Type": "application/json", "x-admin-token": adminToken },
      body: JSON.stringify({
        event_id: ev.id, name: newTypeName,
        price: parseFloat(newTypePrice),
        capacity: parseInt(newTypeCapacity) || 300,
        sort_order: ev.ticket_types.length + 1,
      }),
    });
    const data = await res.json();
    if (data.ticketType) {
      setEv(prev => ({ ...prev, ticket_types: [...prev.ticket_types, data.ticketType] }));
      setNewTypeName(""); setNewTypePrice(""); setNewTypeCapacity("");
    }
    setAddingType(false);
  };

  const sortedTypes = [...ev.ticket_types].sort((a, b) => {
    const ai = TICKET_TYPE_ORDER.indexOf(a.name);
    const bi = TICKET_TYPE_ORDER.indexOf(b.name);
    return (ai === -1 ? 99 : ai) - (bi === -1 ? 99 : bi);
  });

  return (
    <div className="space-y-6">
      {/* Event Details */}
      <div className="bg-white/[0.03] border border-white/10 rounded-2xl p-5">
        <h3 className="text-white font-bold mb-4 flex items-center gap-2">
          <span style={{ color: ev.color }}>{ev.emoji}</span> Event Details
        </h3>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          {[
            { label: "City", key: "city" as const },
            { label: "State", key: "state" as const },
            { label: "Time", key: "time" as const },
            { label: "Venue", key: "venue" as const },
            { label: "Venue Detail", key: "venue_detail" as const },
            { label: "Address", key: "venue_address" as const },
            { label: "Tag", key: "tag" as const },
          ].map(f => (
            <div key={f.key}>
              <label className="text-white/80 text-xs uppercase tracking-wider block mb-1">{f.label}</label>
              <input value={String(ev[f.key] || "")} onChange={field(f.key)}
                className="w-full bg-white/5 border border-white/15 focus:border-yellow-500/50 rounded-xl px-3 py-2.5 text-white text-sm outline-none" />
            </div>
          ))}
          {/* Date picker — updates date_iso and auto-formats the display date string */}
          <div>
            <label className="text-white/80 text-xs uppercase tracking-wider block mb-1">Event Date</label>
            <input
              type="date"
              value={ev.date_iso ? ev.date_iso.slice(0, 10) : ""}
              onChange={e => {
                const iso = e.target.value; // "YYYY-MM-DD"
                if (!iso) return;
                const d = new Date(iso + "T12:00:00");
                const display = d.toLocaleDateString("en-US", { month: "long", day: "numeric", year: "numeric" });
                setEv(p => ({ ...p, date_iso: new Date(iso + "T12:00:00").toISOString(), date: display }));
              }}
              className="w-full bg-white/5 border border-white/15 focus:border-yellow-500/50 rounded-xl px-3 py-2.5 text-white text-sm outline-none cursor-pointer [color-scheme:dark]"
            />
            {ev.date && <p className="text-white/80 text-xs mt-1">{ev.date}</p>}
          </div>
          <div className="sm:col-span-2">
            <label className="text-white/80 text-xs uppercase tracking-wider block mb-1">Description</label>
            <textarea value={ev.description || ""} onChange={field("description")} rows={3}
              className="w-full bg-white/5 border border-white/15 focus:border-yellow-500/50 rounded-xl px-3 py-2.5 text-white text-sm outline-none resize-none" />
          </div>
          <div>
            <label className="text-white/80 text-xs uppercase tracking-wider block mb-1">Status</label>
            <select value={ev.status} onChange={field("status")}
              className="w-full bg-white/5 border border-white/15 rounded-xl px-3 py-2.5 text-white text-sm outline-none cursor-pointer appearance-none">
              {["on_sale","coming_soon","sold_out","completed","draft","cancelled"].map(s => <option key={s} value={s} className="bg-[#0d0500]">{s.replace(/_/g," ")}</option>)}
            </select>
          </div>
          <div>
            <label className="text-white/80 text-xs uppercase tracking-wider block mb-1">Total Capacity</label>
            <input type="number" value={ev.capacity} onChange={e => setEv(p => ({ ...p, capacity: parseInt(e.target.value) || 0 }))}
              className="w-full bg-white/5 border border-white/15 focus:border-yellow-500/50 rounded-xl px-3 py-2.5 text-white text-sm outline-none" />
          </div>
          <div className="flex items-center gap-3 pt-2">
            <label className="text-white text-sm font-medium">Free Parking</label>
            <button onClick={() => setEv(p => ({ ...p, free_parking: !p.free_parking }))}
              className={`w-10 h-5 rounded-full transition-all cursor-pointer relative ${ev.free_parking ? "bg-green-500" : "bg-white/20"}`}>
              <span className={`absolute top-0.5 w-4 h-4 rounded-full bg-white transition-all ${ev.free_parking ? "left-5.5 translate-x-0" : "left-0.5"}`} />
            </button>
          </div>
        </div>
        <button onClick={saveEvent} disabled={saving}
          className="mt-4 flex items-center gap-2 bg-yellow-500 hover:bg-yellow-400 disabled:opacity-60 text-black font-bold text-sm px-6 py-2.5 rounded-xl transition-all cursor-pointer">
          {saving ? "Saving..." : saved ? "✓ Saved!" : "Save Event Details"}
        </button>
      </div>

      {/* OG / Header Image */}
      <div className="bg-white/[0.03] border border-white/10 rounded-2xl p-5">
        <h3 className="text-white font-bold mb-1 flex items-center gap-2">
          <span className="text-yellow-400">🖼</span> City Header Image
        </h3>
        <p className="text-white/80 text-xs mb-4">Used as the hero background on the city event page. Recommended: 1600×900px or wider, JPG/PNG/WebP.</p>

        {/* Preview */}
        {imagePreview && (
          <div className="relative mb-4 rounded-xl overflow-hidden border border-white/10" style={{ aspectRatio: "16/6" }}>
            <img src={imagePreview} alt="OG header" className="w-full h-full object-cover" />
            <div className="absolute inset-0 bg-gradient-to-t from-black/60 to-transparent" />
            <span className="absolute bottom-2 right-3 text-white/80 text-xs">Current image</span>
          </div>
        )}

        {/* Upload area */}
        <input
          ref={imageInputRef}
          type="file"
          accept="image/jpeg,image/png,image/webp"
          className="hidden"
          onChange={e => { const f = e.target.files?.[0]; if (f) handleImageUpload(f); }}
        />
        <button
          onClick={() => imageInputRef.current?.click()}
          disabled={imageUploading}
          className="flex items-center gap-2 bg-white/5 hover:bg-white/10 border border-white/15 hover:border-yellow-500/40 disabled:opacity-50 text-white/70 hover:text-white px-4 py-2.5 rounded-xl text-sm transition-all cursor-pointer"
        >
          {imageUploading ? (
            <><RefreshCw size={14} className="animate-spin" /> Uploading...</>
          ) : (
            <><Download size={14} className="rotate-180" /> {imagePreview ? "Replace Image" : "Upload Image"}</>
          )}
        </button>
      </div>

      {/* Ticket Types */}
      <div className="bg-white/[0.03] border border-white/10 rounded-2xl p-5">
        <h3 className="text-white font-bold mb-4">Ticket Types</h3>
        <div className="space-y-3 mb-5">
          {sortedTypes.map(tt => (
            <div key={tt.id} className={`border rounded-xl p-4 transition-all ${tt.is_active ? "border-white/15 bg-white/[0.02]" : "border-white/5 opacity-50"}`}>
              <div className="grid grid-cols-2 sm:grid-cols-5 gap-3 items-end">
                <div className="sm:col-span-2">
                  <label className="text-white/80 text-xs uppercase tracking-wider block mb-1">Name</label>
                  <input value={tt.name}
                    onChange={e => updateTicketType(tt.id, { name: e.target.value })}
                    className="w-full bg-white/5 border border-white/15 rounded-xl px-3 py-2 text-white text-sm outline-none" />
                </div>
                <div>
                  <label className="text-white/80 text-xs uppercase tracking-wider block mb-1">Price ($)</label>
                  <input type="number" step="0.01" value={tt.price}
                    onChange={e => updateTicketType(tt.id, { price: parseFloat(e.target.value) })}
                    className="w-full bg-white/5 border border-white/15 rounded-xl px-3 py-2 text-white text-sm outline-none" />
                </div>
                <div>
                  <label className="text-white/80 text-xs uppercase tracking-wider block mb-1 flex items-center gap-1">
                    Platform Fee ($)
                    <span className="text-white/80 normal-case font-normal text-[10px]">per ticket</span>
                  </label>
                  <input type="number" step="0.01" min="0" value={tt.platform_fee ?? 3}
                    onChange={e => updateTicketType(tt.id, { platform_fee: parseFloat(e.target.value) })}
                    className="w-full bg-yellow-500/10 border border-yellow-500/20 focus:border-yellow-500/50 rounded-xl px-3 py-2 text-yellow-400 text-sm outline-none" />
                </div>
                <div>
                  <label className="text-white/80 text-xs uppercase tracking-wider block mb-1">Capacity</label>
                  <input type="number" value={tt.capacity}
                    onChange={e => updateTicketType(tt.id, { capacity: parseInt(e.target.value) })}
                    className="w-full bg-white/5 border border-white/15 rounded-xl px-3 py-2 text-white text-sm outline-none" />
                </div>
                <div className="flex items-center gap-2">
                  <div className="text-center">
                    <p className="text-white/80 text-xs mb-1">Sold</p>
                    <p className="text-white font-bold">{tt.sold_count}</p>
                  </div>
                  <div className="flex flex-col gap-1 ml-auto">
                    <button onClick={() => updateTicketType(tt.id, { is_active: !tt.is_active })}
                      className={`text-xs font-bold px-2.5 py-1 rounded-full border cursor-pointer transition-all ${tt.is_active ? "bg-green-500/15 border-green-500/30 text-green-400" : "bg-white/10 border-white/20 text-white/80"}`}>
                      {tt.is_active ? "Active" : "Off"}
                    </button>
                    <button onClick={() => deleteTicketType(tt.id)}
                      className="p-1 bg-red-500/10 hover:bg-red-500/20 border border-red-500/20 rounded-lg text-red-400 cursor-pointer transition-all">
                      <Trash2 size={11} />
                    </button>
                  </div>
                </div>
              </div>
              <div className="mt-2">
                <div className="h-1.5 bg-white/10 rounded-full overflow-hidden">
                  <div className="h-full rounded-full transition-all" style={{ width: `${Math.min((tt.sold_count / tt.capacity) * 100, 100)}%`, background: tt.sold_count >= tt.capacity ? "#ef4444" : ev.color }} />
                </div>
                <div className="flex items-center justify-between mt-0.5">
                  <p className="text-white/80 text-xs">{tt.sold_count} / {tt.capacity} sold</p>
                  {tt.sold_count >= tt.capacity && <span className="text-red-400 text-xs font-bold">SOLD OUT</span>}
                  {tt.sold_count >= tt.capacity * 0.9 && tt.sold_count < tt.capacity && <span className="text-orange-400 text-xs font-semibold">Almost Full</span>}
                </div>
              </div>
            </div>
          ))}
        </div>

        {/* Add ticket type */}
        <div className="border border-dashed border-white/15 rounded-xl p-4">
          <p className="text-white/80 text-xs uppercase tracking-wider mb-3">Add Ticket Type</p>
          <div className="grid grid-cols-3 gap-2 mb-3">
            <input value={newTypeName} onChange={e => setNewTypeName(e.target.value)} placeholder="Name (e.g. Early Bird)"
              className="bg-white/5 border border-white/15 rounded-xl px-3 py-2 text-white text-sm outline-none placeholder-white/20" />
            <input type="number" value={newTypePrice} onChange={e => setNewTypePrice(e.target.value)} placeholder="Price ($)"
              className="bg-white/5 border border-white/15 rounded-xl px-3 py-2 text-white text-sm outline-none placeholder-white/20" />
            <input type="number" value={newTypeCapacity} onChange={e => setNewTypeCapacity(e.target.value)} placeholder="Capacity"
              className="bg-white/5 border border-white/15 rounded-xl px-3 py-2 text-white text-sm outline-none placeholder-white/20" />
          </div>
          <button onClick={addTicketType} disabled={addingType || !newTypeName || !newTypePrice}
            className="flex items-center gap-2 bg-white/10 hover:bg-white/15 disabled:opacity-40 border border-white/20 text-white text-sm font-semibold px-4 py-2 rounded-xl transition-all cursor-pointer">
            <Plus size={13} /> {addingType ? "Adding..." : "Add Ticket Type"}
          </button>
        </div>
      </div>
    </div>
  );
}

function EventsSection({ adminToken, stats, editingId, setEditingId }: { adminToken: string; stats: StatsData | null; editingId: string | null; setEditingId: (id: string | null) => void }) {
  const [events, setEvents] = useState<EventRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [resendingQr, setResendingQr] = useState<string | null>(null);
  const [resendResult, setResendResult] = useState<{ slug: string; sent: number; failed: number } | null>(null);

  const resendOldQr = async (slug: string) => {
    if (!confirm(`Resend updated QR emails to all old-format ticket holders for ${slug}? This cannot be undone.`)) return;
    setResendingQr(slug);
    setResendResult(null);
    const res = await fetch("/api/admin/resend-old-qr", {
      method: "POST",
      headers: { "x-admin-token": adminToken, "Content-Type": "application/json" },
      body: JSON.stringify({ event_slug: slug }),
    });
    const data = await res.json();
    setResendResult({ slug, sent: data.sent ?? 0, failed: data.failed ?? 0 });
    setResendingQr(null);
  };

  const [creatingEvent, setCreatingEvent] = useState(false);

  const fetchEvents = async () => {
    const res = await fetch("/api/admin/events", { headers: { "x-admin-token": adminToken } });
    const data = await res.json();
    // Sort: upcoming/active first by date, then past events after
    const sorted = (data.events || []).sort((a: EventRow, b: EventRow) => {
      const da = a.date_iso ? new Date(a.date_iso).getTime() : 0;
      const db2 = b.date_iso ? new Date(b.date_iso).getTime() : 0;
      return db2 - da; // most recent date first
    });
    setEvents(sorted);
    setLoading(false);
  };

  const createEvent = async (copyFromId?: string) => {
    setCreatingEvent(true);
    const body = copyFromId ? { copy_from_id: copyFromId } : {};
    const res = await fetch("/api/admin/events", {
      method: "POST",
      headers: { "Content-Type": "application/json", "x-admin-token": adminToken },
      body: JSON.stringify(body),
    });
    const data = await res.json();
    if (data.event) {
      await fetchEvents();
      setEditingId(data.event.id);
    } else {
      alert(data.error || "Failed to create event");
    }
    setCreatingEvent(false);
  };

  useEffect(() => { fetchEvents(); }, []); // eslint-disable-line react-hooks/exhaustive-deps

  if (loading) return <div className="space-y-4">{[...Array(4)].map((_, i) => <div key={i} className="h-32 bg-white/5 rounded-2xl animate-pulse" />)}</div>;

  const editing = editingId ? events.find(e => e.id === editingId) : null;

  // Group events by year for display
  const eventsByYear: Record<string, EventRow[]> = {};
  for (const ev of events) {
    const year = ev.date_iso ? new Date(ev.date_iso).getFullYear().toString() : ev.date ? ev.date.slice(-4) : "TBD";
    if (!eventsByYear[year]) eventsByYear[year] = [];
    eventsByYear[year].push(ev);
  }
  const years = Object.keys(eventsByYear).sort((a, b) => Number(b) - Number(a));

  return (
    <div>
      <div className="flex items-center justify-between mb-6">
        <h2 className="font-display text-white text-3xl">EVENTS</h2>
        <div className="flex items-center gap-2">
          {editing ? (
            <button onClick={() => setEditingId(null)}
              className="flex items-center gap-2 text-white/80 hover:text-white text-sm border border-white/15 px-4 py-2 rounded-xl transition-all cursor-pointer">
              ← Back to Events
            </button>
          ) : (
            <button onClick={() => createEvent()} disabled={creatingEvent}
              className="flex items-center gap-1.5 bg-yellow-500/15 hover:bg-yellow-500/25 border border-yellow-500/30 text-yellow-400 text-sm font-semibold px-4 py-2 rounded-xl transition-all cursor-pointer disabled:opacity-50">
              <Plus size={14} /> New Event
            </button>
          )}
        </div>
      </div>

      {editing ? (
        <EventEditor event={editing} adminToken={adminToken} onSaved={fetchEvents} />
      ) : (
        <div className="space-y-8">
          {years.map(year => (
            <div key={year}>
              <p className="text-white/80 text-xs font-bold uppercase tracking-wider mb-3">{year} Events</p>
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
                {eventsByYear[year].map(ev => {
                  const totalCapacity = ev.ticket_types.reduce((s, t) => s + t.capacity, 0) || ev.capacity;
                  const sold = ev.ticket_types.reduce((s, t) => s + t.sold_count, 0);
                  const pct = totalCapacity > 0 ? Math.min((sold / totalCapacity) * 100, 100) : 0;
                  const evYear = ev.date_iso ? new Date(ev.date_iso).getFullYear() : ev.date ? ev.date.slice(-4) : "";
                  return (
                    <div key={ev.id} className="bg-white/[0.03] border border-white/10 rounded-2xl p-6 hover:border-white/20 transition-all">
                      <div className="flex items-start justify-between mb-3">
                        <div>
                          <StatusBadge status={ev.status} />
                          <h3 className="font-display text-2xl mt-1" style={{ color: ev.color }}>
                            {ev.city.toUpperCase()}
                            {evYear && <span className="text-white/80 ml-2 text-lg">{evYear}</span>}
                          </h3>
                          <p className="text-white/80 text-sm">{ev.date} · {ev.time}</p>
                          <p className="text-white/80 text-xs">{ev.venue}</p>
                        </div>
                        <div className="text-right">
                          <p className="font-display text-white text-3xl">{sold}</p>
                          <p className="text-white/80 text-xs">of {totalCapacity} sold</p>
                          {pct >= 100 && <p className="text-red-400 text-xs font-bold mt-0.5">SOLD OUT</p>}
                          {pct >= 90 && pct < 100 && <p className="text-orange-400 text-xs font-semibold mt-0.5">Almost Full</p>}
                        </div>
                      </div>
                      <div className="h-2 bg-white/10 rounded-full overflow-hidden mb-3">
                        <div className="h-full rounded-full transition-all" style={{ width: `${pct}%`, background: pct >= 90 ? "#ef4444" : ev.color }} />
                      </div>
                      <div className="flex flex-wrap gap-1.5 mb-4">
                        {[...ev.ticket_types].sort((a, b) => a.sort_order - b.sort_order).map(tt => {
                          const isFull = tt.sold_count >= tt.capacity;
                          return (
                            <span key={tt.id} className={`text-xs px-2 py-0.5 rounded-full border ${isFull ? "bg-red-500/15 border-red-500/30 text-red-400" : "bg-white/5 border-white/10 text-white/80"}`}>
                              {tt.name}: <span className={`font-semibold ${isFull ? "text-red-300" : "text-white/80"}`}>{tt.sold_count}</span>
                              <span className="text-white/80">/{tt.capacity}</span>
                              {isFull && <span className="ml-1 font-bold">SOLD OUT</span>}
                            </span>
                          );
                        })}
                      </div>
                      <div className="flex gap-2">
                        <button onClick={() => setEditingId(ev.id)}
                          className="flex-1 flex items-center justify-center gap-1.5 bg-yellow-500/10 hover:bg-yellow-500/20 border border-yellow-500/30 text-yellow-400 text-xs font-semibold py-2 rounded-xl transition-all cursor-pointer">
                          <Edit2 size={12} /> Edit
                        </button>
                        <button onClick={() => createEvent(ev.id)} disabled={creatingEvent}
                          className="flex-1 flex items-center justify-center gap-1.5 bg-white/5 hover:bg-white/10 border border-white/10 text-white/60 hover:text-white text-xs font-semibold py-2 rounded-xl transition-all cursor-pointer disabled:opacity-50">
                          <Copy size={12} /> Copy
                        </button>
                        <Link href={`/events/${ev.slug}`} target="_blank"
                          className="flex-1 flex items-center justify-center gap-1.5 bg-white/5 hover:bg-white/10 border border-white/10 text-white/60 hover:text-white text-xs font-semibold py-2 rounded-xl transition-all cursor-pointer">
                          <Eye size={12} /> View
                        </Link>
                      </div>
                      {ev.slug === "cleveland" && (
                        <div className="mt-3">
                          <button
                            onClick={() => resendOldQr("cleveland")}
                            disabled={resendingQr === "cleveland"}
                            className="w-full flex items-center justify-center gap-1.5 bg-blue-500/10 hover:bg-blue-500/20 border border-blue-500/30 text-blue-400 text-xs font-semibold py-2 rounded-xl transition-all cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed">
                            <Mail size={12} />
                            {resendingQr === "cleveland" ? "Sending..." : "Resend QR Emails (Old Replit Tickets)"}
                          </button>
                          {resendResult?.slug === "cleveland" && (
                            <p className="text-center text-xs mt-1.5 text-green-400">
                              ✓ Sent {resendResult.sent} emails{resendResult.failed > 0 ? ` · ${resendResult.failed} failed` : ""}
                            </p>
                          )}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

const EVENTS_LIST = [
  { slug: "cincinnati", city: "Cincinnati" },
  { slug: "cleveland",  city: "Cleveland" },
  { slug: "columbus",   city: "Columbus" },
  { slug: "phoenix",    city: "Phoenix" },
];

const TICKET_TYPES = ["Early Bird", "Regular Rate", "Late Registration", "VIP Experience", "GA"];

interface UserRecord {
  id: string | null;
  email: string;
  hasAccount: boolean;
  first_name: string;
  last_name: string;
  phone: string | null;
  loyalty_points: number;
  created_at: string;
  name: string;
  hasTickets: boolean;
  totalSpent: number;
  ticketCount: number;
  orders: Array<{ order_number: string; ticket_type: string; quantity: number; total: number; event_city: string; created_at: string; status: string }>;
}

// ─── Loyalty Modal ────────────────────────────────────────────────────────────
function LoyaltyModal({ userId, userName, adminToken, onClose }: { userId: string; userName: string; adminToken: string; onClose: () => void }) {
  const [data, setData] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState<"transactions" | "referrals" | "redemptions">("transactions");

  useEffect(() => {
    fetch(`/api/admin/users/${userId}/loyalty`, { headers: { "x-admin-token": adminToken } })
      .then(r => r.json())
      .then(d => { setData(d); setLoading(false); });
  }, [userId, adminToken]);

  const ACTION_LABELS: Record<string, string> = {
    ticket_purchase: "Ticket Purchase",
    photo_upload: "Photo Upload",
    video_upload: "Video Upload",
    social_share: "Social Share",
    referral: "Referral",
    redemption: "Redemption",
  };

  return (
    <div className="fixed inset-0 bg-black/80 z-50 flex items-center justify-center p-4" onClick={onClose}>
      <motion.div initial={{ opacity: 0, scale: 0.95 }} animate={{ opacity: 1, scale: 1 }}
        className="bg-[#0d0500] border border-white/15 rounded-2xl w-full max-w-2xl max-h-[85vh] flex flex-col"
        onClick={e => e.stopPropagation()}>

        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-white/10 flex-shrink-0">
          <div>
            <p className="text-white font-bold text-lg">{userName}</p>
            <p className="text-white/80 text-sm">Loyalty & Rewards</p>
          </div>
          <div className="flex items-center gap-4">
            {data?.account && (
              <div className="text-right">
                <p className="font-display text-yellow-400 text-2xl leading-none">{(data.account.loyalty_points || 0).toLocaleString()}</p>
                <p className="text-white/80 text-xs">points</p>
              </div>
            )}
            <button onClick={onClose} className="p-2 text-white/80 hover:text-white transition-colors cursor-pointer"><X size={18} /></button>
          </div>
        </div>

        {/* Tabs */}
        <div className="flex gap-1 px-6 pt-4 flex-shrink-0">
          {([
            ["transactions", "Point History", <Star size={13} key="s" />],
            ["referrals", "Referrals", <UserCheck size={13} key="u" />],
            ["redemptions", "Redemptions", <Gift size={13} key="g" />],
          ] as const).map(([id, label, icon]) => (
            <button key={id} onClick={() => setActiveTab(id)}
              className={`flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-semibold transition-all cursor-pointer ${activeTab === id ? "bg-yellow-500 text-black" : "text-white/80 hover:text-white"}`}>
              {icon}{label}
              {id === "referrals" && data?.referrals?.length > 0 && (
                <span className="bg-black/20 rounded-full px-1.5 py-0.5 text-xs">{data.referrals.length}</span>
              )}
              {id === "redemptions" && data?.redemptions?.length > 0 && (
                <span className="bg-black/20 rounded-full px-1.5 py-0.5 text-xs">{data.redemptions.length}</span>
              )}
            </button>
          ))}
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto px-6 py-4">
          {loading ? (
            <p className="text-white/80 text-sm text-center py-8">Loading...</p>
          ) : (
            <>
              {/* Point History */}
              {activeTab === "transactions" && (
                <div className="space-y-2">
                  {data.transactions.length === 0 ? (
                    <p className="text-white/80 text-sm text-center py-8">No transactions yet</p>
                  ) : data.transactions.map((t: any) => (
                    <div key={t.id} className="flex items-center justify-between bg-white/[0.03] border border-white/8 rounded-xl px-4 py-3">
                      <div>
                        <p className="text-white/80 text-sm font-medium">{ACTION_LABELS[t.action_code] || t.action_code}</p>
                        <p className="text-white/80 text-xs mt-0.5">{t.description}</p>
                        <p className="text-white/80 text-xs">{new Date(t.created_at).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" })}</p>
                      </div>
                      <span className={`font-display text-lg font-bold ${t.points >= 0 ? "text-green-400" : "text-red-400"}`}>
                        {t.points >= 0 ? "+" : ""}{t.points}
                      </span>
                    </div>
                  ))}
                </div>
              )}

              {/* Referrals */}
              {activeTab === "referrals" && (
                <div className="space-y-3">
                  {data.referralCodes.length > 0 && (
                    <div className="bg-white/[0.03] border border-white/8 rounded-xl px-4 py-3 mb-4">
                      <p className="text-white/80 text-xs uppercase tracking-wider mb-2">Referral Codes</p>
                      {data.referralCodes.map((c: any) => (
                        <p key={c.code} className="font-mono text-yellow-400 text-sm">{c.code} <span className="text-white/80">— {c.event_slug}</span></p>
                      ))}
                    </div>
                  )}
                  {data.referrals.length === 0 ? (
                    <p className="text-white/80 text-sm text-center py-8">No referrals yet</p>
                  ) : data.referrals.map((r: any) => (
                    <div key={r.id} className="flex items-center justify-between bg-white/[0.03] border border-white/8 rounded-xl px-4 py-3">
                      <div>
                        <p className="text-white/80 text-sm font-medium">{r.referred_email || "Unknown"}</p>
                        <p className="text-white/80 text-xs mt-0.5">Order {r.referred_order_id?.slice(0, 8)}…</p>
                        <p className="text-white/80 text-xs">{new Date(r.created_at).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" })}</p>
                      </div>
                      <div className="text-right">
                        <span className={`text-xs font-bold px-2 py-1 rounded-full ${r.status === "converted" ? "bg-green-500/15 text-green-400" : "bg-white/8 text-white/80"}`}>
                          {r.status}
                        </span>
                        {r.points_awarded > 0 && <p className="text-green-400 text-xs mt-1">+{r.points_awarded} pts</p>}
                      </div>
                    </div>
                  ))}
                </div>
              )}

              {/* Redemptions */}
              {activeTab === "redemptions" && (
                <div className="space-y-2">
                  {data.redemptions.length === 0 ? (
                    <p className="text-white/80 text-sm text-center py-8">No redemptions yet</p>
                  ) : data.redemptions.map((r: any) => (
                    <div key={r.id} className="flex items-center justify-between bg-white/[0.03] border border-white/8 rounded-xl px-4 py-3">
                      <div>
                        <p className="text-white/80 text-sm font-medium">{r.reward_name}</p>
                        <p className="text-white/80 text-xs mt-0.5">{r.points_cost} pts · {new Date(r.created_at).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" })}</p>
                        {r.notes && <p className="text-white/80 text-xs mt-0.5">{r.notes}</p>}
                      </div>
                      <span className={`text-xs font-bold px-2 py-1 rounded-full ${
                        r.status === "fulfilled" ? "bg-green-500/15 text-green-400" :
                        r.status === "pending" ? "bg-yellow-500/15 text-yellow-400" :
                        "bg-white/8 text-white/80"
                      }`}>
                        {r.status}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </>
          )}
        </div>
      </motion.div>
    </div>
  );
}

// ─── User Dashboard Modal ─────────────────────────────────────────────────────
function UserDashboardModal({ user, adminToken, onClose }: { user: UserRecord; adminToken: string; onClose: () => void }) {
  const [tickets, setTickets] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [qrImages, setQrImages] = useState<Record<string, string>>({});

  useEffect(() => {
    const load = async () => {
      setLoading(true);
      const res = await fetch(`/api/admin/user-tickets?email=${encodeURIComponent(user.email)}`, {
        headers: { "x-admin-token": adminToken },
      });
      if (res.ok) {
        const data = await res.json();
        setTickets(data.tickets || []);
        // Generate QR images client-side
        const QRCode = (await import("qrcode")).default;
        const imgs: Record<string, string> = {};
        for (const t of (data.tickets || [])) {
          if (t.qr_code) {
            try {
              imgs[t.id] = await QRCode.toDataURL(t.qr_code, {
                width: 200,
                margin: 2,
                color: { dark: "#000000", light: "#FFFFFF" },
              });
            } catch {}
          }
        }
        setQrImages(imgs);
      }
      setLoading(false);
    };
    load();
  }, [user.email, adminToken]);

  const statusColor = (s: string) => s === "checked_in" ? "text-green-400 bg-green-500/10 border-green-500/30" : s === "valid" ? "text-yellow-400 bg-yellow-500/10 border-yellow-500/30" : "text-white/80 bg-white/5 border-white/15";

  return (
    <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
      className="fixed inset-0 bg-black/80 backdrop-blur-sm z-50 flex items-start justify-center p-4 overflow-y-auto"
      onClick={onClose}>
      <motion.div initial={{ scale: 0.95, y: 20 }} animate={{ scale: 1, y: 0 }} exit={{ scale: 0.95 }}
        className="bg-[#120800] border border-white/15 rounded-3xl w-full max-w-2xl my-8"
        onClick={e => e.stopPropagation()}>

        {/* Header */}
        <div className="flex items-center justify-between px-6 py-5 border-b border-white/10">
          <div>
            <h2 className="font-display text-white text-2xl">{user.name.toUpperCase()}</h2>
            <p className="text-white/80 text-sm mt-0.5">{user.email}</p>
          </div>
          <div className="flex items-center gap-3">
            <div className="text-right">
              <p className="text-yellow-400 font-bold text-lg">${user.totalSpent.toFixed(0)}</p>
              <p className="text-white/80 text-xs">{user.ticketCount} ticket{user.ticketCount !== 1 ? "s" : ""}</p>
            </div>
            <button onClick={onClose} className="text-white/80 hover:text-white/70 transition-colors cursor-pointer p-1">
              <X size={20} />
            </button>
          </div>
        </div>

        {/* Tickets */}
        <div className="p-6">
          {loading ? (
            <div className="space-y-4">
              {[1,2].map(i => <div key={i} className="h-32 bg-white/5 rounded-2xl animate-pulse" />)}
            </div>
          ) : tickets.length === 0 ? (
            <p className="text-white/80 text-center py-10">No tickets found</p>
          ) : (
            <div className="space-y-4">
              {tickets.map((t: any) => (
                <div key={t.id} className="bg-white/[0.03] border border-white/10 rounded-2xl overflow-hidden">
                  <div className="flex items-start gap-4 p-4">
                    {/* QR Code */}
                    <div className="flex-shrink-0">
                      {qrImages[t.id] ? (
                        <div className="bg-white p-2 rounded-xl">
                          <img src={qrImages[t.id]} alt="QR" width={100} height={100} className="block" />
                        </div>
                      ) : (
                        <div className="w-[116px] h-[116px] bg-white/5 border border-white/10 rounded-xl flex items-center justify-center">
                          <QrCode size={28} className="text-white/80" />
                        </div>
                      )}
                    </div>

                    {/* Ticket info */}
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2 mb-2">
                        <span className={`text-xs font-bold px-2.5 py-1 rounded-full border ${statusColor(t.status)}`}>
                          {t.status === "checked_in" ? "✓ Checked In" : t.status === "valid" ? "Valid" : t.status}
                        </span>
                      </div>
                      <p className="text-white font-bold text-base capitalize">{t.ticket_type}</p>
                      <p className="text-yellow-400 font-semibold text-sm">{t.event_city}</p>
                      <div className="mt-2 space-y-0.5">
                        <p className="text-white/80 text-xs">Ticket #{t.ticket_number}</p>
                        <p className="text-white/80 text-xs font-mono">{t.qr_code}</p>
                        {t.checked_in_at && (
                          <p className="text-green-400/70 text-xs">Checked in: {new Date(t.checked_in_at).toLocaleString()}</p>
                        )}
                      </div>
                    </div>
                  </div>

                  {/* Order info */}
                  {t.ticket_orders && (
                    <div className="border-t border-white/[0.06] px-4 py-2.5 flex items-center justify-between bg-white/[0.02]">
                      <p className="text-white/80 text-xs font-mono">{t.ticket_orders.order_number}</p>
                      <p className="text-white/80 text-xs">{new Date(t.created_at).toLocaleDateString()}</p>
                    </div>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>
      </motion.div>
    </motion.div>
  );
}

function UsersSection({ adminToken }: { adminToken: string }) {
  const [tab, setTab] = useState<"tickets" | "free">("tickets");
  const [users, setUsers] = useState<UserRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [showAdd, setShowAdd] = useState(false);
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [compUserId, setCompUserId] = useState<string | null>(null);
  const [loyaltyUser, setLoyaltyUser] = useState<{ id: string; name: string } | null>(null);
  const [dashboardUser, setDashboardUser] = useState<UserRecord | null>(null);

  // Add user form
  const [addForm, setAddForm] = useState({ firstName: "", lastName: "", email: "", phone: "", sendWelcome: true });
  const [addError, setAddError] = useState("");
  const [adding, setAdding] = useState(false);

  // Comp ticket form
  const [compForm, setCompForm] = useState({ eventSlug: "cincinnati", ticketType: "GA" });
  const [comping, setComping] = useState(false);
  const [compSuccess, setCompSuccess] = useState("");

  const headers = { "x-admin-token": adminToken };

  const load = useCallback(async () => {
    setLoading(true);
    const res = await fetch("/api/admin/users", { headers: headers as any });
    if (res.ok) {
      const data = await res.json();
      setUsers(data.users || []);
    }
    setLoading(false);
  }, [adminToken]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => { load(); }, [load]);

  const filtered = users
    .filter(u => tab === "tickets" ? u.hasTickets : !u.hasTickets)
    .filter(u =>
      u.name.toLowerCase().includes(search.toLowerCase()) ||
      u.email.toLowerCase().includes(search.toLowerCase())
    );

  const addUser = async () => {
    setAddError("");
    if (!addForm.email) { setAddError("Email is required"); return; }
    setAdding(true);
    const res = await fetch("/api/admin/users", {
      method: "POST",
      headers: { ...headers, "Content-Type": "application/json" } as any,
      body: JSON.stringify(addForm),
    });
    const data = await res.json();
    if (res.ok) {
      setShowAdd(false);
      setAddForm({ firstName: "", lastName: "", email: "", phone: "", sendWelcome: true });
      load();
    } else {
      setAddError(data.error || "Failed to create user");
    }
    setAdding(false);
  };

  const [repairingId, setRepairingId] = useState<string | null>(null);
  const [repairMessage, setRepairMessage] = useState<{ id: string; text: string } | null>(null);

  const repairLogin = async (u: UserRecord) => {
    if (!u.id) return;
    setRepairingId(u.id);
    setRepairMessage(null);
    try {
      const res = await fetch(`/api/admin/users/${u.id}/repair-login`, {
        method: "POST",
        headers: headers as any,
      });
      const data = await res.json();
      if (res.ok) {
        setRepairMessage({ id: u.id, text: data.repaired ? "Fixed — new login emailed to the customer." : data.message });
      } else {
        setRepairMessage({ id: u.id, text: data.error || "Repair failed" });
      }
    } catch {
      setRepairMessage({ id: u.id, text: "Network error — try again" });
    }
    setRepairingId(null);
  };

  const compTicket = async () => {
    if (!compUserId) return;
    setComping(true);
    setCompSuccess("");
    const compUser = users.find(u => (u.id || u.email) === compUserId);
    const eventCity = EVENTS_LIST.find(e => e.slug === compForm.eventSlug)?.city || compForm.eventSlug;
    // Use "none" as id placeholder for ticket-only users; pass email in body
    const urlId = compUser?.id || "none";
    const emailOverride = compUser?.id ? undefined : compUser?.email;
    const res = await fetch(`/api/admin/users/${urlId}`, {
      method: "POST",
      headers: { ...headers, "Content-Type": "application/json" } as any,
      body: JSON.stringify({ action: "comp_ticket", eventSlug: compForm.eventSlug, eventCity, ticketType: compForm.ticketType, email: emailOverride }),
    });
    const data = await res.json();
    if (res.ok) {
      setCompSuccess(`✓ Comp ticket created — Order ${data.orderNumber}`);
      load();
      setTimeout(() => { setCompUserId(null); setCompSuccess(""); }, 3000);
    }
    setComping(false);
  };

  const ticketCount = users.filter(u => u.hasTickets).length;
  const freeCount = users.filter(u => !u.hasTickets).length;

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h2 className="font-display text-white text-3xl">USERS</h2>
          <p className="text-white/80 text-sm mt-0.5">{users.length} total accounts</p>
        </div>
        <button onClick={() => { setShowAdd(!showAdd); setAddError(""); }}
          className="flex items-center gap-2 bg-yellow-500 hover:bg-yellow-400 text-black font-bold text-sm px-4 py-2.5 rounded-xl transition-all cursor-pointer">
          <Plus size={14} /> Add User
        </button>
      </div>

      {/* Add user form */}
      <AnimatePresence>
        {showAdd && (
          <motion.div initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: "auto" }} exit={{ opacity: 0, height: 0 }} className="overflow-hidden">
            <div className="bg-white/[0.03] border border-yellow-500/20 rounded-2xl p-6 space-y-4">
              <h3 className="font-bold text-white">Add User</h3>
              {addError && <p className="text-red-400 text-sm bg-red-900/20 border border-red-500/30 rounded-xl px-4 py-2">{addError}</p>}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="text-white/80 text-xs uppercase tracking-wider mb-1.5 block">First Name</label>
                  <input value={addForm.firstName} onChange={e => setAddForm(f => ({ ...f, firstName: e.target.value }))} placeholder="First name"
                    className="w-full bg-white/5 border border-white/15 focus:border-yellow-500/50 rounded-xl px-4 py-2.5 text-white placeholder-white/25 outline-none text-sm" />
                </div>
                <div>
                  <label className="text-white/80 text-xs uppercase tracking-wider mb-1.5 block">Last Name</label>
                  <input value={addForm.lastName} onChange={e => setAddForm(f => ({ ...f, lastName: e.target.value }))} placeholder="Last name"
                    className="w-full bg-white/5 border border-white/15 focus:border-yellow-500/50 rounded-xl px-4 py-2.5 text-white placeholder-white/25 outline-none text-sm" />
                </div>
                <div>
                  <label className="text-white/80 text-xs uppercase tracking-wider mb-1.5 block">Email *</label>
                  <input type="email" value={addForm.email} onChange={e => setAddForm(f => ({ ...f, email: e.target.value }))} placeholder="user@email.com"
                    className="w-full bg-white/5 border border-white/15 focus:border-yellow-500/50 rounded-xl px-4 py-2.5 text-white placeholder-white/25 outline-none text-sm" />
                </div>
                <div>
                  <label className="text-white/80 text-xs uppercase tracking-wider mb-1.5 block">Phone</label>
                  <input type="tel" value={addForm.phone} onChange={e => setAddForm(f => ({ ...f, phone: e.target.value }))} placeholder="(555) 000-0000"
                    className="w-full bg-white/5 border border-white/15 focus:border-yellow-500/50 rounded-xl px-4 py-2.5 text-white placeholder-white/25 outline-none text-sm" />
                </div>
              </div>
              <label className="flex items-center gap-2.5 cursor-pointer">
                <div onClick={() => setAddForm(f => ({ ...f, sendWelcome: !f.sendWelcome }))}
                  className={`w-5 h-5 rounded border flex items-center justify-center transition-all ${addForm.sendWelcome ? "bg-yellow-500 border-yellow-500" : "border-white/30"}`}>
                  {addForm.sendWelcome && <span className="text-black text-[10px] font-black">✓</span>}
                </div>
                <span className="text-white/60 text-sm">Send welcome email with account link</span>
              </label>
              <div className="flex gap-3">
                <button onClick={addUser} disabled={adding}
                  className="flex items-center gap-2 bg-yellow-500 hover:bg-yellow-400 disabled:opacity-60 text-black font-bold text-sm px-5 py-2.5 rounded-xl transition-all cursor-pointer">
                  <Plus size={14} /> {adding ? "Creating..." : "Create User"}
                </button>
                <button onClick={() => setShowAdd(false)} className="text-white/80 hover:text-white/70 text-sm px-4 py-2.5 rounded-xl border border-white/10 hover:border-white/20 transition-all cursor-pointer">Cancel</button>
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Tabs */}
      <div className="flex gap-1 bg-white/[0.04] border border-white/10 rounded-xl p-1 w-fit">
        {([["tickets", `Ticket Buyers (${ticketCount})`], ["free", `No Tickets (${freeCount})`]] as const).map(([id, label]) => (
          <button key={id} onClick={() => { setTab(id); setExpandedId(null); setSearch(""); }}
            className={`px-5 py-2 rounded-lg text-sm font-semibold transition-all cursor-pointer ${tab === id ? "bg-yellow-500 text-black" : "text-white/80 hover:text-white/70"}`}>
            {label}
          </button>
        ))}
      </div>

      {/* Search */}
      <div className="relative">
        <Search size={14} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-white/80" />
        <input value={search} onChange={e => setSearch(e.target.value)} placeholder={`Search ${tab} users...`}
          className="w-full bg-white/5 border border-white/15 rounded-xl pl-9 pr-4 py-2.5 text-white placeholder-white/30 text-sm outline-none focus:border-yellow-500/40" />
      </div>

      {/* Loyalty modal */}
      <AnimatePresence>
        {loyaltyUser && (
          <LoyaltyModal
            userId={loyaltyUser.id}
            userName={loyaltyUser.name}
            adminToken={adminToken}
            onClose={() => setLoyaltyUser(null)}
          />
        )}
      </AnimatePresence>

      {/* User dashboard modal */}
      <AnimatePresence>
        {dashboardUser && (
          <UserDashboardModal
            user={dashboardUser}
            adminToken={adminToken}
            onClose={() => setDashboardUser(null)}
          />
        )}
      </AnimatePresence>

      {/* Comp ticket modal */}
      <AnimatePresence>
        {compUserId && (
          <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
            className="fixed inset-0 bg-black/70 z-50 flex items-center justify-center p-4" onClick={() => setCompUserId(null)}>
            <motion.div initial={{ scale: 0.95 }} animate={{ scale: 1 }} exit={{ scale: 0.95 }}
              className="bg-[#1a0e02] border border-white/15 rounded-2xl p-6 w-full max-w-sm" onClick={e => e.stopPropagation()}>
              <h3 className="font-bold text-white text-lg mb-1">Comp a Ticket</h3>
              <p className="text-white/80 text-sm mb-5">
                {users.find(u => u.id === compUserId)?.name}
              </p>
              {compSuccess ? (
                <p className="text-green-400 text-sm bg-green-500/10 border border-green-500/30 rounded-xl px-4 py-3">{compSuccess}</p>
              ) : (
                <div className="space-y-4">
                  <div>
                    <label className="text-white/80 text-xs uppercase tracking-wider mb-1.5 block">Event</label>
                    <select value={compForm.eventSlug} onChange={e => setCompForm(f => ({ ...f, eventSlug: e.target.value }))}
                      className="w-full appearance-none bg-white/5 border border-white/15 focus:border-yellow-500/50 rounded-xl px-4 py-2.5 text-white outline-none text-sm cursor-pointer">
                      {EVENTS_LIST.map(ev => (
                        <option key={ev.slug} value={ev.slug} className="bg-[#0d0500]">{ev.city}</option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="text-white/80 text-xs uppercase tracking-wider mb-1.5 block">Ticket Type</label>
                    <select value={compForm.ticketType} onChange={e => setCompForm(f => ({ ...f, ticketType: e.target.value }))}
                      className="w-full appearance-none bg-white/5 border border-white/15 focus:border-yellow-500/50 rounded-xl px-4 py-2.5 text-white outline-none text-sm cursor-pointer">
                      {TICKET_TYPES.map(t => <option key={t} value={t} className="bg-[#0d0500]">{t}</option>)}
                    </select>
                  </div>
                  <div className="flex gap-3">
                    <button onClick={compTicket} disabled={comping}
                      className="flex-1 bg-yellow-500 hover:bg-yellow-400 disabled:opacity-60 text-black font-bold text-sm py-2.5 rounded-xl transition-all cursor-pointer">
                      {comping ? "Creating..." : "Comp Ticket"}
                    </button>
                    <button onClick={() => setCompUserId(null)}
                      className="text-white/80 hover:text-white/70 text-sm px-4 py-2.5 rounded-xl border border-white/10 transition-all cursor-pointer">Cancel</button>
                  </div>
                </div>
              )}
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* User list */}
      {loading ? (
        <div className="text-center py-16 text-white/80 text-sm">Loading users...</div>
      ) : filtered.length === 0 ? (
        <div className="text-center py-16 text-white/80">
          <Users size={32} className="mx-auto mb-3 opacity-30" />
          <p className="text-sm">{search ? "No users match your search" : `No ${tab} users yet`}</p>
        </div>
      ) : (
        <div className="space-y-2">
          {filtered.map((u, idx) => (
            <div key={u.id || u.email || idx} className="bg-white/[0.03] border border-white/10 rounded-xl overflow-hidden transition-all">
              {/* Row */}
              <div className="flex items-center justify-between px-4 py-3.5">
                <div className="flex-1 min-w-0">
                  <p className="text-white font-semibold text-sm truncate">{u.name}</p>
                  <p className="text-white/80 text-xs mt-0.5 truncate">{u.email}{u.phone ? ` · ${u.phone}` : ""}</p>
                </div>
                <div className="flex items-center gap-3 ml-3 flex-shrink-0">
                  {u.hasTickets && (
                    <div className="text-right">
                      <p className="text-white text-sm font-bold">${u.totalSpent.toFixed(0)}</p>
                      <p className="text-white/80 text-xs">{u.ticketCount} ticket{u.ticketCount !== 1 ? "s" : ""}</p>
                    </div>
                  )}
                  {/* Action buttons */}
                  <div className="flex items-center gap-1.5">
                    {u.hasTickets && (
                      <button onClick={() => setDashboardUser(u)}
                        className="flex items-center gap-1.5 px-3 py-1.5 bg-blue-500/10 hover:bg-blue-500/20 border border-blue-500/20 hover:border-blue-500/40 text-blue-400 text-xs font-semibold rounded-lg transition-all cursor-pointer"
                        title="View tickets & QR codes">
                        <QrCode size={11} /> Dashboard
                      </button>
                    )}
                    {u.hasTickets && (
                      <button onClick={() => { const key = u.id || u.email; setExpandedId(expandedId === key ? null : key); }}
                        className="p-2 bg-white/5 hover:bg-white/10 border border-white/10 hover:border-white/20 rounded-lg text-white/80 hover:text-white transition-all cursor-pointer" title="View orders">
                        <Eye size={13} />
                      </button>
                    )}
                    {u.id && (
                      <button onClick={() => setLoyaltyUser({ id: u.id!, name: u.name })}
                        className="flex items-center gap-1.5 px-3 py-1.5 bg-green-500/10 hover:bg-green-500/20 border border-green-500/20 hover:border-green-500/40 text-green-400 text-xs font-semibold rounded-lg transition-all cursor-pointer"
                        title={`${u.loyalty_points || 0} pts`}>
                        <Star size={11} /> {u.loyalty_points || 0} pts
                      </button>
                    )}
                    <button onClick={() => { setCompUserId(u.id || u.email); setCompSuccess(""); }}
                      className="flex items-center gap-1.5 px-3 py-1.5 bg-yellow-500/10 hover:bg-yellow-500/20 border border-yellow-500/20 hover:border-yellow-500/40 text-yellow-400 text-xs font-semibold rounded-lg transition-all cursor-pointer">
                      <Ticket size={11} /> Comp
                    </button>
                    {u.id && (
                      <button onClick={() => repairLogin(u)} disabled={repairingId === u.id}
                        title="Check for and fix a broken login (e.g. can't reset password)"
                        className="flex items-center gap-1.5 px-3 py-1.5 bg-red-500/10 hover:bg-red-500/20 border border-red-500/20 hover:border-red-500/40 text-red-400 text-xs font-semibold rounded-lg transition-all cursor-pointer disabled:opacity-50">
                        <Wrench size={11} /> {repairingId === u.id ? "Checking…" : "Repair Login"}
                      </button>
                    )}
                  </div>
                </div>
              </div>
              {repairMessage?.id === u.id && (
                <p className="text-white/80 text-xs px-4 pb-3">{repairMessage.text}</p>
              )}

              {/* Expanded orders */}
              <AnimatePresence>
                {expandedId === (u.id || u.email) && u.orders.length > 0 && (
                  <motion.div initial={{ height: 0, opacity: 0 }} animate={{ height: "auto", opacity: 1 }} exit={{ height: 0, opacity: 0 }}
                    className="overflow-hidden border-t border-white/[0.06]">
                    <div className="px-4 py-3 space-y-2">
                      <p className="text-white/80 text-xs uppercase tracking-wider mb-2">Orders</p>
                      {u.orders.map((o, i) => (
                        <div key={i} className="flex items-center justify-between bg-white/[0.02] rounded-lg px-3 py-2">
                          <div>
                            <p className="text-white/70 text-xs font-mono">{o.order_number}</p>
                            <p className="text-white/80 text-xs">{o.event_city} · {o.ticket_type} × {o.quantity}</p>
                          </div>
                          <div className="text-right">
                            <p className="text-white/70 text-xs font-semibold">{o.total === 0 ? "COMP" : `$${Number(o.total).toFixed(2)}`}</p>
                            <p className="text-white/80 text-xs">{new Date(o.created_at).toLocaleDateString()}</p>
                          </div>
                        </div>
                      ))}
                    </div>
                  </motion.div>
                )}
              </AnimatePresence>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

function CheckInSection({ adminToken }: { adminToken: string }) {
  const [activeEvent, setActiveEvent] = useState(EVENTS_CONFIG[0]);
  const [stats, setStats] = useState<{ total: number; checkedIn: number; remaining: number; byType: Record<string, { total: number; checkedIn: number }>; staff: any[] } | null>(null);
  const [statsLoading, setStatsLoading] = useState(true);
  const [scanInput, setScanInput] = useState("");
  const [scanResult, setScanResult] = useState<{ success: boolean; message: string } | null>(null);
  const [scanning, setScanning] = useState(false);

  // Door-staff invite
  const [inviteName, setInviteName] = useState("");
  const [inviteEmail, setInviteEmail] = useState("");
  const [inviting, setInviting] = useState(false);
  const [inviteStatus, setInviteStatus] = useState<{ ok: boolean; msg: string } | null>(null);

  // Password editing
  const [editingPwId, setEditingPwId] = useState<string | null>(null);
  const [newPassword, setNewPassword] = useState("");
  const [savingPw, setSavingPw] = useState(false);
  const [pwStatus, setPwStatus] = useState<{ ok: boolean; msg: string } | null>(null);

  const handleSetPassword = async (memberId: string) => {
    if (!newPassword.trim() || newPassword.length < 6) {
      setPwStatus({ ok: false, msg: "Password must be at least 6 characters" });
      return;
    }
    setSavingPw(true);
    setPwStatus(null);
    const res = await fetch(`/api/admin/staff/${memberId}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json", "x-admin-token": adminToken },
      body: JSON.stringify({ action: "set_password", password: newPassword }),
    });
    const data = await res.json().catch(() => ({}));
    if (res.ok) {
      setPwStatus({ ok: true, msg: "Password updated!" });
      setNewPassword("");
      setTimeout(() => { setEditingPwId(null); setPwStatus(null); }, 2000);
    } else {
      setPwStatus({ ok: false, msg: data.error || "Failed to update" });
    }
    setSavingPw(false);
  };

  const headers = { "x-admin-token": adminToken };

  const loadStats = async (city: string) => {
    setStatsLoading(true);
    const res = await fetch(`/api/admin/checkin-stats?city=${encodeURIComponent(city)}`, { headers: headers as any });
    if (res.ok) setStats(await res.json());
    setStatsLoading(false);
  };

  useEffect(() => { loadStats(activeEvent.city); }, [activeEvent.city]);

  // Auto-refresh every 15 seconds
  useEffect(() => {
    const interval = setInterval(() => loadStats(activeEvent.city), 15000);
    return () => clearInterval(interval);
  }, [activeEvent.city]);

  const handleScan = async () => {
    const val = scanInput.trim();
    if (!val) return;
    setScanning(true);
    setScanResult(null);
    try {
      // Look up ticket by QR code or ticket_number
      const res = await fetch("/api/admin/checkin-lookup", {
        method: "POST",
        headers: { "Content-Type": "application/json", ...headers },
        body: JSON.stringify({ query: val, eventCity: activeEvent.city }),
      });
      const data = await res.json();
      if (!res.ok || !data.ticket) {
        setScanResult({ success: false, message: data.error || `Ticket not found: ${val}` });
      } else if (data.ticket.status === "checked_in") {
        setScanResult({ success: false, message: `⚠ Already checked in at ${new Date(data.ticket.checked_in_at).toLocaleTimeString()} — ${data.ticket.holder_name}` });
      } else {
        // Confirm check-in
        const confirmRes = await fetch("/api/admin/checkin-confirm", {
          method: "POST",
          headers: { "Content-Type": "application/json", ...headers },
          body: JSON.stringify({ ticketId: data.ticket.id }),
        });
        const confirmData = await confirmRes.json();
        if (confirmData.success) {
          setScanResult({ success: true, message: `✓ Checked in: ${data.ticket.holder_name} · ${data.ticket.ticket_type?.toUpperCase()}` });
          setScanInput("");
          loadStats(activeEvent.city);
        } else {
          setScanResult({ success: false, message: confirmData.error || "Check-in failed" });
        }
      }
    } catch {
      setScanResult({ success: false, message: "Network error" });
    }
    setScanning(false);
  };

  const handleInviteStaff = async () => {
    setInviteStatus(null);
    const email = inviteEmail.trim();
    const name = inviteName.trim();
    if (!email || !name) { setInviteStatus({ ok: false, msg: "Name and email required" }); return; }
    setInviting(true);
    try {
      const res = await fetch("/api/admin/staff", {
        method: "POST",
        headers: { "Content-Type": "application/json", "x-admin-token": adminToken },
        body: JSON.stringify({ name, email, permissions: ["checkin"] }),
      });
      const data = await res.json().catch(() => ({}));
      if (res.ok) {
        setInviteStatus({ ok: true, msg: `Invite sent to ${email}` });
        setInviteName(""); setInviteEmail("");
        loadStats(activeEvent.city);
        setTimeout(() => setInviteStatus(null), 4000);
      } else {
        setInviteStatus({ ok: false, msg: data.error || `Failed (${res.status})` });
      }
    } catch (e: any) {
      setInviteStatus({ ok: false, msg: e?.message || "Network error" });
    }
    setInviting(false);
  };

  const staffStatusBadge = (member: any) => {
    if (member.status === "active" && member.last_login_at) {
      const mins = Math.floor((Date.now() - new Date(member.last_login_at).getTime()) / 60000);
      if (mins < 30) return <span className="flex items-center gap-1 text-xs font-semibold text-green-400"><span className="w-2 h-2 rounded-full bg-green-400 animate-pulse inline-block" />Online now</span>;
      return <span className="text-xs text-blue-400 font-semibold">Active · last seen {mins < 60 ? `${mins}m ago` : `${Math.floor(mins/60)}h ago`}</span>;
    }
    if (member.status === "active") return <span className="text-xs text-blue-400 font-semibold">Account created</span>;
    if (member.status === "invited") {
      const expired = member.invite_expires_at && new Date(member.invite_expires_at) < new Date();
      return <span className={`text-xs font-semibold ${expired ? "text-red-400" : "text-yellow-400"}`}>{expired ? "Invite expired" : "Invite pending"}</span>;
    }
    return <span className="text-xs text-white/80">{member.status}</span>;
  };

  const checkinPct = stats && stats.total > 0 ? Math.round((stats.checkedIn / stats.total) * 100) : 0;

  return (
    <div>
      <h2 className="font-display text-white text-3xl mb-6">CHECK-IN PORTAL</h2>

      {/* Event selector */}
      <div className="flex flex-wrap gap-2 mb-6">
        {EVENTS_CONFIG.map(ev => (
          <button key={ev.id} onClick={() => setActiveEvent(ev)}
            className={`px-4 py-2 rounded-xl text-sm font-bold transition-all cursor-pointer ${activeEvent.id === ev.id ? "text-black" : "bg-white/5 border border-white/15 text-white/80 hover:text-white"}`}
            style={activeEvent.id === ev.id ? { background: ev.color } : {}}>
            {ev.city}
          </button>
        ))}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 mb-6">
        {/* Manual scan / check-in */}
        <div className="bg-white/[0.03] border border-white/10 rounded-2xl p-5">
          <h3 className="text-white font-bold mb-1">Manual Check-In</h3>
          <p className="text-white/80 text-sm mb-4">Enter a QR code value or ticket number</p>
          <div className="flex gap-2">
            <input
              value={scanInput}
              onChange={e => setScanInput(e.target.value)}
              onKeyDown={e => e.key === "Enter" && !scanning && handleScan()}
              placeholder="QR code or ticket number"
              className="flex-1 bg-white/5 border border-white/15 rounded-xl px-4 py-3 text-white font-mono text-sm outline-none focus:border-yellow-500/40"
            />
            <button onClick={handleScan} disabled={scanning || !scanInput.trim()}
              className="bg-yellow-500 hover:bg-yellow-400 disabled:opacity-50 text-black font-bold px-5 py-3 rounded-xl transition-all cursor-pointer whitespace-nowrap">
              {scanning ? "…" : "Check In"}
            </button>
          </div>
          {scanResult && (
            <motion.div initial={{ opacity: 0, y: -8 }} animate={{ opacity: 1, y: 0 }}
              className={`mt-3 px-4 py-3 rounded-xl text-sm font-semibold ${scanResult.success ? "bg-green-500/15 border border-green-500/30 text-green-400" : "bg-red-500/15 border border-red-500/30 text-red-400"}`}>
              {scanResult.message}
            </motion.div>
          )}
          <p className="text-white/80 text-xs mt-3">Use the <a href="/checkin" target="_blank" className="text-yellow-500/60 underline">door staff portal</a> for full QR camera scanning</p>
        </div>

        {/* Live Stats */}
        <div className="bg-white/[0.03] border border-white/10 rounded-2xl p-5">
          <div className="flex items-center justify-between mb-4">
            <h3 className="text-white font-bold">{activeEvent.city} — Live Stats</h3>
            <button onClick={() => loadStats(activeEvent.city)} className="text-white/80 hover:text-white/70 text-xs cursor-pointer">↻ Refresh</button>
          </div>
          {statsLoading && !stats ? (
            <div className="space-y-3 animate-pulse">
              {[1,2,3].map(i => <div key={i} className="h-8 bg-white/5 rounded-lg" />)}
            </div>
          ) : (
            <>
              <div className="space-y-3">
                {[
                  { label: "Tickets Sold", value: stats?.total ?? 0, color: "#F5A623" },
                  { label: "Checked In",   value: stats?.checkedIn ?? 0, color: "#00A878" },
                  { label: "Remaining",    value: stats?.remaining ?? 0, color: "#C8102E" },
                ].map(stat => (
                  <div key={stat.label} className="flex items-center justify-between">
                    <span className="text-white/80 text-sm">{stat.label}</span>
                    <span className="font-display text-2xl" style={{ color: stat.color }}>{stat.value}</span>
                  </div>
                ))}
              </div>
              {/* Progress bar */}
              {(stats?.total ?? 0) > 0 && (
                <div className="mt-4">
                  <div className="flex justify-between text-xs text-white/80 mb-1">
                    <span>Check-in progress</span>
                    <span>{checkinPct}%</span>
                  </div>
                  <div className="h-2 bg-white/10 rounded-full overflow-hidden">
                    <div className="h-full bg-green-500 rounded-full transition-all duration-500"
                      style={{ width: `${checkinPct}%` }} />
                  </div>
                </div>
              )}
              {/* Breakdown by type */}
              {stats?.byType && Object.keys(stats.byType).length > 0 && (
                <div className="mt-4 pt-4 border-t border-white/10 space-y-1.5">
                  {Object.entries(stats.byType).map(([type, counts]: [string, any]) => (
                    <div key={type} className="flex items-center justify-between text-xs">
                      <span className="text-white/80 capitalize">{type}</span>
                      <span className="text-white/60">{counts.checkedIn} / {counts.total} checked in</span>
                    </div>
                  ))}
                </div>
              )}
            </>
          )}
        </div>
      </div>

      {/* Door Staff roster */}
      <div className="bg-white/[0.03] border border-white/10 rounded-2xl p-5 mb-6">
        <div className="flex items-center justify-between mb-4">
          <h3 className="text-white font-bold">Door Staff</h3>
          <span className="text-white/80 text-xs">{stats?.staff?.length ?? 0} invited</span>
        </div>

        {!stats?.staff?.length ? (
          <p className="text-white/80 text-sm py-2">No staff invited yet</p>
        ) : (
          <div className="space-y-2 mb-5">
            {stats.staff.map((member: any) => (
              <div key={member.id} className="bg-white/[0.03] border border-white/8 rounded-xl overflow-hidden">
                {/* Main row */}
                <div className="flex items-center justify-between px-4 py-3">
                  <div className="flex items-center gap-3">
                    <div className="w-8 h-8 rounded-full bg-white/10 flex items-center justify-center text-white/60 text-xs font-bold flex-shrink-0">
                      {member.name?.charAt(0).toUpperCase()}
                    </div>
                    <div>
                      <p className="text-white text-sm font-semibold leading-tight">{member.name}</p>
                      <p className="text-white/80 text-xs">{member.email}</p>
                    </div>
                  </div>
                  <div className="flex items-center gap-3">
                    <div className="text-right">
                      {staffStatusBadge(member)}
                      {member.last_login_at && (
                        <p className="text-white/80 text-xs mt-0.5">{new Date(member.last_login_at).toLocaleDateString()}</p>
                      )}
                    </div>
                    <button
                      onClick={() => { setEditingPwId(editingPwId === member.id ? null : member.id); setNewPassword(""); setPwStatus(null); }}
                      className="text-xs text-white/80 hover:text-yellow-400 border border-white/10 hover:border-yellow-500/40 px-2.5 py-1.5 rounded-lg transition-all cursor-pointer whitespace-nowrap"
                    >
                      🔑 Password
                    </button>
                  </div>
                </div>
                {/* Inline password editor */}
                {editingPwId === member.id && (
                  <div className="border-t border-white/8 px-4 py-3 bg-white/[0.02]">
                    <p className="text-white/80 text-xs mb-2">Set new password for {member.name}</p>
                    <div className="flex gap-2">
                      <input
                        type="password"
                        value={newPassword}
                        onChange={e => setNewPassword(e.target.value)}
                        onKeyDown={e => e.key === "Enter" && !savingPw && handleSetPassword(member.id)}
                        placeholder="New password (min 6 chars)"
                        className="flex-1 bg-white/5 border border-white/15 focus:border-yellow-500/40 rounded-xl px-3 py-2 text-white text-sm outline-none placeholder-white/20"
                      />
                      <button
                        onClick={() => handleSetPassword(member.id)}
                        disabled={savingPw || !newPassword.trim()}
                        className="bg-yellow-500 hover:bg-yellow-400 disabled:opacity-40 text-black font-bold text-xs px-4 py-2 rounded-xl transition-all cursor-pointer whitespace-nowrap"
                      >
                        {savingPw ? "Saving…" : "Save"}
                      </button>
                      <button
                        onClick={() => { setEditingPwId(null); setNewPassword(""); setPwStatus(null); }}
                        className="text-white/80 hover:text-white/70 border border-white/10 px-3 py-2 rounded-xl text-xs cursor-pointer"
                      >
                        Cancel
                      </button>
                    </div>
                    {pwStatus && (
                      <p className={`mt-2 text-xs ${pwStatus.ok ? "text-green-400" : "text-red-400"}`}>
                        {pwStatus.ok ? "✓ " : "✗ "}{pwStatus.msg}
                      </p>
                    )}
                  </div>
                )}
              </div>
            ))}
          </div>
        )}

        {/* Invite form */}
        <div className="border-t border-white/10 pt-4">
          <p className="text-white/80 text-xs mb-3">Invite a new staff member — they'll get an email with a link to the check-in portal</p>
          <div className="grid grid-cols-1 sm:grid-cols-[1fr,1fr,auto] gap-2">
            <input value={inviteName} onChange={e => setInviteName(e.target.value)}
              placeholder="Name" disabled={inviting}
              className="bg-white/5 border border-white/15 rounded-xl px-4 py-2.5 text-white text-sm outline-none focus:border-yellow-500/40 placeholder-white/30 disabled:opacity-50" />
            <input value={inviteEmail} onChange={e => setInviteEmail(e.target.value)}
              onKeyDown={e => e.key === "Enter" && !inviting && handleInviteStaff()}
              placeholder="staff@email.com" type="email" disabled={inviting}
              className="bg-white/5 border border-white/15 rounded-xl px-4 py-2.5 text-white text-sm outline-none focus:border-yellow-500/40 placeholder-white/30 disabled:opacity-50" />
            <button onClick={handleInviteStaff}
              disabled={inviting || !inviteName.trim() || !inviteEmail.trim()}
              className="flex items-center justify-center gap-2 bg-yellow-500 hover:bg-yellow-400 disabled:opacity-40 text-black font-bold text-sm px-5 py-2.5 rounded-xl transition-all cursor-pointer whitespace-nowrap">
              <Send size={13} /> {inviting ? "Sending…" : "Invite"}
            </button>
          </div>
          {inviteStatus && (
            <p className={`mt-2 text-sm ${inviteStatus.ok ? "text-green-400" : "text-red-400"}`}>
              {inviteStatus.ok ? "✓ " : "✗ "}{inviteStatus.msg}
            </p>
          )}
        </div>
      </div>
    </div>
  );
}

interface ContactReply {
  id: string;
  submission_id: string;
  direction: "inbound" | "outbound";
  sent_by: "customer" | "admin" | "ai";
  from_email?: string;
  from_name?: string;
  body: string;
  created_at: string;
}

interface ContactSubmission {
  id: string; name: string; email: string; subject: string;
  message: string; status: string; created_at: string; admin_reply?: string;
  inbox?: string;
  replies?: ContactReply[];
}

const INBOXES = [
  { id: "Support",    label: "Support",    email: "help@mail.tequilafestusa.com",       color: "#F5A623", icon: "💬" },
  { id: "Vendors",    label: "Vendors",    email: "vendors@mail.tequilafestusa.com",    color: "#7B2FBE", icon: "🛒" },
  { id: "Sponsors",   label: "Sponsors",   email: "sponsors@mail.tequilafestusa.com",   color: "#C0C0C0", icon: "⭐" },
  { id: "Affiliates", label: "Affiliates", email: "affiliates@mail.tequilafestusa.com", color: "#C8102E", icon: "🤝" },
];

interface AiConversation { id: string; title: string; created_at: string; updated_at: string; }
interface AiMessage { id?: string; role: "user" | "assistant"; content: string; }

function AiAssistantSection({ adminToken }: { adminToken: string }) {
  const [conversations, setConversations] = useState<AiConversation[]>([]);
  const [activeId, setActiveId] = useState<string | null>(null);
  const [messages, setMessages] = useState<AiMessage[]>([]);
  const [input, setInput] = useState("");
  const [loadingMessages, setLoadingMessages] = useState(false);
  const [sending, setSending] = useState(false);
  const bottomRef = useRef<HTMLDivElement>(null);

  const headers = { "x-admin-token": adminToken };

  const loadConversations = useCallback(async () => {
    const res = await fetch("/api/admin/ai/conversations", { headers: headers as any });
    if (res.ok) {
      const data = await res.json();
      setConversations(data.conversations || []);
    }
  }, [adminToken]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => { loadConversations(); }, [loadConversations]);

  useEffect(() => { bottomRef.current?.scrollIntoView({ behavior: "smooth" }); }, [messages]);

  const openConversation = async (id: string) => {
    setActiveId(id);
    setLoadingMessages(true);
    const res = await fetch(`/api/admin/ai/conversations/${id}`, { headers: headers as any });
    if (res.ok) {
      const data = await res.json();
      setMessages((data.messages || []).map((m: any) => ({ id: m.id, role: m.role, content: m.content })));
    }
    setLoadingMessages(false);
  };

  const newConversation = () => {
    setActiveId(null);
    setMessages([]);
    setInput("");
  };

  const deleteConversation = async (id: string, e: React.MouseEvent) => {
    e.stopPropagation();
    await fetch(`/api/admin/ai/conversations/${id}`, { method: "DELETE", headers: headers as any });
    if (activeId === id) newConversation();
    loadConversations();
  };

  const send = async () => {
    const text = input.trim();
    if (!text || sending) return;
    setInput("");
    setMessages(prev => [...prev, { role: "user", content: text }]);
    setSending(true);

    try {
      const res = await fetch("/api/admin/ai/chat", {
        method: "POST",
        headers: { ...headers, "Content-Type": "application/json" } as any,
        body: JSON.stringify({ conversationId: activeId, message: text }),
      });
      const data = await res.json();
      if (res.ok) {
        if (!activeId) setActiveId(data.conversationId);
        setMessages(prev => [...prev, { role: "assistant", content: data.reply }]);
        loadConversations();
      } else {
        setMessages(prev => [...prev, { role: "assistant", content: `Error: ${data.error || "Something went wrong."}` }]);
      }
    } catch {
      setMessages(prev => [...prev, { role: "assistant", content: "Network error — please try again." }]);
    }
    setSending(false);
  };

  return (
    <div className="flex gap-4 h-[calc(100vh-140px)]">
      {/* Conversations list */}
      <div className="w-64 flex-shrink-0 bg-white/[0.03] border border-white/10 rounded-2xl flex flex-col overflow-hidden">
        <div className="p-3 border-b border-white/10">
          <button onClick={newConversation}
            className="w-full flex items-center justify-center gap-2 bg-yellow-500 hover:bg-yellow-400 text-black font-bold text-sm px-4 py-2.5 rounded-xl transition-all cursor-pointer">
            <Plus size={14} /> New Chat
          </button>
        </div>
        <div className="flex-1 overflow-y-auto p-2 space-y-1">
          {conversations.map(c => (
            <div key={c.id} onClick={() => openConversation(c.id)}
              className={`group flex items-center justify-between gap-2 px-3 py-2.5 rounded-xl cursor-pointer transition-all ${
                activeId === c.id ? "bg-yellow-500/15 border border-yellow-500/30" : "hover:bg-white/5 border border-transparent"
              }`}>
              <p className={`text-sm truncate ${activeId === c.id ? "text-yellow-400 font-semibold" : "text-white/70"}`}>{c.title}</p>
              <button onClick={(e) => deleteConversation(c.id, e)}
                className="opacity-0 group-hover:opacity-100 text-white/80 hover:text-red-400 transition-all cursor-pointer flex-shrink-0">
                <Trash2 size={13} />
              </button>
            </div>
          ))}
          {!conversations.length && (
            <p className="text-white/80 text-xs text-center py-6">No conversations yet</p>
          )}
        </div>
      </div>

      {/* Chat panel */}
      <div className="flex-1 bg-white/[0.03] border border-white/10 rounded-2xl flex flex-col overflow-hidden">
        <div className="flex items-center gap-2.5 px-5 py-4 border-b border-white/10 flex-shrink-0">
          <div className="w-8 h-8 rounded-full bg-yellow-500/20 border border-yellow-500/30 flex items-center justify-center">
            <Bot size={15} className="text-yellow-400" />
          </div>
          <div>
            <p className="text-white font-semibold text-sm">AI Assistant</p>
            <p className="text-white/80 text-xs">Orders, tickets, users — search, fix, resend, reset</p>
          </div>
        </div>

        <div className="flex-1 overflow-y-auto px-5 py-5 space-y-4">
          {loadingMessages ? (
            <p className="text-white/80 text-sm text-center py-10">Loading…</p>
          ) : !messages.length ? (
            <div className="text-center py-10">
              <Sparkles className="mx-auto text-yellow-500/40 mb-3" size={28} />
              <p className="text-white/80 text-sm">Ask me to look someone up, fix a wrong email on an order, resend tickets, reset a password, repair a broken login, or manage events — create one, adjust dates, or change ticket capacity.</p>
            </div>
          ) : messages.map((msg, i) => (
            <div key={i} className={`flex ${msg.role === "user" ? "justify-end" : "justify-start"}`}>
              <div className={`max-w-[75%] rounded-2xl px-4 py-2.5 text-sm leading-relaxed whitespace-pre-wrap ${
                msg.role === "user"
                  ? "bg-yellow-500 text-black font-medium rounded-br-sm"
                  : "bg-white/[0.06] border border-white/10 text-white/85 rounded-bl-sm"
              }`}>
                {msg.content}
              </div>
            </div>
          ))}
          {sending && (
            <div className="flex justify-start">
              <div className="bg-white/[0.06] border border-white/10 rounded-2xl rounded-bl-sm px-4 py-3">
                <div className="flex gap-1">
                  {[0, 1, 2].map(i => (
                    <div key={i} className="w-1.5 h-1.5 rounded-full bg-white/40 animate-bounce" style={{ animationDelay: `${i * 0.15}s` }} />
                  ))}
                </div>
              </div>
            </div>
          )}
          <div ref={bottomRef} />
        </div>

        <div className="flex-shrink-0 border-t border-white/10 px-4 py-3 flex gap-2">
          <input
            value={input}
            onChange={e => setInput(e.target.value)}
            onKeyDown={e => e.key === "Enter" && !e.shiftKey && send()}
            placeholder="e.g. Look up jane@email.com"
            disabled={sending}
            className="flex-1 bg-white/[0.06] border border-white/15 focus:border-yellow-500/50 rounded-xl px-4 py-3 text-white placeholder-white/25 outline-none text-sm"
          />
          <button onClick={send} disabled={sending || !input.trim()}
            className="w-11 h-11 bg-yellow-500 hover:bg-yellow-400 disabled:opacity-40 text-black rounded-xl flex items-center justify-center transition-all cursor-pointer flex-shrink-0">
            <Send size={16} />
          </button>
        </div>
      </div>
    </div>
  );
}

function ContactSection({ adminToken }: { adminToken: string }) {
  const [activeInbox, setActiveInbox] = useState("Support");
  const [activeTab, setActiveTab] = useState<"inbox" | "knowledge">("inbox");
  const [submissions, setSubmissions] = useState<ContactSubmission[]>([]);
  const [selected, setSelected] = useState<ContactSubmission | null>(null);
  const [reply, setReply] = useState("");
  const [sending, setSending] = useState(false);
  const [sent, setSent] = useState(false);
  const [aiLoading, setAiLoading] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [saveVendorOpen, setSaveVendorOpen] = useState(false);
  const [saveVendorCity, setSaveVendorCity] = useState("");
  const [saveVendorSaving, setSaveVendorSaving] = useState(false);
  const [saveVendorStatus, setSaveVendorStatus] = useState("");

  const handleSaveVendorContact = async () => {
    if (!selected || !saveVendorCity) return;
    setSaveVendorSaving(true);
    setSaveVendorStatus("");
    try {
      const res = await fetch("/api/admin/vendors/contacts", {
        method: "POST",
        headers: { "Content-Type": "application/json", "x-admin-token": adminToken },
        body: JSON.stringify({ email: selected.email, name: selected.name, city: saveVendorCity }),
      });
      const data = await res.json();
      if (res.ok) {
        setSaveVendorStatus(`Saved as a ${saveVendorCity} vendor contact`);
        setTimeout(() => { setSaveVendorOpen(false); setSaveVendorStatus(""); setSaveVendorCity(""); }, 1200);
      } else {
        setSaveVendorStatus(`Error: ${data.error || "failed"}`);
      }
    } catch (e: any) {
      setSaveVendorStatus(`Error: ${e?.message || "failed"}`);
    }
    setSaveVendorSaving(false);
  };

  const [forwardOpen, setForwardOpen] = useState(false);
  const [forwardTo, setForwardTo] = useState("");
  const [forwardCc, setForwardCc] = useState("");
  const [forwardNote, setForwardNote] = useState("");
  const [forwarding, setForwarding] = useState(false);
  const [forwardStatus, setForwardStatus] = useState("");

  const [backfillOpen, setBackfillOpen] = useState(false);
  const [backfillSender, setBackfillSender] = useState<"admin" | "ai" | "customer">("ai");
  const [backfillBody, setBackfillBody] = useState("");
  const [backfillSaving, setBackfillSaving] = useState(false);
  const [backfillStatus, setBackfillStatus] = useState("");

  const [campaignOpen, setCampaignOpen] = useState(false);
  const [campaignAudience, setCampaignAudience] = useState<"vendors" | "tickets">("vendors");
  const [campaignCities, setCampaignCities] = useState<string[]>([]);
  const [campaignSubject, setCampaignSubject] = useState("");
  const [campaignBody, setCampaignBody] = useState("");
  const [campaignCount, setCampaignCount] = useState<number | null>(null);
  const [campaignCounting, setCampaignCounting] = useState(false);
  const [campaignSending, setCampaignSending] = useState(false);
  const [campaignResult, setCampaignResult] = useState("");
  const [campaignTestEmail, setCampaignTestEmail] = useState("");
  const [campaignTestSending, setCampaignTestSending] = useState(false);
  const [campaignTestResult, setCampaignTestResult] = useState("");

  const sendCampaignTest = async () => {
    if (!campaignTestEmail.trim() || !campaignSubject.trim() || !campaignBody.trim() || !campaignCities.length) return;
    setCampaignTestSending(true);
    setCampaignTestResult("");
    try {
      const res = await fetch("/api/admin/campaigns/send", {
        method: "POST",
        headers: { "Content-Type": "application/json", "x-admin-token": adminToken },
        body: JSON.stringify({ audience: campaignAudience, cities: campaignCities, subject: campaignSubject, body: campaignBody, testEmail: campaignTestEmail }),
      });
      const data = await res.json();
      setCampaignTestResult(res.ok ? `Sent to ${campaignTestEmail}` : `Error: ${data.error || "failed"}`);
    } catch (e: any) {
      setCampaignTestResult(`Error: ${e?.message || "failed"}`);
    }
    setCampaignTestSending(false);
  };

  const toggleCampaignCity = (city: string) => {
    setCampaignCount(null);
    setCampaignCities(prev => prev.includes(city) ? prev.filter(c => c !== city) : [...prev, city]);
  };

  const previewCampaignAudience = async () => {
    if (!campaignCities.length) return;
    setCampaignCounting(true);
    setCampaignResult("");
    try {
      const res = await fetch("/api/admin/campaigns/recipients", {
        method: "POST",
        headers: { "Content-Type": "application/json", "x-admin-token": adminToken },
        body: JSON.stringify({ audience: campaignAudience, cities: campaignCities }),
      });
      const data = await res.json();
      if (res.ok) setCampaignCount(data.count);
      else setCampaignResult(`Error: ${data.error || "failed"}`);
    } catch (e: any) {
      setCampaignResult(`Error: ${e?.message || "failed"}`);
    }
    setCampaignCounting(false);
  };

  const sendCampaign = async () => {
    if (!campaignCities.length || !campaignSubject.trim() || !campaignBody.trim()) return;
    const audienceLabel = campaignAudience === "vendors" ? "vendors" : "ticket holders";
    if (!confirm(`Send this email to all ${audienceLabel} for ${campaignCities.join(", ")}${campaignCount != null ? ` (${campaignCount} people)` : ""}?`)) return;
    setCampaignSending(true);
    setCampaignResult("");
    try {
      const res = await fetch("/api/admin/campaigns/send", {
        method: "POST",
        headers: { "Content-Type": "application/json", "x-admin-token": adminToken },
        body: JSON.stringify({ audience: campaignAudience, cities: campaignCities, subject: campaignSubject, body: campaignBody }),
      });
      const data = await res.json();
      if (res.ok) {
        setCampaignResult(`Sent ${data.sent} of ${data.total} email${data.total === 1 ? "" : "s"}${data.failed?.length ? ` — ${data.failed.length} failed` : ""}.`);
        setCampaignSubject("");
        setCampaignBody("");
        setCampaignCount(null);
      } else {
        setCampaignResult(`Error: ${data.error || "failed"}`);
      }
    } catch (e: any) {
      setCampaignResult(`Error: ${e?.message || "failed"}`);
    }
    setCampaignSending(false);
  };

  const [abandonedOpen, setAbandonedOpen] = useState(false);
  const [abandonedGroups, setAbandonedGroups] = useState<{ eventSlug: string; city: string; count: number }[]>([]);
  const [abandonedLoading, setAbandonedLoading] = useState(false);
  const [sendingSlug, setSendingSlug] = useState<string | null>(null);
  const [abandonedResult, setAbandonedResult] = useState("");

  const loadAbandoned = async () => {
    setAbandonedLoading(true);
    setAbandonedResult("");
    try {
      const res = await fetch("/api/admin/abandoned-checkouts", { headers: { "x-admin-token": adminToken } });
      const data = await res.json();
      setAbandonedGroups(res.ok ? data.groups || [] : []);
      if (!res.ok) setAbandonedResult(`Error: ${data.error || "failed to load"}`);
    } catch (e: any) {
      setAbandonedResult(`Error: ${e?.message || "failed to load"}`);
    }
    setAbandonedLoading(false);
  };

  const sendAbandonedRecovery = async (eventSlug: string | null) => {
    const label = eventSlug ? abandonedGroups.find(g => g.eventSlug === eventSlug)?.city || eventSlug : "all cities";
    if (!confirm(`Send the "your order wasn't completed" email to everyone with an abandoned checkout for ${label}?`)) return;
    setSendingSlug(eventSlug || "all");
    setAbandonedResult("");
    try {
      const res = await fetch("/api/admin/abandoned-checkouts/send", {
        method: "POST",
        headers: { "Content-Type": "application/json", "x-admin-token": adminToken },
        body: JSON.stringify({ eventSlug: eventSlug || undefined }),
      });
      const data = await res.json();
      if (res.ok) {
        setAbandonedResult(`Sent ${data.sent} of ${data.total} email${data.total === 1 ? "" : "s"} across ${data.groups} cit${data.groups === 1 ? "y" : "ies"}${data.failed ? ` — ${data.failed} failed` : ""}.`);
        loadAbandoned();
      } else {
        setAbandonedResult(`Error: ${data.error || "failed to send"}`);
      }
    } catch (e: any) {
      setAbandonedResult(`Error: ${e?.message || "failed to send"}`);
    }
    setSendingSlug(null);
  };

  const handleBackfillReply = async () => {
    if (!selected || !backfillBody.trim()) return;
    setBackfillSaving(true); setBackfillStatus("");
    try {
      const res = await fetch("/api/admin/contact/add-reply", {
        method: "POST",
        headers: { "Content-Type": "application/json", "x-admin-token": adminToken },
        body: JSON.stringify({ submissionId: selected.id, sent_by: backfillSender, body: backfillBody }),
      });
      const data = await res.json();
      if (res.ok && data.reply) {
        const newReply = data.reply as ContactReply;
        const append = (s: ContactSubmission | null) => s ? ({ ...s, replies: [...(s.replies || []), newReply] } as ContactSubmission) : s;
        setSubmissions(prev => prev.map(s => s.id === selected.id ? append(s) as ContactSubmission : s));
        setSelected(s => append(s));
        setBackfillBody("");
        setBackfillStatus("Added to thread");
        setTimeout(() => { setBackfillOpen(false); setBackfillStatus(""); }, 900);
      } else {
        setBackfillStatus(`Error: ${data.error || "failed"}`);
      }
    } catch (e: any) { setBackfillStatus(`Error: ${e?.message || "failed"}`); }
    setBackfillSaving(false);
  };

  const handleForward = async () => {
    if (!selected || !forwardTo.trim()) return;
    setForwarding(true); setForwardStatus("");
    try {
      const res = await fetch("/api/admin/contact/forward", {
        method: "POST",
        headers: { "Content-Type": "application/json", "x-admin-token": adminToken },
        body: JSON.stringify({ id: selected.id, to: forwardTo, note: forwardNote, cc: forwardCc }),
      });
      const data = await res.json();
      if (res.ok) {
        setForwardStatus("Forwarded");
        setTimeout(() => { setForwardOpen(false); setForwardTo(""); setForwardCc(""); setForwardNote(""); setForwardStatus(""); }, 900);
      } else setForwardStatus(`Error: ${data.error || "failed"}`);
    } catch (e: any) { setForwardStatus(`Error: ${e?.message || "failed"}`); }
    setForwarding(false);
  };

  const loadSubmissions = useCallback(async (): Promise<ContactSubmission[]> => {
    const res = await fetch("/api/admin/contact", { headers: { "x-admin-token": adminToken } });
    if (!res.ok) return [];
    const json = await res.json();
    const fresh = json.submissions || [];
    setSubmissions(fresh);
    return fresh;
  }, [adminToken]);

  useEffect(() => { if (adminToken) loadSubmissions(); }, [adminToken, loadSubmissions]);

  // Opening a thread refetches from the server rather than trusting the
  // list snapshot from whenever the Inbox tab first loaded — otherwise any
  // replies/emails that arrived since then (customer replies, AI auto-replies)
  // silently wouldn't show until a full page reload.
  const openSubmission = async (s: ContactSubmission) => {
    setSelected(s);
    setReply("");
    setSent(false);
    const fresh = await loadSubmissions();
    const updated = fresh.find(f => f.id === s.id);
    if (updated) setSelected(updated);
  };

  const handleDelete = async (id: string) => {
    if (!confirm("Delete this message?")) return;
    setDeleting(true);
    try {
      await fetch("/api/admin/contact", {
        method: "DELETE",
        headers: { "Content-Type": "application/json", "x-admin-token": adminToken },
        body: JSON.stringify({ id }),
      });
      setSubmissions(prev => prev.filter(s => s.id !== id));
      if (selected?.id === id) setSelected(null);
    } catch { /* ignore */ }
    setDeleting(false);
  };

  const [closing, setClosing] = useState(false);
  const handleToggleClose = async (id: string, currentStatus: string) => {
    const nextStatus = currentStatus === "closed" ? "new" : "closed";
    setClosing(true);
    try {
      const res = await fetch("/api/admin/contact", {
        method: "PATCH",
        headers: { "Content-Type": "application/json", "x-admin-token": adminToken },
        body: JSON.stringify({ id, status: nextStatus }),
      });
      if (res.ok) {
        setSubmissions(prev => prev.map(s => s.id === id ? { ...s, status: nextStatus } : s));
        setSelected(s => s && s.id === id ? { ...s, status: nextStatus } as ContactSubmission : s);
      }
    } catch { /* ignore */ }
    setClosing(false);
  };

  const inbox = INBOXES.find(i => i.id === activeInbox) || INBOXES[0];
  // Closed threads sink to the bottom, everything else keeps its existing order.
  const filtered = submissions
    .filter(s => (s.inbox || "Support") === activeInbox)
    .slice()
    .sort((a, b) => (a.status === "closed" ? 1 : 0) - (b.status === "closed" ? 1 : 0));
  const unread = (id: string) => submissions.filter(s => (s.inbox || "Support") === id && (s.status === "new" || s.status === "needs-review")).length;

  const handleSendReply = async () => {
    if (!selected || !reply.trim()) return;
    setSending(true);
    try {
      const res = await fetch("/api/admin/contact", {
        method: "POST",
        headers: { "Content-Type": "application/json", "x-admin-token": adminToken },
        body: JSON.stringify({
          submissionId: selected.id,
          replyTo: selected.email,
          replyToName: selected.name,
          fromEmail: inbox.email,
          subject: `Re: ${selected.subject}`,
          message: reply,
          inbox: activeInbox,
        }),
      });
      if (res.ok) {
        setSent(true);
        const newReply: ContactReply = {
          id: `local-${Date.now()}`,
          submission_id: selected.id,
          direction: "outbound",
          sent_by: "admin",
          from_email: inbox.email,
          from_name: "Admin",
          body: reply,
          created_at: new Date().toISOString(),
        };
        const append = (s: ContactSubmission | null) => s ? ({ ...s, status: "replied", admin_reply: reply, ai_handled: false, replies: [...(s.replies || []), newReply] } as any) : s;
        setSubmissions(prev => prev.map(s => s.id === selected.id ? append(s) as ContactSubmission : s));
        setSelected(s => append(s));
        setTimeout(() => { setSent(false); setReply(""); }, 2500);
      }
    } catch { /* ignore */ }
    setSending(false);
  };

  const suggestReply = async () => {
    if (!selected) return;
    setAiLoading(true);
    try {
      const res = await fetch("/api/admin/ai-reply", {
        method: "POST",
        headers: { "Content-Type": "application/json", "x-admin-token": adminToken },
        body: JSON.stringify({ name: selected.name, email: selected.email, subject: selected.subject, message: selected.message }),
      });
      const data = await res.json();
      if (data.reply) setReply(data.reply);
    } catch { /* ignore */ }
    setAiLoading(false);
  };

  const runAI = async () => {
    if (!selected) return;
    setAiLoading(true);
    try {
      const res = await fetch("/api/ai-inbox", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          submissionId: selected.id,
          name: selected.name,
          email: selected.email,
          subject: selected.subject,
          message: selected.message,
        }),
      });
      const data = await res.json();
      if (data.handled) {
        setSubmissions(prev => prev.map(s => s.id === selected.id ? { ...s, status: "auto-replied", ai_handled: true, admin_reply: data.reply } : s));
        setSelected(s => s ? { ...s, status: "auto-replied", ai_handled: true, admin_reply: data.reply } as any : s);
      } else if (data.escalated) {
        setSubmissions(prev => prev.map(s => s.id === selected.id ? { ...s, status: "needs-review" } : s));
        setSelected(s => s ? { ...s, status: "needs-review" } as any : s);
      }
    } catch { /* ignore */ }
    setAiLoading(false);
  };

  return (
    <div>
      <div className="flex items-center justify-between mb-6">
        <h2 className="font-display text-white text-3xl">INBOX</h2>
        {/* Section tabs */}
        <div className="flex bg-white/[0.04] border border-white/10 rounded-xl p-1">
          {(["inbox", "knowledge"] as const).map(t => (
            <button key={t} onClick={() => setActiveTab(t)}
              className={`px-4 py-1.5 rounded-lg text-sm font-semibold transition-all cursor-pointer capitalize ${activeTab === t ? "bg-yellow-500 text-black" : "text-white/80 hover:text-white/70"}`}>
              {t === "knowledge" ? "Knowledge Base" : "Inbox"}
            </button>
          ))}
        </div>
      </div>

      {activeTab === "knowledge" && <KnowledgeBaseSection adminToken={adminToken} />}
      {activeTab === "inbox" && <>

      {/* Abandoned Checkout Recovery */}
      <div className="bg-white/[0.03] border border-white/10 rounded-2xl p-5 mb-6">
        <button onClick={() => { setAbandonedOpen(o => !o); if (!abandonedOpen && abandonedGroups.length === 0) loadAbandoned(); }}
          className="w-full flex items-center justify-between cursor-pointer">
          <div className="text-left">
            <h3 className="text-white font-bold text-sm flex items-center gap-2">🛒 Abandoned Checkout Recovery</h3>
            <p className="text-white/80 text-xs mt-0.5">Email people whose ticket order never completed — they weren&apos;t charged. Auto-sends every Wednesday at 7pm ET.</p>
          </div>
          <span className="text-white/80 text-lg flex-shrink-0">{abandonedOpen ? "−" : "+"}</span>
        </button>
        {abandonedOpen && (
          <div className="mt-4 pt-4 border-t border-white/5">
            {abandonedLoading ? (
              <p className="text-white/80 text-sm">Loading…</p>
            ) : abandonedGroups.length === 0 ? (
              <p className="text-white/80 text-sm">No abandoned checkouts found in the last 45 days.</p>
            ) : (
              <>
                <div className="space-y-2 mb-4">
                  {abandonedGroups.map(g => (
                    <div key={g.eventSlug} className="flex items-center justify-between bg-white/[0.03] border border-white/5 rounded-xl px-4 py-2.5">
                      <div>
                        <span className="text-white font-semibold text-sm">{g.city}</span>
                        <span className="text-white/80 text-xs ml-2">{g.count} abandoned</span>
                      </div>
                      <button onClick={() => sendAbandonedRecovery(g.eventSlug)} disabled={sendingSlug !== null}
                        className="text-xs font-semibold px-3 py-1.5 rounded-full bg-yellow-500/10 text-yellow-400 border border-yellow-500/25 hover:bg-yellow-500/20 disabled:opacity-50 transition-all cursor-pointer">
                        {sendingSlug === g.eventSlug ? "Sending…" : "Send Now"}
                      </button>
                    </div>
                  ))}
                </div>
                <button onClick={() => sendAbandonedRecovery(null)} disabled={sendingSlug !== null}
                  className="bg-white/5 hover:bg-white/10 border border-white/15 disabled:opacity-60 text-white/70 font-semibold px-4 py-2 rounded-xl text-sm transition-all cursor-pointer">
                  {sendingSlug === "all" ? "Sending…" : "Send to All Cities Now"}
                </button>
              </>
            )}
            {abandonedResult && (
              <p className={`text-xs mt-3 ${abandonedResult.startsWith("Error") ? "text-red-400" : "text-green-400"}`}>{abandonedResult}</p>
            )}
          </div>
        )}
      </div>

      {/* Compose Campaign — email vendors or ticket holders by city */}
      <div className="bg-white/[0.03] border border-white/10 rounded-2xl p-5 mb-6">
        <button onClick={() => setCampaignOpen(o => !o)} className="w-full flex items-center justify-between cursor-pointer">
          <div className="text-left">
            <h3 className="text-white font-bold text-sm flex items-center gap-2">✉️ New Email — Vendors / Ticket Holders by City</h3>
            <p className="text-white/80 text-xs mt-0.5">e.g. tell past vendors applications are open for next year&apos;s event.</p>
          </div>
          <span className="text-white/80 text-lg flex-shrink-0">{campaignOpen ? "−" : "+"}</span>
        </button>
        {campaignOpen && (
          <div className="mt-4 pt-4 border-t border-white/5 space-y-4">
            <div className="flex gap-2">
              {(["vendors", "tickets"] as const).map(a => (
                <button key={a} onClick={() => { setCampaignAudience(a); setCampaignCount(null); }}
                  className={`px-4 py-2 rounded-xl text-sm font-semibold border transition-all cursor-pointer ${campaignAudience === a ? "bg-yellow-500 text-black border-yellow-500" : "bg-white/5 text-white/60 border-white/15 hover:bg-white/10"}`}>
                  {a === "vendors" ? "Vendors" : "Ticket Holders"}
                </button>
              ))}
            </div>

            <div>
              <label className="text-white/80 text-xs uppercase tracking-wider mb-1.5 block">Cities</label>
              <div className="flex flex-wrap gap-2">
                {KNOWN_VENDOR_CITIES.map(city => (
                  <button key={city} onClick={() => toggleCampaignCity(city)}
                    className={`px-3 py-1.5 rounded-full text-xs font-semibold border transition-all cursor-pointer ${campaignCities.includes(city) ? "bg-yellow-500/15 text-yellow-400 border-yellow-500/40" : "bg-white/5 text-white/80 border-white/15 hover:bg-white/10"}`}>
                    {city}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <label className="text-white/80 text-xs uppercase tracking-wider mb-1.5 block">Subject</label>
              <input value={campaignSubject} onChange={e => setCampaignSubject(e.target.value)}
                placeholder={campaignAudience === "vendors" ? "Vendor applications are open!" : "Tickets are on sale!"}
                className="w-full bg-white/5 border border-white/15 focus:border-yellow-500/50 rounded-xl px-4 py-2.5 text-white placeholder-white/25 outline-none text-sm" />
            </div>
            <div>
              <label className="text-white/80 text-xs uppercase tracking-wider mb-1.5 block">Message</label>
              <textarea value={campaignBody} onChange={e => setCampaignBody(e.target.value)} rows={6}
                placeholder="Write your message…"
                className="w-full bg-white/5 border border-white/15 focus:border-yellow-500/50 rounded-xl px-4 py-2.5 text-white placeholder-white/25 outline-none text-sm resize-none" />
            </div>

            <div className="flex items-center gap-2 flex-wrap bg-white/[0.02] border border-white/10 rounded-xl p-3">
              <input value={campaignTestEmail} onChange={e => setCampaignTestEmail(e.target.value)} type="email" placeholder="your@email.com — send yourself a test first"
                className="flex-1 min-w-[200px] bg-white/5 border border-white/15 focus:border-yellow-500/50 rounded-lg px-3 py-2 text-white placeholder-white/25 outline-none text-sm" />
              <button onClick={sendCampaignTest} disabled={!campaignTestEmail.trim() || !campaignCities.length || !campaignSubject.trim() || !campaignBody.trim() || campaignTestSending}
                className="bg-white/5 hover:bg-white/10 border border-white/15 disabled:opacity-50 text-white/70 font-semibold px-4 py-2 rounded-lg text-sm transition-all cursor-pointer whitespace-nowrap">
                {campaignTestSending ? "Sending…" : "Send Test to Me"}
              </button>
              {campaignTestResult && (
                <p className={`w-full text-xs ${campaignTestResult.startsWith("Error") ? "text-red-400" : "text-green-400"}`}>{campaignTestResult}</p>
              )}
            </div>

            <div className="flex items-center gap-3 flex-wrap">
              <button onClick={previewCampaignAudience} disabled={!campaignCities.length || campaignCounting}
                className="bg-white/5 hover:bg-white/10 border border-white/15 disabled:opacity-50 text-white/70 font-semibold px-4 py-2 rounded-xl text-sm transition-all cursor-pointer">
                {campaignCounting ? "Counting…" : "Preview Recipient Count"}
              </button>
              {campaignCount !== null && (
                <span className="text-white text-sm">{campaignCount} recipient{campaignCount !== 1 ? "s" : ""}</span>
              )}
              <button onClick={sendCampaign} disabled={!campaignCities.length || !campaignSubject.trim() || !campaignBody.trim() || campaignSending}
                className="ml-auto bg-yellow-500 hover:bg-yellow-400 disabled:opacity-50 text-black font-bold px-5 py-2.5 rounded-xl text-sm transition-all cursor-pointer">
                {campaignSending ? "Sending…" : "Send Email"}
              </button>
            </div>
            {campaignResult && (
              <p className={`text-xs ${campaignResult.startsWith("Error") ? "text-red-400" : "text-green-400"}`}>{campaignResult}</p>
            )}
          </div>
        )}
      </div>

      {/* Inbox tabs */}
      <div className="grid grid-cols-4 gap-2 mb-6">
        {INBOXES.map(ib => {
          const count = unread(ib.id);
          const total = submissions.filter(s => (s.inbox || "Support") === ib.id).length;
          return (
            <button key={ib.id} onClick={() => { setActiveInbox(ib.id); setSelected(null); setReply(""); }}
              className={`rounded-xl px-3 py-2.5 border text-left transition-all cursor-pointer ${activeInbox === ib.id ? "border-opacity-50" : "border-white/10 bg-white/[0.02] hover:border-white/20"}`}
              style={activeInbox === ib.id ? { borderColor: `${ib.color}60`, background: `${ib.color}10` } : {}}>
              <div className="flex items-center gap-2">
                <span className="text-base">{ib.icon}</span>
                <p className="font-bold text-sm truncate" style={{ color: activeInbox === ib.id ? ib.color : "rgba(255,248,240,0.7)" }}>{ib.label}</p>
                {count > 0 && (
                  <span className="ml-auto text-[10px] font-bold px-1.5 py-0.5 rounded-full bg-red-500 text-white">{count}</span>
                )}
              </div>
              <p className="text-white/80 text-[10px] mt-1">{total} message{total !== 1 ? "s" : ""}</p>
            </button>
          );
        })}
      </div>

      {/* Messages + reply */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        <div className="space-y-2 overflow-y-auto max-h-[500px]">
          {filtered.length === 0 ? (
            <div className="text-center py-10 text-white/80 border border-dashed border-white/10 rounded-2xl">
              <MessageSquare size={28} className="mx-auto mb-2 opacity-30" />
              <p className="text-sm">No {activeInbox.toLowerCase()} messages yet.</p>
            </div>
          ) : filtered.map(s => (
            <button key={s.id} onClick={() => openSubmission(s)}
              className={`w-full text-left bg-white/[0.03] border rounded-2xl px-4 py-3.5 transition-all cursor-pointer ${selected?.id === s.id ? "border-yellow-500/40 bg-yellow-500/5" : s.status === "needs-review" ? "border-orange-500/30 bg-orange-500/5 hover:border-orange-500/50" : "border-white/10 hover:border-white/20"}`}>
              <div className="flex items-center justify-between mb-1">
                <p className="text-white font-semibold text-sm">{s.name}</p>
                <div className="flex items-center gap-1.5">
                  {(s as any).ai_handled === true && s.status === "auto-replied" && (
                    <span className="text-[10px] font-bold px-1.5 py-0.5 rounded-full bg-blue-500/20 border border-blue-500/30 text-blue-400">✨ AI</span>
                  )}
                  <StatusBadge status={s.status} />
                  <button
                    onClick={e => { e.stopPropagation(); handleToggleClose(s.id, s.status); }}
                    disabled={closing}
                    className="p-1 rounded-lg bg-white/5 hover:bg-green-500/20 border border-white/10 hover:border-green-500/30 text-white/80 hover:text-green-400 transition-all cursor-pointer"
                    title={s.status === "closed" ? "Reopen" : "Close"}
                  >
                    <CheckCircle size={11} />
                  </button>
                  <button
                    onClick={e => { e.stopPropagation(); handleDelete(s.id); }}
                    disabled={deleting}
                    className="p-1 rounded-lg bg-red-500/10 hover:bg-red-500/25 border border-red-500/20 text-red-400 transition-all cursor-pointer"
                    title="Delete"
                  >
                    <Trash2 size={11} />
                  </button>
                </div>
              </div>
              <p className="text-white/80 text-xs">{s.subject}</p>
              <p className="text-white/80 text-xs mt-0.5 truncate">{s.message}</p>
              <p className="text-white/80 text-xs mt-1">{new Date(s.created_at).toLocaleDateString()}</p>
            </button>
          ))}
        </div>

        <div className="bg-white/[0.03] border border-white/10 rounded-2xl p-5">
          {selected ? (
            <>
              <div className="mb-4 pb-4 border-b border-white/10">
                <div className="flex items-start justify-between">
                  <p className="text-white font-bold">{selected.name}</p>
                  <div className="flex items-center gap-3">
                    {activeInbox === "Vendors" && (
                      <button onClick={() => { setSaveVendorOpen(o => !o); setSaveVendorStatus(""); }}
                        className="flex items-center gap-1 text-xs text-white/80 hover:text-yellow-400 transition-all cursor-pointer">
                        <Star size={12} /> Save as Vendor
                      </button>
                    )}
                    <button onClick={() => { setForwardOpen(o => !o); setForwardStatus(""); }}
                      className="flex items-center gap-1 text-xs text-white/80 hover:text-yellow-400 transition-all cursor-pointer">
                      <Send size={12} /> Forward
                    </button>
                    <button onClick={() => handleToggleClose(selected.id, selected.status)} disabled={closing}
                      className="flex items-center gap-1 text-xs text-white/80 hover:text-green-400 transition-all cursor-pointer">
                      <CheckCircle size={12} /> {selected.status === "closed" ? "Reopen" : "Close"}
                    </button>
                    <button onClick={() => handleDelete(selected.id)} disabled={deleting}
                      className="flex items-center gap-1 text-xs text-red-400/60 hover:text-red-400 transition-all cursor-pointer">
                      <Trash2 size={12} /> Delete
                    </button>
                  </div>
                </div>
                {saveVendorOpen && (
                  <div className="mt-3 p-3 bg-white/[0.03] border border-white/10 rounded-xl space-y-2">
                    <p className="text-white/80 text-xs">Which city was this about? Adds {selected.email} to that city&apos;s vendor list for future campaigns.</p>
                    <div className="flex flex-wrap gap-2">
                      {KNOWN_VENDOR_CITIES.map(city => (
                        <button key={city} onClick={() => setSaveVendorCity(city)}
                          className={`px-3 py-1.5 rounded-full text-xs font-semibold border transition-all cursor-pointer ${saveVendorCity === city ? "bg-yellow-500/15 text-yellow-400 border-yellow-500/40" : "bg-white/5 text-white/80 border-white/15 hover:bg-white/10"}`}>
                          {city}
                        </button>
                      ))}
                    </div>
                    <div className="flex items-center gap-2">
                      <button onClick={handleSaveVendorContact} disabled={saveVendorSaving || !saveVendorCity}
                        className="px-3 py-1.5 bg-yellow-500 hover:bg-yellow-400 text-black text-xs font-semibold rounded-lg cursor-pointer disabled:opacity-40">
                        {saveVendorSaving ? "Saving…" : "Save"}
                      </button>
                      <button onClick={() => { setSaveVendorOpen(false); setSaveVendorCity(""); }}
                        className="text-xs text-white/80 hover:text-white cursor-pointer">Cancel</button>
                      {saveVendorStatus && <span className={`text-xs ml-auto ${saveVendorStatus.startsWith("Error") ? "text-red-400" : "text-green-400"}`}>{saveVendorStatus}</span>}
                    </div>
                  </div>
                )}
                {forwardOpen && (
                  <div className="mt-3 p-3 bg-white/[0.03] border border-white/10 rounded-xl space-y-2">
                    <input value={forwardTo} onChange={e => setForwardTo(e.target.value)} placeholder="forward to (email, comma-separated)"
                      className="w-full bg-white/5 border border-white/10 rounded-lg px-3 py-2 text-sm text-white placeholder-white/30 focus:outline-none focus:border-yellow-500/40" />
                    <div className="flex items-center gap-2">
                      <input value={forwardCc} onChange={e => setForwardCc(e.target.value)} placeholder="cc (optional, comma-separated)"
                        className="flex-1 bg-white/5 border border-white/10 rounded-lg px-3 py-2 text-sm text-white placeholder-white/30 focus:outline-none focus:border-yellow-500/40" />
                      <button type="button" onClick={() => setForwardCc(cc => {
                        const tre = "tre.santamaria@condadotacos.com";
                        const list = cc.split(",").map(s => s.trim()).filter(Boolean);
                        return list.includes(tre) ? cc : [...list, tre].join(", ");
                      })} className="text-xs text-yellow-400 hover:text-yellow-300 cursor-pointer whitespace-nowrap">+ Tre</button>
                    </div>
                    <textarea value={forwardNote} onChange={e => setForwardNote(e.target.value)} rows={2} placeholder="optional note above the forwarded message"
                      className="w-full bg-white/5 border border-white/10 rounded-lg px-3 py-2 text-sm text-white placeholder-white/30 focus:outline-none focus:border-yellow-500/40 resize-y" />
                    <div className="flex items-center gap-2">
                      <button onClick={handleForward} disabled={forwarding || !forwardTo.trim()}
                        className="px-3 py-1.5 bg-yellow-500 hover:bg-yellow-400 text-black text-xs font-semibold rounded-lg cursor-pointer disabled:opacity-40">
                        {forwarding ? "Sending…" : "Send Forward"}
                      </button>
                      <button onClick={() => { setForwardOpen(false); setForwardTo(""); setForwardNote(""); }}
                        className="text-xs text-white/80 hover:text-white cursor-pointer">Cancel</button>
                      {forwardStatus && <span className="text-xs text-white/60 ml-auto">{forwardStatus}</span>}
                    </div>
                  </div>
                )}
                <p className="text-white/80 text-xs">{selected.email} · {new Date(selected.created_at).toLocaleDateString()}</p>
                <p className="text-sm font-semibold mt-2" style={{ color: inbox.color }}>{selected.subject}</p>
                {(() => {
                  // Unified conversation timeline: initial message + every
                  // reply, sorted newest-first (Gmail-thread style).
                  type TimelineItem = { id: string; sent_by: "customer" | "admin" | "ai"; from_name: string; body: string; created_at: string };
                  const initial: TimelineItem = {
                    id: `initial-${selected.id}`,
                    sent_by: "customer",
                    from_name: selected.name,
                    body: selected.message || "",
                    created_at: selected.created_at,
                  };
                  const extras: TimelineItem[] = (selected.replies || []).map((r) => ({
                    id: r.id,
                    sent_by: r.sent_by,
                    from_name: r.from_name || (r.sent_by === "admin" ? "You" : r.sent_by === "ai" ? "AI Assistant" : selected.name),
                    body: r.body,
                    created_at: r.created_at,
                  }));
                  // Legacy fallback: if no replies[] but admin_reply is set
                  if (!extras.length && selected.admin_reply) {
                    extras.push({ id: `legacy-${selected.id}`, sent_by: "admin", from_name: "You", body: selected.admin_reply, created_at: selected.created_at });
                  }
                  const timeline = [initial, ...extras].sort((a, b) => b.created_at.localeCompare(a.created_at));
                  return (
                    <div className="mt-3 space-y-3">
                      {timeline.map((item, idx) => {
                        const isInitial = item.id === initial.id;
                        const isAI = item.sent_by === "ai";
                        const isAdmin = item.sent_by === "admin";
                        const tone = isAI
                          ? { bg: "bg-blue-900/20", border: "border-blue-500/20", label: "text-blue-400", title: "✨ AI replied" }
                          : isAdmin
                            ? { bg: "bg-green-900/20", border: "border-green-500/20", label: "text-green-400", title: "You replied" }
                            : isInitial
                              ? { bg: "bg-white/[0.05]", border: "border-white/15", label: "text-white/70", title: `${item.from_name} started the thread` }
                              : { bg: "bg-white/[0.03]", border: "border-white/10", label: "text-white/70", title: `${item.from_name} replied` };
                        const isLatest = idx === 0;
                        return (
                          <div key={item.id} className={`p-3 rounded-xl border ${tone.bg} ${tone.border} ${isLatest ? "ring-1 ring-yellow-500/20" : ""}`}>
                            <p className={`text-xs font-semibold mb-1 ${tone.label} flex items-center gap-2 flex-wrap`}>
                              <span>{tone.title}</span>
                              <span className="text-white/80 font-normal">· {new Date(item.created_at).toLocaleString()}</span>
                              {isLatest && <span className="text-[10px] uppercase tracking-widest text-yellow-400/80 bg-yellow-500/10 border border-yellow-500/30 rounded-full px-1.5 py-0.5">Latest</span>}
                            </p>
                            <p className="text-white/80 text-xs whitespace-pre-wrap leading-relaxed">{item.body}</p>
                          </div>
                        );
                      })}
                    </div>
                  );
                })()}
                {/* Add historical / missing reply to thread (paste from Resend or email) */}
                <div className="mt-3">
                  <button onClick={() => { setBackfillOpen(o => !o); setBackfillStatus(""); }}
                    className="text-xs text-white/80 hover:text-yellow-400 cursor-pointer">
                    {backfillOpen ? "− Hide" : "+ Add missing reply to thread"}
                  </button>
                  {backfillOpen && (
                    <div className="mt-2 p-3 rounded-xl border border-white/10 bg-white/[0.03] space-y-2">
                      <p className="text-white/80 text-xs">Paste a reply that was sent but isn't showing in the thread (e.g. from Resend or your sent folder).</p>
                      <div className="flex items-center gap-2">
                        <span className="text-white/80 text-xs">Sent by:</span>
                        {(["ai", "admin", "customer"] as const).map(s => (
                          <button key={s} onClick={() => setBackfillSender(s)}
                            className={`text-xs px-2 py-1 rounded-md border capitalize ${backfillSender === s ? "border-yellow-500/60 text-yellow-400 bg-yellow-500/10" : "border-white/10 text-white/80 hover:text-white"}`}>
                            {s === "ai" ? "✨ AI" : s === "admin" ? "You" : "Customer"}
                          </button>
                        ))}
                      </div>
                      <textarea value={backfillBody} onChange={e => setBackfillBody(e.target.value)} rows={5}
                        placeholder="Paste the reply text…"
                        className="w-full bg-white/5 border border-white/10 rounded-lg px-3 py-2 text-sm text-white placeholder-white/30 focus:outline-none focus:border-yellow-500/40 resize-y" />
                      <div className="flex items-center gap-2">
                        <button onClick={handleBackfillReply} disabled={backfillSaving || !backfillBody.trim()}
                          className="px-3 py-1.5 bg-yellow-500 hover:bg-yellow-400 text-black text-xs font-semibold rounded-lg cursor-pointer disabled:opacity-40">
                          {backfillSaving ? "Saving…" : "Add to Thread"}
                        </button>
                        <button onClick={() => { setBackfillOpen(false); setBackfillBody(""); }} className="text-xs text-white/80 hover:text-white cursor-pointer">Cancel</button>
                        {backfillStatus && <span className="text-xs text-white/60 ml-auto">{backfillStatus}</span>}
                      </div>
                      <p className="text-white/80 text-[10px]">This does not send any email — it only records the reply on the thread.</p>
                    </div>
                  )}
                </div>
                {selected.status === "needs-review" && (
                  <div className="mt-3 p-3 bg-orange-900/20 border border-orange-500/30 rounded-xl">
                    <p className="text-orange-400 text-xs font-semibold">⚠️ AI could not answer — needs your reply</p>
                  </div>
                )}
              </div>
              <div className="flex items-center gap-2 mb-3">
                <span className="text-white/80 text-xs">Replying from:</span>
                <span className="text-xs font-semibold px-2 py-0.5 rounded-full border" style={{ color: inbox.color, borderColor: `${inbox.color}40` }}>
                  {inbox.email}
                </span>
              </div>
              <textarea value={reply} onChange={e => setReply(e.target.value)} rows={5}
                placeholder={`Type your reply to ${selected.name}...`}
                className="w-full bg-white/5 border border-white/15 rounded-xl px-4 py-3 text-white text-sm outline-none focus:border-yellow-500/40 resize-none placeholder-white/30 mb-3" />
              <div className="flex items-center gap-2">
                <button onClick={handleSendReply} disabled={sending || !reply.trim()}
                  className="flex items-center gap-2 bg-yellow-500 hover:bg-yellow-400 disabled:opacity-50 text-black font-bold text-sm px-5 py-2.5 rounded-xl transition-all cursor-pointer">
                  {sending ? "Sending..." : sent ? "✓ Sent!" : <><Send size={13} /> Send Reply</>}
                </button>
                <button onClick={suggestReply} disabled={aiLoading}
                  className="flex items-center gap-2 bg-white/5 hover:bg-white/10 border border-white/15 hover:border-yellow-500/40 text-white/60 hover:text-yellow-400 text-sm px-4 py-2.5 rounded-xl transition-all cursor-pointer">
                  {aiLoading ? (
                    <svg className="animate-spin w-3.5 h-3.5" viewBox="0 0 24 24" fill="none"><circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"/><path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8v8H4z"/></svg>
                  ) : <span>✨</span>}
                  {aiLoading ? "Thinking..." : "AI Suggest"}
                </button>
                {(selected.status === "new" || selected.status === "needs-review") && (
                  <button onClick={runAI} disabled={aiLoading}
                    className="flex items-center gap-2 bg-blue-500/10 hover:bg-blue-500/20 border border-blue-500/30 hover:border-blue-500/50 text-blue-400 text-sm px-4 py-2.5 rounded-xl transition-all cursor-pointer">
                    {aiLoading ? (
                      <svg className="animate-spin w-3.5 h-3.5" viewBox="0 0 24 24" fill="none"><circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"/><path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8v8H4z"/></svg>
                    ) : <span>🤖</span>}
                    {aiLoading ? "Processing..." : "Auto-Handle with AI"}
                  </button>
                )}
              </div>
            </>
          ) : (
            <div className="h-full flex items-center justify-center text-white/80 py-10">
              <p>Select a message to reply</p>
            </div>
          )}
        </div>
      </div>
      </>}
    </div>
  );
}

// ─── Brands Section ───────────────────────────────────────────────────────────

interface BrandEntry { name: string; price_per_bottle: string; }
interface BrandContact {
  id: string;
  contact_name: string;
  contact_email: string;
  contact_phone?: string;
  contact_type: "distributor" | "supplier" | "self_distributed";
  brands: BrandEntry[];
  distributor?: string;
  supplier?: string;
  notes?: string;
  created_at: string;
}
interface BrandInvoice {
  id: string;
  invoice_number: string;
  brand_contact_id: string;
  event_name?: string;
  line_items: { description: string; quantity: number; unit_price: number; total: number }[];
  total: number;
  status: string;
  stripe_payment_link_url?: string;
  due_date?: string;
  created_at: string;
  view_token?: string;
  brand_contacts?: { contact_name: string; contact_email: string };
}

// Shareable invoice page (src/app/invoice/[token]) — the link admins copy to
// text or DM a brand instead of relying only on the invoice email.
const invoiceShareUrl = (inv: BrandInvoice) =>
  inv.view_token ? `${typeof window !== "undefined" ? window.location.origin : "https://www.tequilafestusa.com"}/invoice/${inv.view_token}` : "";

const INVOICE_STATUS_CLS: Record<string, string> = {
  paid: "bg-green-500/15 text-green-400 border-green-500/20",
  sent: "bg-blue-500/15 text-blue-400 border-blue-500/20",
  cancelled: "bg-red-500/15 text-red-400 border-red-500/20",
};

function CopyInvoiceLinkButton({ inv, small = false }: { inv: BrandInvoice; small?: boolean }) {
  const [copied, setCopied] = useState(false);
  const url = invoiceShareUrl(inv);
  if (!url) return null;
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(url);
    } catch {
      window.prompt("Copy this invoice link:", url); // clipboard blocked (e.g. non-HTTPS or permissions)
      return;
    }
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };
  return (
    <button onClick={copy} title={url}
      className={`${small ? "text-[11px] px-2 py-1" : "text-xs px-3 py-1.5"} border border-white/15 text-white/80 hover:text-white hover:border-white/30 rounded-lg transition-all cursor-pointer whitespace-nowrap`}>
      {copied ? "✓ Link copied" : "Copy invoice link"}
    </button>
  );
}

const CONTACT_TYPES = [
  { value: "distributor", label: "Distributor" },
  { value: "supplier", label: "Supplier" },
  { value: "self_distributed", label: "Self Distributed" },
];

const BLANK_BRAND: BrandEntry = { name: "", price_per_bottle: "" };
const BLANK_CONTACT = { contact_name: "", contact_email: "", contact_phone: "", contact_type: "self_distributed" as const, brands: [{ ...BLANK_BRAND }], distributor: "", supplier: "", notes: "" };
const BLANK_LINE_ITEM = { description: "", quantity: 1, unit_price: 0, total: 0 };

interface BrandOrder {
  id: string;
  order_number: string;
  brand_name: string;
  contact_name: string;
  contact_email: string;
  contact_phone?: string;
  tier: string;
  cities: string[];
  amount: number;
  status: string;
  created_at: string;
  paid_at?: string;
  brand_contact_id?: string;
  stripe_session_id?: string;
  stripe_payment_intent_id?: string;
}

const CITY_LABELS_BRAND: Record<string, string> = {
  cleveland: "Cleveland, OH",
  cincinnati: "Cincinnati, OH",
  columbus: "Columbus, OH",
  phoenix: "Phoenix, AZ",
};

function BrandsSection({ adminToken }: { adminToken: string }) {
  const headers = { "x-admin-token": adminToken };
  const [view, setView] = useState<"inbox" | "orders" | "contacts" | "invoices">("inbox");
  const [orders, setOrders] = useState<BrandOrder[]>([]);
  const [loadingOrders, setLoadingOrders] = useState(false);

  const fetchOrders = useCallback(async () => {
    setLoadingOrders(true);
    const res = await fetch("/api/admin/brand-orders", { headers });
    if (res.ok) setOrders((await res.json()).orders || []);
    setLoadingOrders(false);
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  // ── Contacts state
  const [contacts, setContacts] = useState<BrandContact[]>([]);
  const [loadingContacts, setLoadingContacts] = useState(true);
  const [editContact, setEditContact] = useState<BrandContact | null>(null);
  const [showAddContact, setShowAddContact] = useState(false);
  const [contactForm, setContactForm] = useState({ ...BLANK_CONTACT });
  const [savingContact, setSavingContact] = useState(false);
  const [contactSearch, setContactSearch] = useState("");

  // ── Invoice state
  const [invoices, setInvoices] = useState<BrandInvoice[]>([]);
  const [loadingInvoices, setLoadingInvoices] = useState(false);
  const [showNewInvoice, setShowNewInvoice] = useState(false);
  const [invoiceForm, setInvoiceForm] = useState({ brand_contact_id: "", event_name: "", due_date: "", notes: "", line_items: [{ ...BLANK_LINE_ITEM }] });
  const [savingInvoice, setSavingInvoice] = useState(false);

  // ── Invoice payment settings (check/Zelle info shown on every invoice email)
  const [paymentSettingsOpen, setPaymentSettingsOpen] = useState(false);
  const [paymentSettings, setPaymentSettings] = useState({ check_payable_to: "", mailing_address: "", zelle_handle: "", zelle_qr_url: "" });
  const [loadingPaymentSettings, setLoadingPaymentSettings] = useState(false);
  const [savingPaymentSettings, setSavingPaymentSettings] = useState(false);
  const [paymentSettingsStatus, setPaymentSettingsStatus] = useState("");
  const [uploadingQr, setUploadingQr] = useState(false);

  const fetchPaymentSettings = useCallback(async () => {
    setLoadingPaymentSettings(true);
    const res = await fetch("/api/admin/invoice-settings", { headers });
    if (res.ok) {
      const data = (await res.json()).settings;
      if (data) setPaymentSettings({
        check_payable_to: data.check_payable_to || "",
        mailing_address: data.mailing_address || "",
        zelle_handle: data.zelle_handle || "",
        zelle_qr_url: data.zelle_qr_url || "",
      });
    }
    setLoadingPaymentSettings(false);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [adminToken]);

  const savePaymentSettings = async () => {
    setSavingPaymentSettings(true);
    setPaymentSettingsStatus("");
    try {
      const res = await fetch("/api/admin/invoice-settings", {
        method: "PATCH",
        headers: { ...headers, "Content-Type": "application/json" },
        body: JSON.stringify(paymentSettings),
      });
      if (res.ok) {
        setPaymentSettingsStatus("Saved");
        setTimeout(() => setPaymentSettingsStatus(""), 2000);
      } else {
        const d = await res.json();
        setPaymentSettingsStatus(`Error: ${d.error || "failed"}`);
      }
    } catch (e: any) {
      setPaymentSettingsStatus(`Error: ${e?.message || "failed"}`);
    }
    setSavingPaymentSettings(false);
  };

  const uploadZelleQr = async (file: File) => {
    setUploadingQr(true);
    try {
      const fd = new FormData();
      fd.set("file", file);
      const res = await fetch("/api/admin/invoice-settings/upload-qr", { method: "POST", headers, body: fd });
      const data = await res.json();
      if (res.ok) setPaymentSettings(s => ({ ...s, zelle_qr_url: data.url }));
      else alert(`Error: ${data.error || "failed to upload"}`);
    } catch (e: any) {
      alert(`Error: ${e?.message || "failed to upload"}`);
    }
    setUploadingQr(false);
  };

  // ── Inbox state (brands inbox)
  const [brandMessages, setBrandMessages] = useState<ContactSubmission[]>([]);
  const [loadingInbox, setLoadingInbox] = useState(false);
  const [selectedMsg, setSelectedMsg] = useState<ContactSubmission | null>(null);
  const [reply, setReply] = useState("");
  const [sending, setSending] = useState(false);
  const [bForwardOpen, setBForwardOpen] = useState(false);
  const [bForwardTo, setBForwardTo] = useState("");
  const [bForwardCc, setBForwardCc] = useState("");
  const [bForwardNote, setBForwardNote] = useState("");
  const [bForwarding, setBForwarding] = useState(false);
  const [bForwardStatus, setBForwardStatus] = useState("");

  const [bBackfillOpen, setBBackfillOpen] = useState(false);
  const [bBackfillSender, setBBackfillSender] = useState<"admin" | "ai" | "customer">("admin");
  const [bBackfillBody, setBBackfillBody] = useState("");
  const [bBackfillSaving, setBBackfillSaving] = useState(false);
  const [bBackfillStatus, setBBackfillStatus] = useState("");

  const handleBackfillBrandReply = async () => {
    if (!selectedMsg || !bBackfillBody.trim()) return;
    setBBackfillSaving(true); setBBackfillStatus("");
    try {
      const res = await fetch("/api/admin/contact/add-reply", {
        method: "POST",
        headers: { ...headers, "Content-Type": "application/json" },
        body: JSON.stringify({ submissionId: selectedMsg.id, sent_by: bBackfillSender, body: bBackfillBody }),
      });
      const data = await res.json();
      if (res.ok && data.reply) {
        const newReply = data.reply as ContactReply;
        const append = (s: ContactSubmission | null) => s ? ({ ...s, replies: [...(s.replies || []), newReply] } as ContactSubmission) : s;
        setBrandMessages(prev => prev.map(m => m.id === selectedMsg.id ? append(m) as ContactSubmission : m));
        setSelectedMsg(m => append(m));
        setBBackfillBody("");
        setBBackfillStatus("Added to thread");
        setTimeout(() => { setBBackfillOpen(false); setBBackfillStatus(""); }, 900);
      } else {
        setBBackfillStatus(`Error: ${data.error || "failed"}`);
      }
    } catch (e: any) { setBBackfillStatus(`Error: ${e?.message || "failed"}`); }
    setBBackfillSaving(false);
  };

  const deleteBrandMsg = async (id: string) => {
    if (!confirm("Delete this message?")) return;
    await fetch("/api/admin/contact", {
      method: "DELETE",
      headers: { ...headers, "Content-Type": "application/json" },
      body: JSON.stringify({ id }),
    });
    setBrandMessages(prev => prev.filter(m => m.id !== id));
    if (selectedMsg?.id === id) setSelectedMsg(null);
  };

  const forwardBrandMsg = async () => {
    if (!selectedMsg || !bForwardTo.trim()) return;
    setBForwarding(true); setBForwardStatus("");
    try {
      const res = await fetch("/api/admin/contact/forward", {
        method: "POST",
        headers: { ...headers, "Content-Type": "application/json" },
        body: JSON.stringify({ id: selectedMsg.id, to: bForwardTo, note: bForwardNote, cc: bForwardCc }),
      });
      const data = await res.json();
      if (res.ok) {
        setBForwardStatus("Forwarded");
        setTimeout(() => { setBForwardOpen(false); setBForwardTo(""); setBForwardCc(""); setBForwardNote(""); setBForwardStatus(""); }, 900);
      } else setBForwardStatus(`Error: ${data.error || "failed"}`);
    } catch (e: any) { setBForwardStatus(`Error: ${e?.message || "failed"}`); }
    setBForwarding(false);
  };

  // ── Compose (broadcast) state
  const [showCompose, setShowCompose] = useState(false);
  const [composeSubject, setComposeSubject] = useState("");
  const [composeMessage, setComposeMessage] = useState("");
  const [composeCc, setComposeCc] = useState("");
  const [composeSelected, setComposeSelected] = useState<Set<string>>(new Set());
  const [composeSending, setComposeSending] = useState(false);
  const [composeStatus, setComposeStatus] = useState<string>("");
  const [composeSearch, setComposeSearch] = useState("");

  const composeRecipients = contacts.filter(c => c.contact_email);
  const composeFiltered = composeRecipients.filter(c =>
    !composeSearch ||
    c.contact_name.toLowerCase().includes(composeSearch.toLowerCase()) ||
    c.contact_email.toLowerCase().includes(composeSearch.toLowerCase()) ||
    c.brands.some(b => b.name.toLowerCase().includes(composeSearch.toLowerCase()))
  );
  const allSelected = composeRecipients.length > 0 && composeSelected.size === composeRecipients.length;
  const toggleAllRecipients = () => {
    if (allSelected) setComposeSelected(new Set());
    else setComposeSelected(new Set(composeRecipients.map(c => c.id)));
  };
  const toggleRecipient = (id: string) => {
    setComposeSelected(prev => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id); else next.add(id);
      return next;
    });
  };
  const openCompose = () => {
    setComposeSubject(""); setComposeMessage(""); setComposeCc(""); setComposeSelected(new Set()); setComposeStatus(""); setComposeSearch("");
    setShowCompose(true);
  };
  const sendBroadcast = async () => {
    const emails = composeRecipients.filter(c => composeSelected.has(c.id)).map(c => c.contact_email);
    if (!emails.length || !composeSubject.trim() || !composeMessage.trim()) return;
    setComposeSending(true); setComposeStatus("");
    try {
      const res = await fetch("/api/admin/brands/broadcast", {
        method: "POST",
        headers: { ...headers, "Content-Type": "application/json" },
        body: JSON.stringify({ recipients: emails, subject: composeSubject, message: composeMessage, cc: composeCc }),
      });
      const data = await res.json();
      if (res.ok) {
        setComposeStatus(`Sent ${data.sent}${data.failed ? ` · ${data.failed} failed` : ""}`);
        if (!data.failed) setTimeout(() => setShowCompose(false), 900);
      } else {
        setComposeStatus(`Error: ${data.error || "send failed"}`);
      }
    } catch (e: any) {
      setComposeStatus(`Error: ${e?.message || "send failed"}`);
    }
    setComposeSending(false);
  };

  const fetchContacts = useCallback(async () => {
    setLoadingContacts(true);
    const res = await fetch("/api/admin/brands", { headers });
    if (res.ok) setContacts((await res.json()).contacts || []);
    setLoadingContacts(false);
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const fetchInvoices = useCallback(async () => {
    setLoadingInvoices(true);
    const res = await fetch("/api/admin/brands/invoices", { headers });
    if (res.ok) setInvoices((await res.json()).invoices || []);
    setLoadingInvoices(false);
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const fetchInbox = useCallback(async () => {
    setLoadingInbox(true);
    const res = await fetch("/api/admin/contact", { headers });
    if (res.ok) {
      const data = await res.json();
      // Sort by most recent activity (last reply, falling back to created_at)
      // so a thread that was just replied to bubbles to the top.
      const lastActivity = (s: ContactSubmission) => {
        const lastReply = (s.replies || []).reduce<string>((acc, r) => r.created_at > acc ? r.created_at : acc, "");
        return lastReply || s.created_at;
      };
      const filtered = (data.submissions || [])
        .filter((s: ContactSubmission) => s.inbox === "Brands")
        .sort((a: ContactSubmission, b: ContactSubmission) => lastActivity(b).localeCompare(lastActivity(a)));
      setBrandMessages(filtered);
    }
    setLoadingInbox(false);
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => { fetchContacts(); }, [fetchContacts]);
  useEffect(() => { fetchOrders(); }, [fetchOrders]); // load up-front so Contacts cards can show each contact's orders
  // Invoices load on every tab (not just Invoices) so Contacts cards can show each contact's invoices.
  useEffect(() => { fetchInvoices(); if (view === "invoices") fetchPaymentSettings(); }, [view, fetchInvoices, fetchPaymentSettings]);
  useEffect(() => { if (view === "inbox") fetchInbox(); }, [view, fetchInbox]);

  const openAdd = () => { setContactForm({ ...BLANK_CONTACT, brands: [{ ...BLANK_BRAND }] }); setEditContact(null); setShowAddContact(true); };
  const openEdit = (c: BrandContact) => { setEditContact(c); setContactForm({ contact_name: c.contact_name, contact_email: c.contact_email, contact_phone: c.contact_phone || "", contact_type: c.contact_type as typeof BLANK_CONTACT.contact_type, brands: c.brands.length ? c.brands : [{ ...BLANK_BRAND }], distributor: c.distributor || "", supplier: c.supplier || "", notes: c.notes || "" }); setShowAddContact(true); };

  const saveContact = async () => {
    setSavingContact(true);
    const payload = { ...contactForm, brands: contactForm.brands.filter(b => b.name.trim()) };
    const url = editContact ? `/api/admin/brands` : `/api/admin/brands`;
    const method = editContact ? "PATCH" : "POST";
    const body = editContact ? { id: editContact.id, ...payload } : payload;
    const res = await fetch(url, { method, headers: { ...headers, "Content-Type": "application/json" }, body: JSON.stringify(body) });
    if (res.ok) { await fetchContacts(); setShowAddContact(false); }
    setSavingContact(false);
  };

  const deleteContact = async (id: string) => {
    if (!confirm("Delete this brand contact?")) return;
    await fetch("/api/admin/brands", { method: "DELETE", headers: { ...headers, "Content-Type": "application/json" }, body: JSON.stringify({ id }) });
    fetchContacts();
  };

  const addBrandRow = () => setContactForm(f => ({ ...f, brands: [...f.brands, { ...BLANK_BRAND }] }));
  const removeBrandRow = (i: number) => setContactForm(f => ({ ...f, brands: f.brands.filter((_, idx) => idx !== i) }));
  const updateBrand = (i: number, field: keyof BrandEntry, val: string) => setContactForm(f => ({ ...f, brands: f.brands.map((b, idx) => idx === i ? { ...b, [field]: val } : b) }));

  const addLineItem = () => setInvoiceForm(f => ({ ...f, line_items: [...f.line_items, { ...BLANK_LINE_ITEM }] }));
  const removeLineItem = (i: number) => setInvoiceForm(f => ({ ...f, line_items: f.line_items.filter((_, idx) => idx !== i) }));
  const updateLineItem = (i: number, field: string, val: string | number) => {
    setInvoiceForm(f => {
      const items = f.line_items.map((item, idx) => {
        if (idx !== i) return item;
        const updated = { ...item, [field]: val };
        updated.total = updated.quantity * updated.unit_price;
        return updated;
      });
      return { ...f, line_items: items };
    });
  };

  // Package picker: adds one line per chosen city at that tier's price.
  const [invPkgTier, setInvPkgTier] = useState("");
  const [invPkgCities, setInvPkgCities] = useState<string[]>([]);
  const [invPkgBrand, setInvPkgBrand] = useState("");
  const invContactBrands = (contacts.find(c => c.id === invoiceForm.brand_contact_id)?.brands || []).map(b => b.name.trim()).filter(Boolean);
  const addPackageLines = () => {
    const price = BRAND_TIER_PRICES[invPkgTier];
    if (!price || !invPkgCities.length) return;
    // A contact can represent several brands, so each line names the brand it's for.
    const brand = invPkgBrand || (invContactBrands.length === 1 ? invContactBrands[0] : "");
    const newLines = invPkgCities.map(c => ({ description: `${brand ? `${brand} — ` : ""}${invPkgTier} Brand Package — ${BRAND_CITY_LABELS[c]}`, quantity: 1, unit_price: price, total: price }));
    setInvoiceForm(f => ({
      ...f,
      // Replace the untouched blank starter line instead of leaving it above the package lines.
      line_items: [...f.line_items.filter(li => li.description.trim() || li.unit_price), ...newLines],
    }));
    setInvPkgTier("");
    setInvPkgCities([]);
  };

  // The invoice's event label (email subject/heading, Stripe product name) now
  // comes from the cities on its lines instead of a free-text Event field.
  const invoiceEventName = (items: { description: string }[]) =>
    Object.values(BRAND_CITY_LABELS)
      .filter(label => items.some(li => li.description.includes(label)))
      .map(label => label.split(",")[0])
      .join(", ")
      .replace(/, ([^,]*)$/, " and $1");

  const saveInvoice = async () => {
    setSavingInvoice(true);
    const res = await fetch("/api/admin/brands/invoices", { method: "POST", headers: { ...headers, "Content-Type": "application/json" }, body: JSON.stringify({ ...invoiceForm, event_name: invoiceEventName(invoiceForm.line_items) || undefined }) });
    if (res.ok) { await fetchInvoices(); setShowNewInvoice(false); setInvoiceForm({ brand_contact_id: "", event_name: "", due_date: "", notes: "", line_items: [{ ...BLANK_LINE_ITEM }] }); }
    setSavingInvoice(false);
  };

  const sendReply = async () => {
    if (!selectedMsg || !reply.trim()) return;
    setSending(true);
    try {
      const res = await fetch("/api/admin/contact", {
        method: "POST",
        headers: { ...headers, "Content-Type": "application/json" },
        body: JSON.stringify({
          submissionId: selectedMsg.id,
          replyTo: selectedMsg.email,
          replyToName: selectedMsg.name,
          subject: `Re: ${selectedMsg.subject}`,
          message: reply,
          inbox: "Brands",
        }),
      });
      if (res.ok) {
        const replyText = reply;
        const newReply: ContactReply = {
          id: `local-${Date.now()}`,
          submission_id: selectedMsg.id,
          direction: "outbound",
          sent_by: "admin",
          from_email: "brands@mail.tequilafestusa.com",
          from_name: "Admin",
          body: replyText,
          created_at: new Date().toISOString(),
        };
        const append = (s: ContactSubmission | null) => s ? ({ ...s, status: "replied", admin_reply: replyText, ai_handled: false, replies: [...(s.replies || []), newReply] } as any) : s;
        setBrandMessages(prev => prev.map(m => m.id === selectedMsg.id ? append(m) as ContactSubmission : m));
        setSelectedMsg(m => append(m));
        setReply("");
      }
    } catch { /* ignore */ }
    setSending(false);
  };

  const invoiceTotal = invoiceForm.line_items.reduce((s, i) => s + i.total, 0);
  const filteredContacts = contacts.filter(c => !contactSearch || c.contact_name.toLowerCase().includes(contactSearch.toLowerCase()) || c.contact_email.toLowerCase().includes(contactSearch.toLowerCase()) || c.brands.some(b => b.name.toLowerCase().includes(contactSearch.toLowerCase())));

  const inputCls = "w-full bg-white/5 border border-white/10 rounded-lg px-3 py-2 text-sm text-white placeholder-white/30 focus:outline-none focus:border-yellow-500/50";
  const labelCls = "block text-xs text-white/80 uppercase tracking-wider mb-1";

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-2xl font-display text-white">Brands</h2>
          <p className="text-white/80 text-sm mt-0.5">Tequila brand contacts, invoicing & inbox</p>
        </div>
        <div className="flex gap-2">
          {(["inbox", "orders", "contacts", "invoices"] as const).map(v => (
            <button key={v} onClick={() => setView(v)}
              className={`px-4 py-2 rounded-xl text-sm font-semibold transition-all cursor-pointer capitalize ${view === v ? "bg-yellow-500 text-black" : "text-white/80 hover:text-white border border-white/10"}`}>
              {v}
              {v === "inbox" && brandMessages.length > 0 && <span className="ml-2 bg-red-500 text-white text-xs rounded-full px-1.5 py-0.5">{brandMessages.filter(m => m.status === "new").length || ""}</span>}
            </button>
          ))}
        </div>
      </div>

      {/* ── CONTACTS ── */}
      {view === "contacts" && (
        <div className="space-y-4">
          <div className="flex gap-3">
            <div className="relative flex-1">
              <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-white/80" />
              <input value={contactSearch} onChange={e => setContactSearch(e.target.value)} placeholder="Search brands or contacts…" className="w-full pl-9 pr-3 py-2 bg-white/5 border border-white/10 rounded-xl text-sm text-white placeholder-white/30 focus:outline-none focus:border-yellow-500/40" />
            </div>
            <button onClick={openAdd} className="flex items-center gap-2 px-4 py-2 bg-yellow-500 hover:bg-yellow-400 text-black text-sm font-semibold rounded-xl transition-all cursor-pointer">
              <Plus size={15} /> Add Brand
            </button>
          </div>

          {loadingContacts ? (
            <div className="text-white/80 text-sm py-10 text-center">Loading…</div>
          ) : filteredContacts.length === 0 ? (
            <div className="text-white/80 text-sm py-10 text-center">No brand contacts yet.</div>
          ) : (
            <div className="grid gap-3">
              {filteredContacts.map(c => (
                <div key={c.id} className="bg-white/[0.03] border border-white/10 rounded-2xl p-5">
                  <div className="flex items-start justify-between gap-4">
                    <div className="min-w-0">
                      <div className="flex items-center gap-3 flex-wrap">
                        <p className="font-semibold text-white">{c.contact_name}</p>
                        <span className="text-xs bg-yellow-500/15 text-yellow-400 border border-yellow-500/20 rounded-full px-2 py-0.5 capitalize">{CONTACT_TYPES.find(t => t.value === c.contact_type)?.label}</span>
                      </div>
                      <p className="text-white/80 text-sm mt-0.5">{c.contact_email}{c.contact_phone ? ` · ${c.contact_phone}` : ""}</p>
                      {(c.distributor || c.supplier) && (
                        <p className="text-white/80 text-xs mt-1">{c.distributor ? `Distributor: ${c.distributor}` : ""}{c.distributor && c.supplier ? " · " : ""}{c.supplier ? `Supplier: ${c.supplier}` : ""}</p>
                      )}
                    </div>
                    <div className="flex items-center gap-2 flex-shrink-0">
                      <button onClick={() => { setShowNewInvoice(true); setView("invoices"); setInvoiceForm(f => ({ ...f, brand_contact_id: c.id })); }}
                        className="text-xs border border-white/10 text-white/80 hover:text-yellow-400 hover:border-yellow-500/30 px-3 py-1.5 rounded-lg transition-all cursor-pointer">
                        + Invoice
                      </button>
                      <button onClick={() => openEdit(c)} className="p-1.5 text-white/80 hover:text-yellow-400 transition-colors cursor-pointer"><Edit2 size={14} /></button>
                      <button onClick={() => deleteContact(c.id)} className="p-1.5 text-white/80 hover:text-red-400 transition-colors cursor-pointer"><Trash2 size={14} /></button>
                    </div>
                  </div>
                  {c.brands.length > 0 && (
                    <div className="mt-4 flex flex-wrap gap-2">
                      {c.brands.map((b, i) => (
                        <div key={i} className="bg-white/5 border border-white/10 rounded-lg px-3 py-1.5 text-sm">
                          <span className="text-white/80 font-medium">{b.name}</span>
                          {b.price_per_bottle && <span className="text-white/80 ml-2">${b.price_per_bottle}/btl</span>}
                        </div>
                      ))}
                    </div>
                  )}
                  {(() => {
                    // Admin-issued invoices (open and paid). Package Orders below
                    // are only the brand's own self-serve purchases.
                    const contactInvoices = invoices.filter(inv => inv.brand_contact_id === c.id);
                    if (!contactInvoices.length) return null;
                    return (
                      <div className="mt-4 pt-4 border-t border-white/10">
                        <p className="text-white/80 text-xs font-semibold uppercase tracking-wider mb-2">Invoices</p>
                        <div className="space-y-2">
                          {contactInvoices.map(inv => (
                            <div key={inv.id} className="bg-black/20 border border-white/5 rounded-xl px-3 py-2.5 flex items-center justify-between gap-3 flex-wrap">
                              <div className="min-w-0">
                                <div className="flex items-center gap-2 flex-wrap">
                                  <span className="font-mono text-yellow-400 text-xs">{inv.invoice_number}</span>
                                  <span className={`text-[10px] rounded-full px-2 py-0.5 border capitalize ${INVOICE_STATUS_CLS[inv.status] || "bg-white/5 text-white/80 border-white/10"}`}>{inv.status === "sent" ? "open" : inv.status}</span>
                                </div>
                                <p className="text-white/80 text-xs mt-1">{inv.event_name ? `${inv.event_name} · ` : ""}{new Date(inv.created_at).toLocaleDateString()}{inv.due_date && inv.status !== "paid" ? ` · due ${inv.due_date}` : ""}</p>
                              </div>
                              <div className="flex items-center gap-3 flex-shrink-0">
                                <p className="font-display text-lg text-white">${Number(inv.total).toFixed(2)}</p>
                                {inv.status !== "cancelled" && <CopyInvoiceLinkButton inv={inv} small />}
                              </div>
                            </div>
                          ))}
                        </div>
                      </div>
                    );
                  })()}
                  {(() => {
                    const contactOrders = orders.filter(o => o.brand_contact_id === c.id || o.contact_email.toLowerCase() === c.contact_email.toLowerCase());
                    if (!contactOrders.length) return null;
                    return (
                      <div className="mt-4 pt-4 border-t border-white/10">
                        <p className="text-white/80 text-xs font-semibold uppercase tracking-wider mb-2">Package Orders</p>
                        <div className="space-y-2">
                          {contactOrders.map(o => (
                            <div key={o.id} className="bg-black/20 border border-white/5 rounded-xl px-3 py-2.5 flex items-center justify-between gap-3 flex-wrap">
                              <div className="min-w-0">
                                <div className="flex items-center gap-2 flex-wrap">
                                  <span className="font-mono text-yellow-400 text-xs">{o.order_number}</span>
                                  <span className={`text-[10px] rounded-full px-2 py-0.5 border capitalize ${o.status === "paid" ? "bg-green-500/15 text-green-400 border-green-500/20" : o.status === "pending" ? "bg-yellow-500/15 text-yellow-400 border-yellow-500/20" : o.status === "refunded" ? "bg-red-500/15 text-red-400 border-red-500/20" : "bg-white/5 text-white/80 border-white/10"}`}>{o.status}</span>
                                  <span className="text-[10px] bg-white/5 border border-white/10 rounded-full px-2 py-0.5 text-white/80">{o.tier}</span>
                                </div>
                                <p className="text-white/80 text-xs mt-1">{(o.cities || []).map(city => CITY_LABELS_BRAND[city] || city).join(", ")} · {new Date(o.created_at).toLocaleDateString()}{o.paid_at ? ` · paid ${new Date(o.paid_at).toLocaleDateString()}` : ""}</p>
                              </div>
                              <div className="flex items-center gap-3 flex-shrink-0">
                                <p className="font-display text-lg text-white">${Number(o.amount).toFixed(2)}</p>
                                {o.stripe_payment_intent_id && (
                                  <a href={`https://dashboard.stripe.com/payments/${o.stripe_payment_intent_id}`} target="_blank" rel="noopener noreferrer"
                                    className="text-[11px] text-yellow-500/70 hover:text-yellow-400 underline underline-offset-2">View in Stripe</a>
                                )}
                              </div>
                            </div>
                          ))}
                        </div>
                      </div>
                    );
                  })()}
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* ── BRAND PACKAGE ORDERS ── */}
      {view === "orders" && (
        <div className="space-y-3">
          {loadingOrders ? <div className="text-white/80 text-sm py-10 text-center">Loading…</div>
            : orders.length === 0 ? <div className="text-white/80 text-sm py-10 text-center">No brand package orders yet.</div>
            : orders.map(o => (
              <div key={o.id} className="bg-white/[0.03] border border-white/10 rounded-2xl p-5 flex items-start justify-between gap-4 flex-wrap">
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-3 flex-wrap">
                    <p className="font-mono text-yellow-400 text-sm">{o.order_number}</p>
                    <span className={`text-xs rounded-full px-2 py-0.5 border capitalize ${o.status === "paid" ? "bg-green-500/15 text-green-400 border-green-500/20" : o.status === "pending" ? "bg-yellow-500/15 text-yellow-400 border-yellow-500/20" : o.status === "refunded" ? "bg-red-500/15 text-red-400 border-red-500/20" : "bg-white/5 text-white/80 border-white/10"}`}>{o.status}</span>
                    <span className="text-xs bg-white/5 border border-white/10 rounded-full px-2 py-0.5 text-white/60">{o.tier}</span>
                  </div>
                  <p className="text-white font-semibold mt-1">{o.brand_name}</p>
                  <p className="text-white/80 text-sm">{o.contact_name} · <a href={`mailto:${o.contact_email}`} className="hover:text-yellow-400">{o.contact_email}</a>{o.contact_phone ? ` · ${o.contact_phone}` : ""}</p>
                  <p className="text-white/80 text-xs mt-1">{(o.cities || []).map(c => CITY_LABELS_BRAND[c] || c).join(", ")}</p>
                  <p className="text-white/80 text-xs mt-1">{new Date(o.created_at).toLocaleString()}{o.paid_at ? ` · paid ${new Date(o.paid_at).toLocaleDateString()}` : ""}</p>
                </div>
                <div className="text-right flex-shrink-0">
                  <p className="font-display text-2xl text-white">${Number(o.amount).toFixed(2)}</p>
                  <p className="text-white/80 text-xs">{(o.cities || []).length} {((o.cities || []).length === 1 ? "city" : "cities")}</p>
                </div>
              </div>
            ))}
        </div>
      )}

      {/* ── INVOICES ── */}
      {view === "invoices" && (
        <div className="space-y-4">
          {/* Payment settings — check/Zelle info shown on every invoice email */}
          <div className="bg-white/[0.03] border border-white/10 rounded-2xl p-5">
            <button onClick={() => setPaymentSettingsOpen(o => !o)} className="w-full flex items-center justify-between cursor-pointer">
              <div className="text-left">
                <h3 className="text-white font-bold text-sm">💳 Invoice Payment Settings</h3>
                <p className="text-white/80 text-xs mt-0.5">Check &amp; Zelle info shown on every invoice email, alongside the Stripe payment link.</p>
              </div>
              <span className="text-white/80 text-lg flex-shrink-0">{paymentSettingsOpen ? "−" : "+"}</span>
            </button>
            {paymentSettingsOpen && (
              <div className="mt-4 pt-4 border-t border-white/5 space-y-4">
                {loadingPaymentSettings ? (
                  <p className="text-white/80 text-sm">Loading…</p>
                ) : (
                  <>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div>
                        <label className="text-white/80 text-xs uppercase tracking-wider mb-1.5 block">Check Payable To</label>
                        <input value={paymentSettings.check_payable_to} onChange={e => setPaymentSettings(s => ({ ...s, check_payable_to: e.target.value }))}
                          className="w-full bg-white/5 border border-white/15 focus:border-yellow-500/50 rounded-xl px-4 py-2.5 text-white outline-none text-sm" />
                      </div>
                      <div>
                        <label className="text-white/80 text-xs uppercase tracking-wider mb-1.5 block">Zelle Handle</label>
                        <input value={paymentSettings.zelle_handle} onChange={e => setPaymentSettings(s => ({ ...s, zelle_handle: e.target.value }))}
                          placeholder="e.g. tastefestivals"
                          className="w-full bg-white/5 border border-white/15 focus:border-yellow-500/50 rounded-xl px-4 py-2.5 text-white outline-none text-sm" />
                      </div>
                    </div>
                    <div>
                      <label className="text-white/80 text-xs uppercase tracking-wider mb-1.5 block">Mailing Address</label>
                      <textarea value={paymentSettings.mailing_address} onChange={e => setPaymentSettings(s => ({ ...s, mailing_address: e.target.value }))} rows={3}
                        className="w-full bg-white/5 border border-white/15 focus:border-yellow-500/50 rounded-xl px-4 py-2.5 text-white outline-none text-sm resize-none" />
                    </div>
                    <div>
                      <label className="text-white/80 text-xs uppercase tracking-wider mb-1.5 block">Zelle QR Code</label>
                      <div className="flex items-center gap-4">
                        {paymentSettings.zelle_qr_url && (
                          <img src={paymentSettings.zelle_qr_url} alt="Zelle QR" width={72} height={72} className="rounded-lg border-2 border-white flex-shrink-0" />
                        )}
                        <label className="px-4 py-2 bg-white/5 hover:bg-white/10 border border-white/15 text-white/70 text-sm font-semibold rounded-xl cursor-pointer transition-all">
                          {uploadingQr ? "Uploading…" : paymentSettings.zelle_qr_url ? "Replace Image" : "Upload Image"}
                          <input type="file" accept="image/*" hidden disabled={uploadingQr}
                            onChange={e => { const f = e.target.files?.[0]; if (f) uploadZelleQr(f); }} />
                        </label>
                      </div>
                    </div>
                    <div className="flex items-center gap-3">
                      <button onClick={savePaymentSettings} disabled={savingPaymentSettings}
                        className="bg-yellow-500 hover:bg-yellow-400 disabled:opacity-60 text-black font-bold px-5 py-2 rounded-xl text-sm transition-all cursor-pointer">
                        {savingPaymentSettings ? "Saving…" : "Save"}
                      </button>
                      {paymentSettingsStatus && (
                        <span className={`text-sm ${paymentSettingsStatus.startsWith("Error") ? "text-red-400" : "text-green-400"}`}>{paymentSettingsStatus}</span>
                      )}
                    </div>
                  </>
                )}
              </div>
            )}
          </div>

          <div className="flex justify-end">
            <button onClick={() => setShowNewInvoice(true)} className="flex items-center gap-2 px-4 py-2 bg-yellow-500 hover:bg-yellow-400 text-black text-sm font-semibold rounded-xl transition-all cursor-pointer">
              <Plus size={15} /> New Invoice
            </button>
          </div>
          {loadingInvoices ? <div className="text-white/80 text-sm py-10 text-center">Loading…</div> : invoices.length === 0 ? (
            <div className="text-white/80 text-sm py-10 text-center">No invoices yet.</div>
          ) : (
            <div className="grid gap-3">
              {invoices.map(inv => (
                <div key={inv.id} className="bg-white/[0.03] border border-white/10 rounded-2xl p-5 flex items-center justify-between gap-4 flex-wrap">
                  <div>
                    <div className="flex items-center gap-3">
                      <p className="font-mono text-yellow-400 text-sm">{inv.invoice_number}</p>
                      <span className={`text-xs rounded-full px-2 py-0.5 border ${inv.status === "paid" ? "bg-green-500/15 text-green-400 border-green-500/20" : inv.status === "sent" ? "bg-blue-500/15 text-blue-400 border-blue-500/20" : inv.status === "cancelled" ? "bg-red-500/15 text-red-400 border-red-500/20" : "bg-white/5 text-white/80 border-white/10"} capitalize`}>{inv.status}</span>
                    </div>
                    <p className="text-white/80 text-sm mt-0.5">{inv.brand_contacts?.contact_name || "—"}{inv.event_name ? ` · ${inv.event_name}` : ""}</p>
                    {inv.due_date && <p className="text-white/80 text-xs mt-0.5">Due {inv.due_date}</p>}
                  </div>
                  <div className="flex items-center gap-3 flex-wrap">
                    <p className="text-xl font-bold text-white">${inv.total.toFixed(2)}</p>
                    {inv.status !== "cancelled" && <CopyInvoiceLinkButton inv={inv} />}
                    {inv.view_token && inv.status !== "cancelled" && (
                      <a href={`/invoice/${inv.view_token}`} target="_blank" rel="noopener noreferrer" className="text-xs border border-white/15 text-white/80 hover:text-white px-3 py-1.5 rounded-lg transition-all">View ↗</a>
                    )}
                    {inv.stripe_payment_link_url && inv.status !== "paid" && (
                      <a href={inv.stripe_payment_link_url} target="_blank" rel="noopener noreferrer" className="text-xs border border-yellow-500/30 text-yellow-400 px-3 py-1.5 rounded-lg hover:bg-yellow-500/10 transition-all">Payment Link ↗</a>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* ── INBOX ── */}
      {view === "inbox" && (
        <>
          {/* Header bar — mirror the main inbox "cards row" with a single
              brand inbox tile and the Compose button. */}
          <div className="grid grid-cols-1 sm:grid-cols-[1fr,auto] gap-3 mb-6 items-center">
            <div className="rounded-xl px-3 py-2.5 border border-yellow-500/40 bg-yellow-500/10 flex items-center gap-2">
              <span className="text-base">🥃</span>
              <p className="font-bold text-sm text-yellow-400">Brands</p>
              <p className="text-white/80 text-xs ml-2">brands@mail.tequilafestusa.com</p>
              <p className="text-white/80 text-xs ml-auto">{brandMessages.length} message{brandMessages.length !== 1 ? "s" : ""}</p>
            </div>
            <button onClick={openCompose} className="flex items-center gap-1.5 px-4 py-2.5 bg-yellow-500 hover:bg-yellow-400 text-black text-sm font-semibold rounded-xl transition-all cursor-pointer whitespace-nowrap">
              <Plus size={14} /> Compose
            </button>
          </div>

          {/* Messages + reply — matches main inbox 2-column layout. */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
            <div className="space-y-2 overflow-y-auto max-h-[500px]">
              {loadingInbox ? (
                <div className="text-center py-10 text-white/80 border border-dashed border-white/10 rounded-2xl text-sm">Loading…</div>
              ) : brandMessages.length === 0 ? (
                <div className="text-center py-10 text-white/80 border border-dashed border-white/10 rounded-2xl">
                  <MessageSquare size={28} className="mx-auto mb-2 opacity-30" />
                  <p className="text-sm">No brand messages yet.</p>
                </div>
              ) : brandMessages.map(msg => (
                <button key={msg.id} onClick={() => { setSelectedMsg(msg); setReply(""); }}
                  className={`w-full text-left bg-white/[0.03] border rounded-2xl px-4 py-3.5 transition-all cursor-pointer ${selectedMsg?.id === msg.id ? "border-yellow-500/40 bg-yellow-500/5" : msg.status === "needs-review" ? "border-orange-500/30 bg-orange-500/5 hover:border-orange-500/50" : "border-white/10 hover:border-white/20"}`}>
                  <div className="flex items-center justify-between mb-1">
                    <p className="text-white font-semibold text-sm">{msg.name}</p>
                    <div className="flex items-center gap-1.5">
                      <StatusBadge status={msg.status} />
                      <button
                        onClick={e => { e.stopPropagation(); deleteBrandMsg(msg.id); }}
                        className="p-1 rounded-lg bg-red-500/10 hover:bg-red-500/25 border border-red-500/20 text-red-400 transition-all cursor-pointer"
                        title="Delete"
                      >
                        <Trash2 size={11} />
                      </button>
                    </div>
                  </div>
                  <p className="text-white/80 text-xs">{msg.subject}</p>
                  <p className="text-white/80 text-xs mt-0.5 truncate">{msg.message}</p>
                  <p className="text-white/80 text-xs mt-1">{new Date(msg.created_at).toLocaleDateString()}</p>
                </button>
              ))}
            </div>

            <div className="bg-white/[0.03] border border-white/10 rounded-2xl p-5">
              {selectedMsg ? (
                <>
                  <div className="mb-4 pb-4 border-b border-white/10">
                    <div className="flex items-start justify-between">
                      <p className="text-white font-bold">{selectedMsg.name}</p>
                      <div className="flex items-center gap-3">
                        <button onClick={() => { setBForwardOpen(o => !o); setBForwardStatus(""); }}
                          className="flex items-center gap-1 text-xs text-white/80 hover:text-yellow-400 transition-all cursor-pointer">
                          <Send size={12} /> Forward
                        </button>
                        <button onClick={() => deleteBrandMsg(selectedMsg.id)}
                          className="flex items-center gap-1 text-xs text-red-400/60 hover:text-red-400 transition-all cursor-pointer">
                          <Trash2 size={12} /> Delete
                        </button>
                      </div>
                    </div>
                    {bForwardOpen && (
                      <div className="mt-3 p-3 bg-white/[0.03] border border-white/10 rounded-xl space-y-2">
                        <input value={bForwardTo} onChange={e => setBForwardTo(e.target.value)} placeholder="forward to (email, comma-separated)"
                          className="w-full bg-white/5 border border-white/10 rounded-lg px-3 py-2 text-sm text-white placeholder-white/30 focus:outline-none focus:border-yellow-500/40" />
                        <div className="flex items-center gap-2">
                          <input value={bForwardCc} onChange={e => setBForwardCc(e.target.value)} placeholder="cc (optional, comma-separated)"
                            className="flex-1 bg-white/5 border border-white/10 rounded-lg px-3 py-2 text-sm text-white placeholder-white/30 focus:outline-none focus:border-yellow-500/40" />
                          <button type="button" onClick={() => setBForwardCc(cc => {
                            const tre = "tre.santamaria@condadotacos.com";
                            const list = cc.split(",").map(s => s.trim()).filter(Boolean);
                            return list.includes(tre) ? cc : [...list, tre].join(", ");
                          })} className="text-xs text-yellow-400 hover:text-yellow-300 cursor-pointer whitespace-nowrap">+ Tre</button>
                        </div>
                        <textarea value={bForwardNote} onChange={e => setBForwardNote(e.target.value)} rows={2} placeholder="optional note above the forwarded message"
                          className="w-full bg-white/5 border border-white/10 rounded-lg px-3 py-2 text-sm text-white placeholder-white/30 focus:outline-none focus:border-yellow-500/40 resize-y" />
                        <div className="flex items-center gap-2">
                          <button onClick={forwardBrandMsg} disabled={bForwarding || !bForwardTo.trim()}
                            className="px-3 py-1.5 bg-yellow-500 hover:bg-yellow-400 text-black text-xs font-semibold rounded-lg cursor-pointer disabled:opacity-40">
                            {bForwarding ? "Sending…" : "Send Forward"}
                          </button>
                          <button onClick={() => { setBForwardOpen(false); setBForwardTo(""); setBForwardCc(""); setBForwardNote(""); }} className="text-xs text-white/80 hover:text-white cursor-pointer">Cancel</button>
                          {bForwardStatus && <span className="text-xs text-white/60 ml-auto">{bForwardStatus}</span>}
                        </div>
                      </div>
                    )}
                    <p className="text-white/80 text-xs">{selectedMsg.email} · {new Date(selectedMsg.created_at).toLocaleDateString()}</p>
                    <p className="text-sm font-semibold mt-2 text-yellow-400">{selectedMsg.subject}</p>
                    {(() => {
                      // Unified conversation timeline (newest-first).
                      type TimelineItem = { id: string; sent_by: "customer" | "admin" | "ai"; from_name: string; body: string; created_at: string };
                      const initial: TimelineItem = {
                        id: `initial-${selectedMsg.id}`,
                        sent_by: "customer",
                        from_name: selectedMsg.name,
                        body: selectedMsg.message || "",
                        created_at: selectedMsg.created_at,
                      };
                      const extras: TimelineItem[] = (selectedMsg.replies || []).map((r) => ({
                        id: r.id,
                        sent_by: r.sent_by,
                        from_name: r.from_name || (r.sent_by === "admin" ? "You" : r.sent_by === "ai" ? "AI Assistant" : selectedMsg.name),
                        body: r.body,
                        created_at: r.created_at,
                      }));
                      if (!extras.length && selectedMsg.admin_reply) {
                        extras.push({ id: `legacy-${selectedMsg.id}`, sent_by: "admin", from_name: "You", body: selectedMsg.admin_reply, created_at: selectedMsg.created_at });
                      }
                      const timeline = [initial, ...extras].sort((a, b) => b.created_at.localeCompare(a.created_at));
                      return (
                        <div className="mt-3 space-y-3">
                          {timeline.map((item, idx) => {
                            const isInitial = item.id === initial.id;
                            const isAI = item.sent_by === "ai";
                            const isAdmin = item.sent_by === "admin";
                            const tone = isAI
                              ? { bg: "bg-blue-900/20", border: "border-blue-500/20", label: "text-blue-400", title: "✨ AI replied" }
                              : isAdmin
                                ? { bg: "bg-green-900/20", border: "border-green-500/20", label: "text-green-400", title: "You replied" }
                                : isInitial
                                  ? { bg: "bg-white/[0.05]", border: "border-white/15", label: "text-white/70", title: `${item.from_name} started the thread` }
                                  : { bg: "bg-white/[0.03]", border: "border-white/10", label: "text-white/70", title: `${item.from_name} replied` };
                            const isLatest = idx === 0;
                            return (
                              <div key={item.id} className={`p-3 rounded-xl border ${tone.bg} ${tone.border} ${isLatest ? "ring-1 ring-yellow-500/20" : ""}`}>
                                <p className={`text-xs font-semibold mb-1 ${tone.label} flex items-center gap-2 flex-wrap`}>
                                  <span>{tone.title}</span>
                                  <span className="text-white/80 font-normal">· {new Date(item.created_at).toLocaleString()}</span>
                                  {isLatest && <span className="text-[10px] uppercase tracking-widest text-yellow-400/80 bg-yellow-500/10 border border-yellow-500/30 rounded-full px-1.5 py-0.5">Latest</span>}
                                </p>
                                <p className="text-white/80 text-xs whitespace-pre-wrap leading-relaxed">{item.body}</p>
                              </div>
                            );
                          })}
                        </div>
                      );
                    })()}
                    {/* Add historical / missing reply to thread (paste from Resend or email) */}
                    <div className="mt-3">
                      <button onClick={() => { setBBackfillOpen(o => !o); setBBackfillStatus(""); }}
                        className="text-xs text-white/80 hover:text-yellow-400 cursor-pointer">
                        {bBackfillOpen ? "− Hide" : "+ Add missing reply to thread"}
                      </button>
                      {bBackfillOpen && (
                        <div className="mt-2 p-3 rounded-xl border border-white/10 bg-white/[0.03] space-y-2">
                          <p className="text-white/80 text-xs">Paste a reply that was sent but isn't showing in the thread (e.g. from Resend or your sent folder).</p>
                          <div className="flex items-center gap-2">
                            <span className="text-white/80 text-xs">Sent by:</span>
                            {(["admin", "ai", "customer"] as const).map(s => (
                              <button key={s} onClick={() => setBBackfillSender(s)}
                                className={`text-xs px-2 py-1 rounded-md border capitalize ${bBackfillSender === s ? "border-yellow-500/60 text-yellow-400 bg-yellow-500/10" : "border-white/10 text-white/80 hover:text-white"}`}>
                                {s === "ai" ? "✨ AI" : s === "admin" ? "You" : "Customer"}
                              </button>
                            ))}
                          </div>
                          <textarea value={bBackfillBody} onChange={e => setBBackfillBody(e.target.value)} rows={5}
                            placeholder="Paste the reply text…"
                            className="w-full bg-white/5 border border-white/10 rounded-lg px-3 py-2 text-sm text-white placeholder-white/30 focus:outline-none focus:border-yellow-500/40 resize-y" />
                          <div className="flex items-center gap-2">
                            <button onClick={handleBackfillBrandReply} disabled={bBackfillSaving || !bBackfillBody.trim()}
                              className="px-3 py-1.5 bg-yellow-500 hover:bg-yellow-400 text-black text-xs font-semibold rounded-lg cursor-pointer disabled:opacity-40">
                              {bBackfillSaving ? "Saving…" : "Add to Thread"}
                            </button>
                            <button onClick={() => { setBBackfillOpen(false); setBBackfillBody(""); }} className="text-xs text-white/80 hover:text-white cursor-pointer">Cancel</button>
                            {bBackfillStatus && <span className="text-xs text-white/60 ml-auto">{bBackfillStatus}</span>}
                          </div>
                          <p className="text-white/80 text-[10px]">This does not send any email — it only records the reply on the thread.</p>
                        </div>
                      )}
                    </div>
                  </div>
                  <div className="flex items-center gap-2 mb-3">
                    <span className="text-white/80 text-xs">Replying from:</span>
                    <span className="text-xs font-semibold px-2 py-0.5 rounded-full border text-yellow-400 border-yellow-500/40">
                      brands@mail.tequilafestusa.com
                    </span>
                  </div>
                  <textarea value={reply} onChange={e => setReply(e.target.value)} rows={5}
                    placeholder={`Type your reply to ${selectedMsg.name}...`}
                    className="w-full bg-white/5 border border-white/15 rounded-xl px-4 py-3 text-white text-sm outline-none focus:border-yellow-500/40 resize-none placeholder-white/30 mb-3" />
                  <button onClick={sendReply} disabled={sending || !reply.trim()}
                    className="flex items-center gap-2 bg-yellow-500 hover:bg-yellow-400 disabled:opacity-50 text-black font-bold text-sm px-5 py-2.5 rounded-xl transition-all cursor-pointer">
                    {sending ? "Sending..." : <><Send size={13} /> Send Reply</>}
                  </button>
                </>
              ) : (
                <div className="h-full flex items-center justify-center text-white/80 py-10">
                  <p>Select a message to reply</p>
                </div>
              )}
            </div>
          </div>
        </>
      )}

      {/* ── COMPOSE BROADCAST MODAL ── */}
      <AnimatePresence>
        {showCompose && (
          <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
            className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/70 backdrop-blur-sm"
            onClick={e => { if (e.target === e.currentTarget) setShowCompose(false); }}>
            <motion.div initial={{ scale: 0.95, y: 20 }} animate={{ scale: 1, y: 0 }} exit={{ scale: 0.95, y: 20 }}
              className="bg-[#0d0500] border border-white/10 rounded-2xl p-6 w-full max-w-2xl max-h-[90vh] overflow-y-auto">
              <div className="flex items-center justify-between mb-5">
                <div>
                  <h3 className="text-lg font-semibold text-white">New Email</h3>
                  <p className="text-white/80 text-xs mt-0.5">From brands@mail.tequilafestusa.com</p>
                </div>
                <button onClick={() => setShowCompose(false)} className="text-white/80 hover:text-white cursor-pointer"><X size={18} /></button>
              </div>

              <div className="space-y-4">
                <div>
                  <div className="flex items-center justify-between mb-1.5">
                    <label className={labelCls} style={{ margin: 0 }}>Recipients · {composeSelected.size} selected</label>
                    <button onClick={toggleAllRecipients} className="text-xs text-yellow-400 hover:text-yellow-300 cursor-pointer">
                      {allSelected ? "Clear all" : "Select all"}
                    </button>
                  </div>
                  <div className="relative mb-2">
                    <Search size={13} className="absolute left-3 top-1/2 -translate-y-1/2 text-white/80" />
                    <input value={composeSearch} onChange={e => setComposeSearch(e.target.value)} placeholder="Search contacts or brands…"
                      className="w-full pl-8 pr-3 py-2 bg-white/5 border border-white/10 rounded-lg text-sm text-white placeholder-white/30 focus:outline-none focus:border-yellow-500/40" />
                  </div>
                  <div className="border border-white/10 rounded-xl max-h-56 overflow-y-auto">
                    {composeFiltered.length === 0 ? (
                      <p className="text-white/80 text-sm py-6 text-center">No brand contacts.</p>
                    ) : composeFiltered.map(c => {
                      const checked = composeSelected.has(c.id);
                      return (
                        <label key={c.id} className={`flex items-center gap-3 px-3 py-2 border-b border-white/5 last:border-0 cursor-pointer hover:bg-white/[0.03] ${checked ? "bg-yellow-500/[0.06]" : ""}`}>
                          <input type="checkbox" checked={checked} onChange={() => toggleRecipient(c.id)} className="accent-yellow-500" />
                          <div className="min-w-0 flex-1">
                            <p className="text-sm text-white truncate">{c.contact_name} <span className="text-white/80">· {c.contact_email}</span></p>
                            {c.brands.length > 0 && <p className="text-white/80 text-xs truncate">{c.brands.map(b => b.name).filter(Boolean).join(", ")}</p>}
                          </div>
                        </label>
                      );
                    })}
                  </div>
                </div>

                <div>
                  <div className="flex items-center justify-between mb-1.5">
                    <label className={labelCls} style={{ margin: 0 }}>CC (optional)</label>
                    <button type="button" onClick={() => setComposeCc(cc => {
                      const tre = "tre.santamaria@condadotacos.com";
                      const list = cc.split(",").map(s => s.trim()).filter(Boolean);
                      return list.includes(tre) ? cc : [...list, tre].join(", ");
                    })} className="text-xs text-yellow-400 hover:text-yellow-300 cursor-pointer">
                      + Tre Santamaria
                    </button>
                  </div>
                  <input value={composeCc} onChange={e => setComposeCc(e.target.value)} className={inputCls} placeholder="cc@example.com, another@example.com" />
                </div>
                <div>
                  <label className={labelCls}>Subject</label>
                  <input value={composeSubject} onChange={e => setComposeSubject(e.target.value)} className={inputCls} placeholder="Subject line" />
                </div>
                <div>
                  <label className={labelCls}>Message</label>
                  <textarea value={composeMessage} onChange={e => setComposeMessage(e.target.value)} rows={8}
                    className="w-full bg-white/5 border border-white/10 rounded-lg px-3 py-2 text-sm text-white placeholder-white/30 focus:outline-none focus:border-yellow-500/50 resize-y" placeholder="Write your message…" />
                </div>

                {composeStatus && <p className="text-sm text-white/60">{composeStatus}</p>}

                <div className="flex items-center justify-end gap-2 pt-2 border-t border-white/10">
                  <button onClick={() => setShowCompose(false)} className="px-4 py-2 text-sm text-white/60 hover:text-white cursor-pointer">Cancel</button>
                  <button onClick={sendBroadcast}
                    disabled={composeSending || composeSelected.size === 0 || !composeSubject.trim() || !composeMessage.trim()}
                    className="flex items-center gap-2 px-4 py-2 bg-yellow-500 hover:bg-yellow-400 text-black text-sm font-semibold rounded-xl transition-all cursor-pointer disabled:opacity-40">
                    <Send size={14} /> {composeSending ? "Sending…" : `Send to ${composeSelected.size}`}
                  </button>
                </div>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* ── ADD/EDIT CONTACT MODAL ── */}
      <AnimatePresence>
        {showAddContact && (
          <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
            className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/70 backdrop-blur-sm"
            onClick={e => { if (e.target === e.currentTarget) setShowAddContact(false); }}>
            <motion.div initial={{ scale: 0.95, y: 20 }} animate={{ scale: 1, y: 0 }} exit={{ scale: 0.95, y: 20 }}
              className="bg-[#0d0500] border border-white/10 rounded-2xl p-6 w-full max-w-2xl max-h-[90vh] overflow-y-auto">
              <div className="flex items-center justify-between mb-6">
                <h3 className="text-lg font-semibold text-white">{editContact ? "Edit Brand Contact" : "Add Brand Contact"}</h3>
                <button onClick={() => setShowAddContact(false)} className="text-white/80 hover:text-white cursor-pointer"><X size={18} /></button>
              </div>
              <div className="space-y-4">
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <label className={labelCls}>Contact Name *</label>
                    <input value={contactForm.contact_name} onChange={e => setContactForm(f => ({ ...f, contact_name: e.target.value }))} className={inputCls} placeholder="Jane Smith" />
                  </div>
                  <div>
                    <label className={labelCls}>Type *</label>
                    <select value={contactForm.contact_type} onChange={e => setContactForm(f => ({ ...f, contact_type: e.target.value as typeof f.contact_type }))} className={inputCls}>
                      {CONTACT_TYPES.map(t => <option key={t.value} value={t.value}>{t.label}</option>)}
                    </select>
                  </div>
                  <div>
                    <label className={labelCls}>Contact Email *</label>
                    <input value={contactForm.contact_email} onChange={e => setContactForm(f => ({ ...f, contact_email: e.target.value }))} className={inputCls} placeholder="jane@brand.com" type="email" />
                  </div>
                  <div>
                    <label className={labelCls}>Contact Phone</label>
                    <input value={contactForm.contact_phone} onChange={e => setContactForm(f => ({ ...f, contact_phone: e.target.value }))} className={inputCls} placeholder="(555) 000-0000" type="tel" />
                  </div>
                  <div>
                    <label className={labelCls}>Distributor</label>
                    <input value={contactForm.distributor} onChange={e => setContactForm(f => ({ ...f, distributor: e.target.value }))} className={inputCls} placeholder="Southern Glazer's, etc." />
                  </div>
                  <div>
                    <label className={labelCls}>Supplier</label>
                    <input value={contactForm.supplier} onChange={e => setContactForm(f => ({ ...f, supplier: e.target.value }))} className={inputCls} placeholder="Supplier name" />
                  </div>
                </div>

                <div>
                  <div className="flex items-center justify-between mb-2">
                    <label className={labelCls} style={{ margin: 0 }}>Brand Names &amp; Bottle Pricing</label>
                    <button onClick={addBrandRow} className="text-xs text-yellow-400 hover:text-yellow-300 flex items-center gap-1 cursor-pointer"><Plus size={12} /> Add Brand</button>
                  </div>
                  <div className="space-y-2">
                    {contactForm.brands.map((b, i) => (
                      <div key={i} className="flex gap-2">
                        <input value={b.name} onChange={e => updateBrand(i, "name", e.target.value)} className={inputCls} placeholder="Brand name" />
                        <input value={b.price_per_bottle} onChange={e => updateBrand(i, "price_per_bottle", e.target.value)} className="w-36 bg-white/5 border border-white/10 rounded-lg px-3 py-2 text-sm text-white placeholder-white/30 focus:outline-none focus:border-yellow-500/50 flex-shrink-0" placeholder="$/bottle" />
                        {contactForm.brands.length > 1 && (
                          <button onClick={() => removeBrandRow(i)} className="text-white/80 hover:text-red-400 cursor-pointer flex-shrink-0"><Trash2 size={14} /></button>
                        )}
                      </div>
                    ))}
                  </div>
                </div>

                <div>
                  <label className={labelCls}>Notes</label>
                  <textarea value={contactForm.notes} onChange={e => setContactForm(f => ({ ...f, notes: e.target.value }))} className={inputCls} rows={2} placeholder="Internal notes…" />
                </div>

                <div className="flex gap-3 pt-2">
                  <button onClick={() => setShowAddContact(false)} className="flex-1 py-2.5 border border-white/10 text-white/80 rounded-xl text-sm hover:text-white transition-all cursor-pointer">Cancel</button>
                  <button onClick={saveContact} disabled={savingContact || !contactForm.contact_name || !contactForm.contact_email}
                    className="flex-1 py-2.5 bg-yellow-500 hover:bg-yellow-400 text-black font-semibold rounded-xl text-sm transition-all cursor-pointer disabled:opacity-40">
                    {savingContact ? "Saving…" : editContact ? "Save Changes" : "Add Contact"}
                  </button>
                </div>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* ── NEW INVOICE MODAL ── */}
      <AnimatePresence>
        {showNewInvoice && (
          <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
            className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/70 backdrop-blur-sm"
            onClick={e => { if (e.target === e.currentTarget) setShowNewInvoice(false); }}>
            <motion.div initial={{ scale: 0.95, y: 20 }} animate={{ scale: 1, y: 0 }} exit={{ scale: 0.95, y: 20 }}
              className="bg-[#0d0500] border border-white/10 rounded-2xl p-6 w-full max-w-2xl max-h-[90vh] overflow-y-auto">
              <div className="flex items-center justify-between mb-6">
                <h3 className="text-lg font-semibold text-white">New Brand Invoice</h3>
                <button onClick={() => setShowNewInvoice(false)} className="text-white/80 hover:text-white cursor-pointer"><X size={18} /></button>
              </div>
              <div className="space-y-4">
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <label className={labelCls}>Brand Contact *</label>
                    <select value={invoiceForm.brand_contact_id} onChange={e => { setInvPkgBrand(""); setInvoiceForm(f => ({ ...f, brand_contact_id: e.target.value })); }} className={inputCls}>
                      <option value="">Select a contact…</option>
                      {contacts.map(c => <option key={c.id} value={c.id}>{c.contact_name}{c.brands.length ? ` (${c.brands.map(b => b.name).join(", ")})` : ""}</option>)}
                    </select>
                  </div>
                  <div>
                    <label className={labelCls}>Due Date</label>
                    <input type="date" value={invoiceForm.due_date} onChange={e => setInvoiceForm(f => ({ ...f, due_date: e.target.value }))} className={inputCls} style={{ colorScheme: "dark" }} />
                  </div>
                </div>

                <div className="rounded-xl border border-white/10 bg-white/[0.02] p-4">
                  <label className={labelCls}>Add Brand Package</label>
                  {invContactBrands.length > 0 && (
                    <select value={invPkgBrand || (invContactBrands.length === 1 ? invContactBrands[0] : "")} onChange={e => setInvPkgBrand(e.target.value)} className={`${inputCls} mb-3`}>
                      {invContactBrands.length > 1 && <option value="">Select a brand…</option>}
                      {invContactBrands.map(b => <option key={b} value={b}>{b}</option>)}
                    </select>
                  )}
                  <div className="grid grid-cols-1 sm:grid-cols-[1fr_auto] gap-3 items-start">
                    <select value={invPkgTier} onChange={e => setInvPkgTier(e.target.value)} className={inputCls}>
                      <option value="">Select a package…</option>
                      {Object.entries(BRAND_TIER_PRICES).map(([tier, price]) => <option key={tier} value={tier}>{tier} — ${price} per city</option>)}
                    </select>
                    <button type="button" onClick={addPackageLines} disabled={!invPkgTier || !invPkgCities.length || (invContactBrands.length > 1 && !invPkgBrand)}
                      className="bg-yellow-500 hover:bg-yellow-400 disabled:opacity-40 text-black font-semibold text-sm px-4 py-2.5 rounded-xl cursor-pointer disabled:cursor-not-allowed whitespace-nowrap">
                      Add to Invoice{invPkgTier && invPkgCities.length ? ` ($${BRAND_TIER_PRICES[invPkgTier] * invPkgCities.length})` : ""}
                    </button>
                  </div>
                  <div className="flex flex-wrap gap-2 mt-3">
                    {Object.entries(BRAND_CITY_LABELS).map(([id, label]) => {
                      const on = invPkgCities.includes(id);
                      return (
                        <button key={id} type="button" onClick={() => setInvPkgCities(cs => on ? cs.filter(c => c !== id) : [...cs, id])}
                          className={`text-sm rounded-lg border px-3 py-1.5 cursor-pointer transition-colors ${on ? "border-yellow-500/50 bg-yellow-500/15 text-yellow-300" : "border-white/10 text-white/80 hover:border-white/25"}`}>
                          {on ? "✓ " : ""}{label}
                        </button>
                      );
                    })}
                  </div>
                  <p className="text-white/60 text-xs mt-2">Adds one line per city at the package price, labeled with the brand. Same rates as online checkout. Repeat for each brand.</p>
                </div>

                <div>
                  <div className="flex items-center justify-between mb-2">
                    <label className={labelCls} style={{ margin: 0 }}>Line Items</label>
                    <button onClick={addLineItem} className="text-xs text-yellow-400 hover:text-yellow-300 flex items-center gap-1 cursor-pointer"><Plus size={12} /> Add Line</button>
                  </div>
                  <div className="space-y-2">
                    {invoiceForm.line_items.map((item, i) => (
                      <div key={i} className="grid grid-cols-[1fr_80px_100px_80px_auto_auto] gap-2 items-center">
                        <input value={item.description} onChange={e => updateLineItem(i, "description", e.target.value)} className={inputCls} placeholder="Description" />
                        <input type="number" min={1} value={item.quantity} onChange={e => updateLineItem(i, "quantity", Number(e.target.value))} className={inputCls} placeholder="Qty" />
                        <input type="number" value={item.unit_price || ""} onChange={e => updateLineItem(i, "unit_price", Number(e.target.value))} className={inputCls} placeholder="Unit $ (– for discount)" />
                        <div className={`text-right text-sm font-semibold ${item.total < 0 ? "text-green-400" : "text-yellow-400"}`}>
                          {item.total < 0 ? `−$${Math.abs(item.total).toFixed(2)}` : `$${item.total.toFixed(2)}`}
                        </div>
                        <button type="button" onClick={() => updateLineItem(i, "unit_price", 0)}
                          className="text-[11px] text-white/80 hover:text-green-400 border border-white/10 hover:border-green-500/30 rounded-lg px-2 py-1.5 cursor-pointer whitespace-nowrap">
                          Comp
                        </button>
                        {invoiceForm.line_items.length > 1 && (
                          <button onClick={() => removeLineItem(i)} className="text-white/80 hover:text-red-400 cursor-pointer"><Trash2 size={14} /></button>
                        )}
                      </div>
                    ))}
                  </div>
                  <p className="text-white/80 text-xs mt-2">Enter a negative unit price for a partial discount line, or click <strong>Comp</strong> to zero out a line while still listing it on the invoice.</p>
                  <div className="text-right mt-3 text-lg font-bold text-white">Total: <span className="text-yellow-400">${invoiceTotal.toFixed(2)}</span></div>
                </div>

                <div>
                  <label className={labelCls}>Notes</label>
                  <textarea value={invoiceForm.notes} onChange={e => setInvoiceForm(f => ({ ...f, notes: e.target.value }))} className={inputCls} rows={2} placeholder="Invoice notes…" />
                </div>
                <p className="text-white/80 text-xs">A Stripe payment link will be generated and emailed to the brand contact automatically.</p>

                <div className="flex gap-3 pt-2">
                  <button onClick={() => setShowNewInvoice(false)} className="flex-1 py-2.5 border border-white/10 text-white/80 rounded-xl text-sm hover:text-white transition-all cursor-pointer">Cancel</button>
                  <button onClick={saveInvoice} disabled={savingInvoice || !invoiceForm.brand_contact_id || !invoiceForm.line_items.some(i => i.description.trim())}
                    className="flex-1 py-2.5 bg-yellow-500 hover:bg-yellow-400 text-black font-semibold rounded-xl text-sm transition-all cursor-pointer disabled:opacity-40">
                    {savingInvoice ? "Creating…" : "Create & Send Invoice"}
                  </button>
                </div>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

// ─── Staff Section ────────────────────────────────────────────────────────────
const PERMISSION_OPTIONS = [
  { id: "checkin", label: "Event Check-In",  desc: "Access to the door check-in portal" },
  { id: "orders",  label: "View Orders",      desc: "Read-only access to order list" },
  { id: "inbox",   label: "Contact Inbox",    desc: "View and reply to contact messages" },
  { id: "events",  label: "View Events",      desc: "View event details and ticket counts" },
  { id: "admin",   label: "Full Admin Access", desc: "Complete access to the admin dashboard — grants a link on their check-in profile straight into /admin" },
];

interface StaffMember {
  id: string;
  name: string;
  email: string;
  permissions: string[];
  status: string;
  last_login_at: string | null;
  created_at: string;
}

function StaffSection({ adminToken }: { adminToken: string }) {
  const [staff, setStaff] = useState<StaffMember[]>([]);
  const [loading, setLoading] = useState(true);
  const [showInvite, setShowInvite] = useState(false);
  const [inviteName, setInviteName] = useState("");
  const [inviteEmail, setInviteEmail] = useState("");
  const [invitePerms, setInvitePerms] = useState<string[]>(["checkin"]);
  const [inviting, setInviting] = useState(false);
  const [inviteError, setInviteError] = useState("");
  const [inviteSuccess, setInviteSuccess] = useState("");

  const [editingStaff, setEditingStaff] = useState<StaffMember | null>(null);
  const [editName, setEditName] = useState("");
  const [editEmail, setEditEmail] = useState("");
  const [editPerms, setEditPerms] = useState<string[]>([]);
  const [savingEdit, setSavingEdit] = useState(false);
  const [editError, setEditError] = useState("");

  const headers = { "x-admin-token": adminToken };

  const load = useCallback(async () => {
    setLoading(true);
    const res = await fetch("/api/admin/staff", { headers: headers as any });
    if (res.ok) setStaff(await res.json());
    setLoading(false);
  }, [adminToken]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => { load(); }, [load]);

  const invite = async () => {
    setInviteError(""); setInviteSuccess("");
    if (!inviteName || !inviteEmail) { setInviteError("Name and email required"); return; }
    if (!invitePerms.length) { setInviteError("Select at least one permission"); return; }
    setInviting(true);
    const res = await fetch("/api/admin/staff", {
      method: "POST",
      headers: { ...headers, "Content-Type": "application/json" } as any,
      body: JSON.stringify({ name: inviteName, email: inviteEmail, permissions: invitePerms }),
    });
    const data = await res.json();
    if (res.ok) {
      setInviteSuccess(`Invite sent to ${inviteEmail}!`);
      setInviteName(""); setInviteEmail(""); setInvitePerms(["checkin"]);
      setShowInvite(false);
      load();
    } else {
      setInviteError(data.error || "Failed to send invite");
    }
    setInviting(false);
  };

  const removeStaff = async (id: string, name: string) => {
    if (!confirm(`Remove ${name} from staff?`)) return;
    await fetch(`/api/admin/staff/${id}`, { method: "DELETE", headers: headers as any });
    load();
  };

  const resendInvite = async (id: string) => {
    await fetch(`/api/admin/staff/${id}`, {
      method: "PATCH",
      headers: { ...headers, "Content-Type": "application/json" } as any,
      body: JSON.stringify({ action: "resend_invite" }),
    });
    alert("Invite resent!");
  };

  const togglePerm = (perm: string) => {
    setInvitePerms(prev => prev.includes(perm) ? prev.filter(p => p !== perm) : [...prev, perm]);
  };

  const startEdit = (member: StaffMember) => {
    setEditingStaff(member);
    setEditName(member.name);
    setEditEmail(member.email);
    setEditPerms(member.permissions || []);
    setEditError("");
  };

  const toggleEditPerm = (perm: string) => {
    setEditPerms(prev => prev.includes(perm) ? prev.filter(p => p !== perm) : [...prev, perm]);
  };

  const saveEdit = async () => {
    if (!editingStaff) return;
    setEditError("");
    if (!editName.trim() || !editEmail.trim()) { setEditError("Name and email required"); return; }
    if (!editPerms.length) { setEditError("Select at least one permission"); return; }
    setSavingEdit(true);
    const res = await fetch(`/api/admin/staff/${editingStaff.id}`, {
      method: "PATCH",
      headers: { ...headers, "Content-Type": "application/json" } as any,
      body: JSON.stringify({ name: editName.trim(), email: editEmail.trim(), permissions: editPerms }),
    });
    const data = await res.json();
    if (res.ok) {
      setEditingStaff(null);
      load();
    } else {
      setEditError(data.error || "Failed to save changes");
    }
    setSavingEdit(false);
  };

  const STATUS_COLORS: Record<string, string> = {
    active:  "#22c55e",
    invited: "#F5A623",
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h2 className="font-display text-white text-2xl">STAFF</h2>
          <p className="text-white/80 text-sm mt-0.5">Invite team members and manage their portal access</p>
        </div>
        <button onClick={() => { setShowInvite(!showInvite); setInviteError(""); setInviteSuccess(""); }}
          className="flex items-center gap-2 bg-yellow-500 hover:bg-yellow-400 text-black font-bold text-sm px-4 py-2.5 rounded-xl transition-all cursor-pointer">
          <Plus size={15} /> Invite Staff
        </button>
      </div>

      {/* Invite success toast */}
      {inviteSuccess && (
        <div className="bg-green-500/10 border border-green-500/30 text-green-400 text-sm rounded-xl px-4 py-3 flex items-center gap-2">
          <CheckCircle size={16} /> {inviteSuccess}
        </div>
      )}

      {/* Invite form */}
      <AnimatePresence>
        {showInvite && (
          <motion.div initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: "auto" }} exit={{ opacity: 0, height: 0 }}
            className="overflow-hidden">
            <div className="bg-white/[0.03] border border-yellow-500/20 rounded-2xl p-6 space-y-5">
              <h3 className="font-bold text-white text-lg">Invite a Team Member</h3>

              {inviteError && (
                <p className="text-red-400 text-sm bg-red-900/20 border border-red-500/30 rounded-xl px-4 py-2">{inviteError}</p>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="text-white/80 text-xs uppercase tracking-wider mb-1.5 block">Full Name *</label>
                  <input value={inviteName} onChange={e => setInviteName(e.target.value)} placeholder="Their name"
                    className="w-full bg-white/5 border border-white/15 focus:border-yellow-500/50 rounded-xl px-4 py-2.5 text-white placeholder-white/25 outline-none text-sm" />
                </div>
                <div>
                  <label className="text-white/80 text-xs uppercase tracking-wider mb-1.5 block">Email *</label>
                  <input type="email" value={inviteEmail} onChange={e => setInviteEmail(e.target.value)} placeholder="their@email.com"
                    className="w-full bg-white/5 border border-white/15 focus:border-yellow-500/50 rounded-xl px-4 py-2.5 text-white placeholder-white/25 outline-none text-sm" />
                </div>
              </div>

              <div>
                <label className="text-white/80 text-xs uppercase tracking-wider mb-3 block">Permissions *</label>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  {PERMISSION_OPTIONS.map(opt => {
                    const checked = invitePerms.includes(opt.id);
                    return (
                      <button key={opt.id} type="button" onClick={() => togglePerm(opt.id)}
                        className={`flex items-start gap-3 p-3 rounded-xl border text-left transition-all cursor-pointer ${
                          checked ? "bg-yellow-500/10 border-yellow-500/40" : "bg-white/[0.02] border-white/10 hover:border-white/20"
                        }`}>
                        <div className={`w-4 h-4 rounded border flex-shrink-0 mt-0.5 flex items-center justify-center transition-all ${
                          checked ? "bg-yellow-500 border-yellow-500" : "border-white/30"
                        }`}>
                          {checked && <span className="text-black text-[10px] font-black">✓</span>}
                        </div>
                        <div>
                          <p className={`text-sm font-semibold ${checked ? "text-yellow-400" : "text-white/70"}`}>{opt.label}</p>
                          <p className="text-white/80 text-xs mt-0.5">{opt.desc}</p>
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="flex gap-3 pt-1">
                <button onClick={invite} disabled={inviting}
                  className="flex items-center gap-2 bg-yellow-500 hover:bg-yellow-400 disabled:opacity-60 text-black font-bold text-sm px-5 py-2.5 rounded-xl transition-all cursor-pointer">
                  <Send size={14} /> {inviting ? "Sending..." : "Send Invite"}
                </button>
                <button onClick={() => setShowInvite(false)}
                  className="text-white/80 hover:text-white/70 text-sm px-4 py-2.5 rounded-xl border border-white/10 hover:border-white/20 transition-all cursor-pointer">
                  Cancel
                </button>
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Staff list */}
      {loading ? (
        <div className="text-center py-10 text-white/80 text-sm">Loading staff...</div>
      ) : staff.length === 0 ? (
        <div className="bg-white/[0.02] border border-white/[0.06] rounded-2xl p-10 text-center">
          <Users size={32} className="text-white/80 mx-auto mb-3" />
          <p className="text-white/80 text-sm">No staff members yet</p>
          <p className="text-white/80 text-xs mt-1">Click &ldquo;Invite Staff&rdquo; to get started</p>
        </div>
      ) : (
        <div className="space-y-3">
          {staff.map(member => (
            <div key={member.id} className="bg-white/[0.03] border border-white/10 rounded-2xl px-5 py-4">
              <div className="flex items-start justify-between gap-4">
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2.5 mb-1">
                    <p className="text-white font-semibold text-sm">{member.name}</p>
                    <span className="text-[10px] px-2 py-0.5 rounded-full border font-medium"
                      style={{ color: STATUS_COLORS[member.status] || "#aaa", borderColor: `${STATUS_COLORS[member.status] || "#aaa"}40`, background: `${STATUS_COLORS[member.status] || "#aaa"}10` }}>
                      {member.status}
                    </span>
                  </div>
                  <p className="text-white/80 text-xs mb-3">{member.email}</p>
                  <div className="flex flex-wrap gap-1.5">
                    {member.permissions.map((p: string) => {
                      const opt = PERMISSION_OPTIONS.find(o => o.id === p);
                      return (
                        <span key={p} className="text-xs px-2.5 py-0.5 rounded-lg bg-yellow-500/10 border border-yellow-500/20 text-yellow-400/80">
                          {opt?.label || p}
                        </span>
                      );
                    })}
                  </div>
                  {member.last_login_at && (
                    <p className="text-white/80 text-xs mt-2">
                      Last login: {new Date(member.last_login_at).toLocaleDateString()}
                    </p>
                  )}
                </div>
                <div className="flex items-center gap-2 flex-shrink-0">
                  {member.status === "invited" && (
                    <button onClick={() => resendInvite(member.id)}
                      className="text-yellow-400/60 hover:text-yellow-400 text-xs px-3 py-1.5 rounded-lg border border-yellow-500/20 hover:border-yellow-500/40 transition-all cursor-pointer">
                      Resend
                    </button>
                  )}
                  <button onClick={() => startEdit(member)}
                    className="text-white/80 hover:text-yellow-400 p-1.5 rounded-lg hover:bg-white/5 transition-all cursor-pointer">
                    <Edit2 size={14} />
                  </button>
                  <button onClick={() => removeStaff(member.id, member.name)}
                    className="text-red-400/50 hover:text-red-400 p-1.5 rounded-lg hover:bg-red-500/10 transition-all cursor-pointer">
                    <Trash2 size={14} />
                  </button>
                </div>
              </div>

              {/* Inline edit form */}
              <AnimatePresence>
                {editingStaff?.id === member.id && (
                  <motion.div initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: "auto" }} exit={{ opacity: 0, height: 0 }}
                    className="overflow-hidden">
                    <div className="mt-4 pt-4 border-t border-white/10 space-y-4">
                      {editError && (
                        <p className="text-red-400 text-sm bg-red-900/20 border border-red-500/30 rounded-xl px-4 py-2">{editError}</p>
                      )}
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                        <div>
                          <label className="text-white/80 text-xs uppercase tracking-wider mb-1.5 block">Full Name</label>
                          <input value={editName} onChange={e => setEditName(e.target.value)}
                            className="w-full bg-white/5 border border-white/15 focus:border-yellow-500/50 rounded-xl px-4 py-2.5 text-white outline-none text-sm" />
                        </div>
                        <div>
                          <label className="text-white/80 text-xs uppercase tracking-wider mb-1.5 block">Email</label>
                          <input type="email" value={editEmail} onChange={e => setEditEmail(e.target.value)}
                            className="w-full bg-white/5 border border-white/15 focus:border-yellow-500/50 rounded-xl px-4 py-2.5 text-white outline-none text-sm" />
                        </div>
                      </div>
                      <div>
                        <label className="text-white/80 text-xs uppercase tracking-wider mb-3 block">Permissions / Areas</label>
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                          {PERMISSION_OPTIONS.map(opt => {
                            const checked = editPerms.includes(opt.id);
                            return (
                              <button key={opt.id} type="button" onClick={() => toggleEditPerm(opt.id)}
                                className={`flex items-start gap-3 p-3 rounded-xl border text-left transition-all cursor-pointer ${
                                  checked ? "bg-yellow-500/10 border-yellow-500/40" : "bg-white/[0.02] border-white/10 hover:border-white/20"
                                }`}>
                                <div className={`w-4 h-4 rounded border flex-shrink-0 mt-0.5 flex items-center justify-center transition-all ${
                                  checked ? "bg-yellow-500 border-yellow-500" : "border-white/30"
                                }`}>
                                  {checked && <span className="text-black text-[10px] font-black">✓</span>}
                                </div>
                                <div>
                                  <p className={`text-sm font-semibold ${checked ? "text-yellow-400" : "text-white/70"}`}>{opt.label}</p>
                                  <p className="text-white/80 text-xs mt-0.5">{opt.desc}</p>
                                </div>
                              </button>
                            );
                          })}
                        </div>
                      </div>
                      <div className="flex gap-3">
                        <button onClick={saveEdit} disabled={savingEdit}
                          className="flex items-center gap-2 bg-yellow-500 hover:bg-yellow-400 disabled:opacity-60 text-black font-bold text-sm px-5 py-2.5 rounded-xl transition-all cursor-pointer">
                          {savingEdit ? "Saving..." : "Save Changes"}
                        </button>
                        <button onClick={() => setEditingStaff(null)}
                          className="text-white/80 hover:text-white/70 text-sm px-4 py-2.5 rounded-xl border border-white/10 hover:border-white/20 transition-all cursor-pointer">
                          Cancel
                        </button>
                      </div>
                    </div>
                  </motion.div>
                )}
              </AnimatePresence>
            </div>
          ))}
        </div>
      )}

      {/* Quick link to check-in */}
      <div className="bg-white/[0.02] border border-white/[0.06] rounded-2xl px-5 py-4 flex items-center justify-between">
        <div>
          <p className="text-white/60 text-sm font-semibold">Check-In Portal</p>
          <p className="text-white/80 text-xs mt-0.5">Share this link with door staff</p>
        </div>
        <a href="/checkin" target="_blank"
          className="flex items-center gap-2 text-yellow-400 text-sm border border-yellow-500/30 hover:border-yellow-500/60 px-4 py-2 rounded-xl transition-all">
          <QrCode size={14} /> Open Portal
        </a>
      </div>
    </div>
  );
}

// ─── Knowledge Base Section ────────────────────────────────────────────────────
const KB_CATEGORIES = ["General", "Events", "Tickets", "Policies", "Account", "VIP"];

interface KBArticle { id: string; title: string; content: string; category: string; active: boolean; }

function KnowledgeBaseSection({ adminToken }: { adminToken: string }) {
  const [articles, setArticles] = useState<KBArticle[]>([]);
  const [loading, setLoading] = useState(true);
  const [editing, setEditing] = useState<KBArticle | null>(null);
  const [showAdd, setShowAdd] = useState(false);
  const [form, setForm] = useState({ title: "", content: "", category: "General" });
  const [saving, setSaving] = useState(false);
  const headers = { "x-admin-token": adminToken };

  const load = useCallback(async () => {
    setLoading(true);
    const res = await fetch("/api/admin/knowledge-base", { headers: headers as any });
    if (res.ok) setArticles(await res.json());
    setLoading(false);
  }, [adminToken]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => { load(); }, [load]);

  const save = async () => {
    setSaving(true);
    if (editing) {
      await fetch(`/api/admin/knowledge-base/${editing.id}`, {
        method: "PATCH",
        headers: { ...headers, "Content-Type": "application/json" } as any,
        body: JSON.stringify({ title: form.title, content: form.content, category: form.category }),
      });
    } else {
      await fetch("/api/admin/knowledge-base", {
        method: "POST",
        headers: { ...headers, "Content-Type": "application/json" } as any,
        body: JSON.stringify(form),
      });
    }
    setEditing(null); setShowAdd(false); setForm({ title: "", content: "", category: "General" });
    load(); setSaving(false);
  };

  const del = async (id: string) => {
    if (!confirm("Delete this article?")) return;
    await fetch(`/api/admin/knowledge-base/${id}`, { method: "DELETE", headers: headers as any });
    load();
  };

  const toggleActive = async (article: KBArticle) => {
    await fetch(`/api/admin/knowledge-base/${article.id}`, {
      method: "PATCH",
      headers: { ...headers, "Content-Type": "application/json" } as any,
      body: JSON.stringify({ active: !article.active }),
    });
    load();
  };

  const startEdit = (a: KBArticle) => { setEditing(a); setForm({ title: a.title, content: a.content, category: a.category }); setShowAdd(true); };

  const grouped = KB_CATEGORIES.reduce((acc, cat) => {
    acc[cat] = articles.filter(a => a.category === cat);
    return acc;
  }, {} as Record<string, KBArticle[]>);

  return (
    <div className="space-y-5">
      <div className="flex items-center justify-between">
        <div>
          <p className="text-white font-bold text-lg">Knowledge Base</p>
          <p className="text-white/80 text-sm">{articles.filter(a => a.active).length} active articles · powers AI replies & chat bot</p>
        </div>
        <button onClick={() => { setShowAdd(!showAdd); setEditing(null); setForm({ title: "", content: "", category: "General" }); }}
          className="flex items-center gap-2 bg-yellow-500 hover:bg-yellow-400 text-black font-bold text-sm px-4 py-2 rounded-xl transition-all cursor-pointer">
          <Plus size={14} /> Add Article
        </button>
      </div>

      <AnimatePresence>
        {showAdd && (
          <motion.div initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: "auto" }} exit={{ opacity: 0, height: 0 }} className="overflow-hidden">
            <div className="bg-white/[0.03] border border-yellow-500/20 rounded-2xl p-5 space-y-3">
              <p className="font-bold text-white">{editing ? "Edit Article" : "New Article"}</p>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div className="sm:col-span-2">
                  <label className="text-white/80 text-xs uppercase tracking-wider mb-1.5 block">Title *</label>
                  <input value={form.title} onChange={e => setForm(f => ({ ...f, title: e.target.value }))} placeholder="Article title"
                    className="w-full bg-white/5 border border-white/15 focus:border-yellow-500/50 rounded-xl px-4 py-2.5 text-white placeholder-white/25 outline-none text-sm" />
                </div>
                <div>
                  <label className="text-white/80 text-xs uppercase tracking-wider mb-1.5 block">Category</label>
                  <select value={form.category} onChange={e => setForm(f => ({ ...f, category: e.target.value }))}
                    className="w-full appearance-none bg-white/5 border border-white/15 rounded-xl px-4 py-2.5 text-white outline-none text-sm cursor-pointer">
                    {KB_CATEGORIES.map(c => <option key={c} value={c} className="bg-[#0d0500]">{c}</option>)}
                  </select>
                </div>
              </div>
              <div>
                <label className="text-white/80 text-xs uppercase tracking-wider mb-1.5 block">Content *</label>
                <textarea value={form.content} onChange={e => setForm(f => ({ ...f, content: e.target.value }))} rows={4}
                  placeholder="Write the article content. This is what the AI uses to answer questions."
                  className="w-full bg-white/5 border border-white/15 focus:border-yellow-500/50 rounded-xl px-4 py-3 text-white placeholder-white/25 outline-none text-sm resize-none" />
              </div>
              <div className="flex gap-3">
                <button onClick={save} disabled={saving || !form.title || !form.content}
                  className="flex items-center gap-2 bg-yellow-500 hover:bg-yellow-400 disabled:opacity-60 text-black font-bold text-sm px-5 py-2.5 rounded-xl transition-all cursor-pointer">
                  {saving ? "Saving..." : editing ? "Save Changes" : "Add Article"}
                </button>
                <button onClick={() => { setShowAdd(false); setEditing(null); }}
                  className="text-white/80 hover:text-white/70 text-sm px-4 py-2.5 rounded-xl border border-white/10 transition-all cursor-pointer">Cancel</button>
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {loading ? (
        <div className="text-center py-8 text-white/80 text-sm">Loading...</div>
      ) : (
        <div className="space-y-4">
          {Object.entries(grouped).filter(([, items]) => items.length > 0).map(([cat, items]) => (
            <div key={cat}>
              <p className="text-white/80 text-xs uppercase tracking-wider mb-2">{cat}</p>
              <div className="space-y-2">
                {items.map(a => (
                  <div key={a.id} className={`bg-white/[0.03] border rounded-xl px-4 py-3 transition-all ${a.active ? "border-white/10" : "border-white/[0.04] opacity-50"}`}>
                    <div className="flex items-start justify-between gap-3">
                      <div className="flex-1 min-w-0">
                        <p className={`font-semibold text-sm ${a.active ? "text-white" : "text-white/80"}`}>{a.title}</p>
                        <p className="text-white/80 text-xs mt-1 line-clamp-2">{a.content}</p>
                      </div>
                      <div className="flex items-center gap-1.5 flex-shrink-0">
                        <button onClick={() => toggleActive(a)} title={a.active ? "Disable" : "Enable"}
                          className={`text-xs px-2.5 py-1 rounded-lg border transition-all cursor-pointer ${a.active ? "bg-green-500/10 border-green-500/20 text-green-400" : "bg-white/5 border-white/10 text-white/80"}`}>
                          {a.active ? "On" : "Off"}
                        </button>
                        <button onClick={() => startEdit(a)} className="p-1.5 hover:bg-white/10 rounded-lg text-white/80 hover:text-white transition-all cursor-pointer"><Edit2 size={12} /></button>
                        <button onClick={() => del(a.id)} className="p-1.5 hover:bg-red-500/10 rounded-lg text-white/80 hover:text-red-400 transition-all cursor-pointer"><Trash2 size={12} /></button>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

// ─── Newsletter Section ────────────────────────────────────────────────────────
const NEWSLETTER_CITIES = ["All", "Cincinnati", "Cleveland", "Columbus", "Phoenix"];

function NewsletterSection({ adminToken }: { adminToken: string }) {
  const [subscribers, setSubscribers] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [cityTab, setCityTab] = useState("All");

  useEffect(() => {
    fetch("/api/admin/newsletter", { headers: { "x-admin-token": adminToken } })
      .then(r => r.json())
      .then(d => { setSubscribers(d.subscribers || []); setLoading(false); });
  }, [adminToken]);

  // Count per city (subscribers with no cities selected count toward all)
  const cityCount = (city: string) => {
    if (city === "All") return subscribers.length;
    return subscribers.filter(s =>
      !s.cities?.length || s.cities.includes(city)
    ).length;
  };

  const filtered = subscribers.filter(s => {
    const matchesCity = cityTab === "All" || !s.cities?.length || s.cities.includes(cityTab);
    const matchesSearch = `${s.first_name} ${s.email} ${s.phone || ""}`.toLowerCase().includes(search.toLowerCase());
    return matchesCity && matchesSearch;
  });

  const exportCSV = () => {
    const source = cityTab === "All" ? subscribers : filtered;
    const rows = [["First Name", "Email", "Phone", "Cities", "Signed Up"]];
    for (const s of source) {
      rows.push([
        s.first_name,
        s.email,
        s.phone || "",
        (s.cities?.join(", ")) || "All Cities",
        new Date(s.created_at).toLocaleDateString(),
      ]);
    }
    const csv = rows.map(r => r.map(v => `"${v}"`).join(",")).join("\n");
    const blob = new Blob([csv], { type: "text/csv" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `newsletter_${cityTab.toLowerCase().replace(" ", "_")}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-start justify-between">
        <div>
          <h2 className="font-display text-white text-3xl mb-1">NEWSLETTER</h2>
          <p className="text-white/80 text-sm">{subscribers.length} total subscriber{subscribers.length !== 1 ? "s" : ""}</p>
        </div>
        <button onClick={exportCSV}
          className="flex items-center gap-2 bg-white/5 hover:bg-white/10 border border-white/15 text-white/70 hover:text-white px-4 py-2 rounded-xl text-sm transition-all cursor-pointer">
          <Download size={14} /> Export {cityTab !== "All" ? cityTab : "All"} CSV
        </button>
      </div>

      {/* City stat cards */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        {NEWSLETTER_CITIES.filter(c => c !== "All").map(city => (
          <button key={city} onClick={() => setCityTab(city)}
            className={`rounded-xl p-4 border text-left transition-all cursor-pointer ${
              cityTab === city
                ? "bg-yellow-500/10 border-yellow-500/40"
                : "bg-white/[0.03] border-white/10 hover:border-white/20"
            }`}>
            <p className={`text-2xl font-bold ${cityTab === city ? "text-yellow-400" : "text-white"}`}>
              {cityCount(city)}
            </p>
            <p className="text-white/80 text-xs mt-0.5">{city}</p>
          </button>
        ))}
      </div>

      {/* City tabs */}
      <div className="flex gap-1 bg-white/[0.03] border border-white/10 rounded-xl p-1 w-fit">
        {NEWSLETTER_CITIES.map(city => (
          <button key={city} onClick={() => setCityTab(city)}
            className={`px-4 py-1.5 rounded-lg text-sm font-medium transition-all cursor-pointer ${
              cityTab === city
                ? "bg-yellow-500 text-black"
                : "text-white/80 hover:text-white"
            }`}>
            {city} {city !== "All" && <span className="opacity-60 text-xs">({cityCount(city)})</span>}
          </button>
        ))}
      </div>

      {/* Search */}
      <div className="relative">
        <Search size={15} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-white/80" />
        <input value={search} onChange={e => setSearch(e.target.value)}
          placeholder={`Search ${cityTab === "All" ? "all subscribers" : cityTab + " subscribers"}...`}
          className="w-full bg-white/[0.04] border border-white/10 rounded-xl pl-9 pr-4 py-2.5 text-sm text-white placeholder-white/25 outline-none focus:border-yellow-500/40" />
      </div>

      {/* Table */}
      <div className="bg-white/[0.03] border border-white/10 rounded-2xl overflow-hidden">
        {loading ? (
          <div className="flex items-center justify-center py-16 text-white/80 text-sm">Loading...</div>
        ) : filtered.length === 0 ? (
          <div className="flex items-center justify-center py-16 text-white/80 text-sm">
            {search ? "No matches found" : `No ${cityTab === "All" ? "" : cityTab + " "}subscribers yet`}
          </div>
        ) : (
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-white/10">
                <th className="text-left px-5 py-3 text-white/80 font-medium">Name</th>
                <th className="text-left px-5 py-3 text-white/80 font-medium">Email</th>
                <th className="text-left px-5 py-3 text-white/80 font-medium hidden sm:table-cell">Phone</th>
                <th className="text-left px-5 py-3 text-white/80 font-medium hidden md:table-cell">Cities</th>
                <th className="text-left px-5 py-3 text-white/80 font-medium hidden lg:table-cell">Signed Up</th>
              </tr>
            </thead>
            <tbody>
              {filtered.map((s, i) => (
                <tr key={s.id} className={`border-b border-white/5 hover:bg-white/[0.02] ${i === filtered.length - 1 ? "border-0" : ""}`}>
                  <td className="px-5 py-3 text-white font-medium">{s.first_name}</td>
                  <td className="px-5 py-3 text-white/60">{s.email}</td>
                  <td className="px-5 py-3 text-white/80 hidden sm:table-cell">{s.phone || <span className="text-white/80">—</span>}</td>
                  <td className="px-5 py-3 hidden md:table-cell">
                    {s.cities?.length
                      ? <div className="flex flex-wrap gap-1">
                          {s.cities.map((c: string) => (
                            <span key={c} className="bg-yellow-500/10 text-yellow-400 text-xs px-2 py-0.5 rounded-full">{c}</span>
                          ))}
                        </div>
                      : <span className="text-white/80 text-xs">All Cities</span>
                    }
                  </td>
                  <td className="px-5 py-3 text-white/80 hidden lg:table-cell">{new Date(s.created_at).toLocaleDateString()}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </div>
  );
}

// ─── Load In Section ────────────────────────────────────────────────────────
function LoadInEventCard({ event, adminToken }: { event: any; adminToken: string }) {
  const [loadInStart, setLoadInStart] = useState(event.load_in_start || "");
  const [loadInEnd, setLoadInEnd] = useState(event.load_in_end || "");
  const [notes, setNotes] = useState(event.load_in_notes || "");
  const [mapUrl, setMapUrl] = useState(event.load_in_map_url || "");
  const [mapUrl2, setMapUrl2] = useState(event.load_in_map_url_2 || "");
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [uploading2, setUploading2] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const fileInputRef2 = useRef<HTMLInputElement>(null);

  const save = async () => {
    setSaving(true);
    setSaved(false);
    await fetch(`/api/admin/events/${event.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json", "x-admin-token": adminToken },
      body: JSON.stringify({ load_in_start: loadInStart, load_in_end: loadInEnd, load_in_notes: notes }),
    });
    setSaving(false);
    setSaved(true);
    setTimeout(() => setSaved(false), 2000);
  };

  const uploadMap = async (file: File, slot: "1" | "2") => {
    slot === "2" ? setUploading2(true) : setUploading(true);
    try {
      const form = new FormData();
      form.append("eventId", event.id);
      form.append("file", file);
      form.append("slot", slot);
      const res = await fetch("/api/admin/events/upload-loadin-map", {
        method: "POST",
        headers: { "x-admin-token": adminToken },
        body: form,
      });
      const data = await res.json();
      if (data.url) { slot === "2" ? setMapUrl2(data.url) : setMapUrl(data.url); }
      else alert(data.error || "Upload failed");
    } catch (err: any) {
      alert("Upload error: " + err.message);
    }
    slot === "2" ? setUploading2(false) : setUploading(false);
  };

  return (
    <div className="bg-white/[0.03] border border-white/10 rounded-2xl p-5">
      <div className="flex items-center justify-between mb-4">
        <div>
          <h3 className="text-white font-bold text-lg">{event.city}</h3>
          <p className="text-white/80 text-xs">{event.date} · {event.venue}</p>
        </div>
        <span className="text-[10px] uppercase tracking-wider px-2 py-0.5 rounded-full border bg-white/5 text-white/80 border-white/10">{event.status}</span>
      </div>

      <div className="grid grid-cols-2 gap-3 mb-3">
        <div>
          <label className="block text-xs text-white/80 uppercase tracking-wider mb-1">Load-In Start</label>
          <input value={loadInStart} onChange={e => setLoadInStart(e.target.value)}
            placeholder="e.g. 12:00 PM"
            className="w-full bg-white/5 border border-white/10 rounded-lg px-3 py-2 text-sm text-white placeholder-white/30 focus:outline-none focus:border-yellow-500/50" />
        </div>
        <div>
          <label className="block text-xs text-white/80 uppercase tracking-wider mb-1">Must Be In By</label>
          <input value={loadInEnd} onChange={e => setLoadInEnd(e.target.value)}
            placeholder="e.g. 2:00 PM"
            className="w-full bg-white/5 border border-white/10 rounded-lg px-3 py-2 text-sm text-white placeholder-white/30 focus:outline-none focus:border-yellow-500/50" />
        </div>
      </div>

      <div className="mb-3">
        <label className="block text-xs text-white/80 uppercase tracking-wider mb-1">Load-In Info (shown as a paragraph on the public page)</label>
        <textarea value={notes} onChange={e => setNotes(e.target.value)} rows={4}
          placeholder="Where to park, who to check in with, booth setup rules, etc."
          className="w-full bg-white/5 border border-white/10 rounded-lg px-3 py-2 text-sm text-white placeholder-white/30 focus:outline-none focus:border-yellow-500/50" />
      </div>

      <div className="mb-3">
        <label className="block text-xs text-white/80 uppercase tracking-wider mb-1">Venue Map</label>
        {mapUrl && (
          <a href={mapUrl} target="_blank" rel="noopener noreferrer" className="block mb-2">
            <img src={mapUrl} alt="Venue map" className="max-h-48 rounded-lg border border-white/10" />
          </a>
        )}
        <input ref={fileInputRef} type="file" accept="image/*" className="hidden"
          onChange={e => { const f = e.target.files?.[0]; if (f) uploadMap(f, "1"); }} />
        <button onClick={() => fileInputRef.current?.click()} disabled={uploading}
          className="text-xs font-semibold px-3 py-1.5 rounded-lg bg-white/5 hover:bg-white/10 border border-white/15 text-white/70 disabled:opacity-50 transition-all cursor-pointer">
          {uploading ? "Uploading…" : mapUrl ? "Replace Map" : "Upload Map"}
        </button>
      </div>

      <div className="mb-4">
        <label className="block text-xs text-white/80 uppercase tracking-wider mb-1">Second Map (optional, shown below the main map)</label>
        {mapUrl2 && (
          <a href={mapUrl2} target="_blank" rel="noopener noreferrer" className="block mb-2">
            <img src={mapUrl2} alt="Second venue map" className="max-h-48 rounded-lg border border-white/10" />
          </a>
        )}
        <input ref={fileInputRef2} type="file" accept="image/*" className="hidden"
          onChange={e => { const f = e.target.files?.[0]; if (f) uploadMap(f, "2"); }} />
        <button onClick={() => fileInputRef2.current?.click()} disabled={uploading2}
          className="text-xs font-semibold px-3 py-1.5 rounded-lg bg-white/5 hover:bg-white/10 border border-white/15 text-white/70 disabled:opacity-50 transition-all cursor-pointer">
          {uploading2 ? "Uploading…" : mapUrl2 ? "Replace Second Map" : "Upload Second Map"}
        </button>
      </div>

      <button onClick={save} disabled={saving}
        className="bg-yellow-500 hover:bg-yellow-400 disabled:opacity-60 text-black font-bold px-4 py-2 rounded-xl text-sm transition-all cursor-pointer">
        {saving ? "Saving…" : saved ? "Saved ✓" : "Save"}
      </button>
    </div>
  );
}

function LoadInSection({ adminToken }: { adminToken: string }) {
  const [events, setEvents] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetch("/api/admin/events", { headers: { "x-admin-token": adminToken } })
      .then(r => r.json())
      .then(d => {
        const now = Date.now();
        // Only upcoming events need load-in info set — matches the same
        // filter the public /loadin page uses to decide what to show.
        const sorted = (d.events || [])
          .filter((e: any) => e.status !== "cancelled" && e.status !== "completed" && (!e.date_iso || new Date(e.date_iso).getTime() >= now))
          .sort((a: any, b: any) => (a.sort_order || 0) - (b.sort_order || 0));
        setEvents(sorted);
        setLoading(false);
      });
  }, [adminToken]);

  return (
    <div className="space-y-6">
      <div>
        <h2 className="font-display text-white text-3xl mb-1">LOAD IN</h2>
        <p className="text-white/80 text-sm">Set load-in windows, info, and the venue map shown on the public /loadin page for each city.</p>
      </div>
      {loading ? (
        <p className="text-white/80 text-sm">Loading…</p>
      ) : events.length === 0 ? (
        <p className="text-white/80 text-sm">No events found.</p>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          {events.map(ev => <LoadInEventCard key={ev.id} event={ev} adminToken={adminToken} />)}
        </div>
      )}
    </div>
  );
}

// ─── Vendors Section ───────────────────────────────────────────────────────────
const VENDOR_STATUS_STYLES: Record<string, string> = {
  pending:  "bg-yellow-500/10 text-yellow-400 border-yellow-500/30",
  approved: "bg-green-500/10 text-green-400 border-green-500/30",
  rejected: "bg-red-500/10 text-red-400 border-red-500/30",
  paid:     "bg-blue-500/10 text-blue-400 border-blue-500/30",
};

const KNOWN_VENDOR_CITIES = ["Cincinnati", "Cleveland", "Columbus", "Phoenix"];

function VendorsSection({ adminToken }: { adminToken: string }) {
  const [apps, setApps] = useState<any[]>([]);
  const [events, setEvents] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [selected, setSelected] = useState<any | null>(null);
  const [notes, setNotes] = useState("");
  const [saving, setSaving] = useState(false);
  const [filter, setFilter] = useState("all");
  const [resendStatus, setResendStatus] = useState("");
  const [copiedLinkId, setCopiedLinkId] = useState<string | null>(null);

  const [emailModalCity, setEmailModalCity] = useState<string | null>(null);
  const [emailSubject, setEmailSubject] = useState("");
  const [emailBody, setEmailBody] = useState("");
  const [emailAttachment, setEmailAttachment] = useState<File | null>(null);
  const [sendingCityEmail, setSendingCityEmail] = useState(false);
  const [cityEmailResult, setCityEmailResult] = useState("");

  const openEmailModal = (city: string) => {
    setEmailModalCity(city);
    setEmailSubject(`Tequila Fest ${city} — Event Details & Load-In Info`);
    setEmailBody("");
    setEmailAttachment(null);
    setCityEmailResult("");
  };

  const sendCityEmail = async () => {
    if (!emailModalCity || !emailSubject.trim() || !emailBody.trim()) return;
    setSendingCityEmail(true);
    setCityEmailResult("");
    try {
      const fd = new FormData();
      fd.set("city", emailModalCity);
      fd.set("subject", emailSubject);
      fd.set("body", emailBody);
      if (emailAttachment) fd.set("attachment", emailAttachment);
      const res = await fetch("/api/admin/vendors/email-city", {
        method: "POST",
        headers: { "x-admin-token": adminToken },
        body: fd,
      });
      const data = await res.json();
      if (res.ok) {
        setCityEmailResult(`Sent to ${data.sent} of ${data.total} paid vendor${data.total === 1 ? "" : "s"}${data.failed?.length ? ` — ${data.failed.length} failed` : ""}.`);
      } else {
        setCityEmailResult(`Error: ${data.error || "failed to send"}`);
      }
    } catch (e: any) {
      setCityEmailResult(`Error: ${e?.message || "failed to send"}`);
    }
    setSendingCityEmail(false);
  };

  const fetchApps = () => {
    fetch("/api/admin/vendors", { headers: { "x-admin-token": adminToken } })
      .then(r => r.json())
      .then(d => { setApps(d.applications || []); setLoading(false); });
  };

  useEffect(() => { fetchApps(); }, [adminToken]);

  useEffect(() => {
    fetch("/api/admin/events", { headers: { "x-admin-token": adminToken } })
      .then(r => r.json())
      .then(d => setEvents(d.events || []))
      .catch(() => {});
  }, [adminToken]);

  // City -> sorted list of {year, status, dateIso} across all events for that city
  const cityYears = KNOWN_VENDOR_CITIES.reduce((acc: Record<string, { year: number; status: string; dateIso: string }[]>, city) => {
    const rows = events
      .filter(e => e.city === city && e.date_iso)
      .map(e => ({ year: new Date(e.date_iso).getFullYear(), status: e.status, dateIso: e.date_iso }))
      .sort((a, b) => b.year - a.year);
    acc[city] = rows;
    return acc;
  }, {});

  const defaultYearForCity = (city: string): number => {
    const rows = cityYears[city] || [];
    const upcoming = rows.find(r => r.status !== "completed");
    return (upcoming || rows[0])?.year ?? new Date().getFullYear();
  };

  const [cardYear, setCardYear] = useState<Record<string, number>>({});
  useEffect(() => {
    if (!events.length) return;
    setCardYear(prev => {
      const next = { ...prev };
      for (const city of KNOWN_VENDOR_CITIES) {
        if (next[city] == null) next[city] = defaultYearForCity(city);
      }
      return next;
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [events]);

  const counts = {
    all:      apps.length,
    pending:  apps.filter(a => a.status === "pending").length,
    approved: apps.filter(a => a.status === "approved").length,
    paid:     apps.filter(a => a.paid).length,
    rejected: apps.filter(a => a.status === "rejected").length,
  };

  const filtered = filter === "all" ? apps : filter === "paid" ? apps.filter(a => a.paid) : apps.filter(a => a.status === filter);

  const updateStatus = async (id: string, status: string) => {
    setSaving(true);
    const res = await fetch("/api/admin/vendors", {
      method: "PATCH",
      headers: { "Content-Type": "application/json", "x-admin-token": adminToken },
      body: JSON.stringify({ id, status, admin_notes: notes }),
    });
    const data = await res.json();
    setSaving(false);
    if (data.application) {
      setApps(prev => prev.map(a => a.id === id ? data.application : a));
      setSelected(data.application);
    }
    if (data.error) setResendStatus(`Error: ${data.error}`);
  };

  const resendPaymentLink = async (id: string) => {
    setSaving(true);
    setResendStatus("");
    try {
      const res = await fetch("/api/admin/vendors/resend-payment-link", {
        method: "POST",
        headers: { "Content-Type": "application/json", "x-admin-token": adminToken },
        body: JSON.stringify({ id }),
      });
      const data = await res.json();
      if (res.ok) {
        setResendStatus("Payment link resent");
        fetchApps();
      } else {
        setResendStatus(`Error: ${data.error || "failed to resend"}`);
      }
    } catch (e: any) {
      setResendStatus(`Error: ${e?.message || "failed to resend"}`);
    }
    setSaving(false);
  };

  const generateAndCopyLink = async (id: string) => {
    setSaving(true);
    setResendStatus("");
    try {
      const res = await fetch("/api/admin/vendors/generate-payment-link", {
        method: "POST",
        headers: { "Content-Type": "application/json", "x-admin-token": adminToken },
        body: JSON.stringify({ id }),
      });
      const data = await res.json();
      if (res.ok && data.payment_link) {
        await navigator.clipboard.writeText(data.payment_link);
        setResendStatus("Fresh link copied to clipboard — no email sent");
        fetchApps();
      } else {
        setResendStatus(`Error: ${data.error || "failed to generate link"}`);
      }
    } catch (e: any) {
      setResendStatus(`Error: ${e?.message || "failed to generate link"}`);
    }
    setSaving(false);
  };

  const resendConfirmation = async (id: string) => {
    setSaving(true);
    setResendStatus("");
    try {
      const res = await fetch("/api/admin/vendors/resend-confirmation", {
        method: "POST",
        headers: { "Content-Type": "application/json", "x-admin-token": adminToken },
        body: JSON.stringify({ id }),
      });
      const data = await res.json();
      setResendStatus(res.ok ? "Confirmation email resent" : `Error: ${data.error || "failed to resend"}`);
    } catch (e: any) {
      setResendStatus(`Error: ${e?.message || "failed to resend"}`);
    }
    setSaving(false);
  };

  const [resendingAll, setResendingAll] = useState(false);
  const [resendAllStatus, setResendAllStatus] = useState("");


  const unpaidApprovedCount = apps.filter(a => a.status === "approved" && !a.paid).length;

  // Upcoming (non-completed) city+year options, for the resend-all city filter —
  // sourced from real events, not from whichever vendors happen to be unpaid
  // right now, so a city with zero current unpaid vendors still shows up.
  const upcomingCityOptions = KNOWN_VENDOR_CITIES
    .map(city => {
      const upcoming = (cityYears[city] || []).find(r => r.status !== "completed");
      return upcoming ? { city, year: upcoming.year } : null;
    })
    .filter((x): x is { city: string; year: number } => x !== null);
  const [resendCity, setResendCity] = useState<string>("");

  // Vendors paid for a given city+year — a vendor can register for multiple
  // cities (apps.cities is an array). vendor_applications has no event/year
  // column, so the year is inferred from when they actually paid (falls back
  // to when they applied, for the rare paid-with-no-paid_at row).
  const getPaidRows = (city: string, year: number) =>
    apps
      .filter(a => a.paid && (a.cities || []).includes(city) && new Date(a.paid_at || a.created_at).getFullYear() === year)
      .map(a => ({ business_name: a.business_name, name: a.name, phone: a.phone, stripe_payment_intent_id: a.stripe_payment_intent_id }));

  // Email Paid Vendors sends to every paid vendor for the city across ALL
  // years (matches /api/admin/vendors/email-city, which has no year filter).
  const allPaidCountForCity = (city: string) => apps.filter(a => a.paid && (a.cities || []).includes(city)).length;

  const PAID_PAGE_SIZE = 4;
  const [cityPage, setCityPage] = useState<Record<string, number>>({});

  const exportVendorPdf = async (onlyCity?: string) => {
    const { jsPDF } = await import("jspdf");
    const autoTable = (await import("jspdf-autotable")).default;
    const doc = new jsPDF();
    const cities = onlyCity ? [onlyCity] : KNOWN_VENDOR_CITIES;
    let first = true;

    for (const city of cities) {
      const year = cardYear[city] ?? defaultYearForCity(city);
      const rows = getPaidRows(city, year);
      if (rows.length === 0) continue;
      if (!first) doc.addPage();
      first = false;

      doc.setFontSize(16);
      doc.text(`Tequila Fest ${city} ${year} — Vendor List`, 14, 18);
      doc.setFontSize(10);
      doc.setTextColor(120);
      doc.text(`${rows.length} paid vendor${rows.length === 1 ? "" : "s"} · Generated ${new Date().toLocaleDateString()}`, 14, 25);
      doc.setTextColor(0);

      autoTable(doc, {
        startY: 32,
        head: [["Business Name", "Contact Name", "Phone"]],
        body: rows.map(v => [v.business_name || "", v.name || "", v.phone || ""]),
        headStyles: { fillColor: [245, 166, 35], textColor: [20, 10, 0] },
        styles: { fontSize: 10 },
      });
    }

    if (first) return; // nothing to export
    doc.save(onlyCity ? `vendors-${onlyCity.toLowerCase().replace(/\s+/g, "-")}.pdf` : "vendors-all-cities.pdf");
  };

  const resendAllUnpaid = async () => {
    const matched = upcomingCityOptions.find(o => o.city === resendCity);
    const label = matched ? `all approved, unpaid ${matched.city} ${matched.year} vendors` : "all approved, unpaid vendors for upcoming events";
    if (!confirm(`Resend the payment link email to ${label}?`)) return;
    setResendingAll(true);
    setResendAllStatus("");
    try {
      const res = await fetch("/api/admin/vendors/resend-all-unpaid", {
        method: "POST",
        headers: { "Content-Type": "application/json", "x-admin-token": adminToken },
        body: JSON.stringify(resendCity ? { city: resendCity } : {}),
      });
      const data = await res.json();
      if (res.ok) {
        setResendAllStatus(`Sent ${data.sent} email${data.sent === 1 ? "" : "s"}${data.failed?.length ? ` — ${data.failed.length} failed` : ""}`);
        fetchApps();
      } else {
        setResendAllStatus(`Error: ${data.error || "failed"}`);
      }
    } catch (e: any) {
      setResendAllStatus(`Error: ${e?.message || "failed"}`);
    }
    setResendingAll(false);
  };

  return (
    <div className="space-y-6">
      <div className="flex items-start justify-between gap-4 flex-wrap">
        <div>
          <h2 className="font-display text-white text-3xl mb-1">VENDORS</h2>
          <p className="text-white/80 text-sm">{apps.length} application{apps.length !== 1 ? "s" : ""}</p>
        </div>
        <button onClick={() => exportVendorPdf()}
          className="bg-white/5 hover:bg-white/10 border border-white/15 text-white/70 font-semibold px-4 py-2 rounded-xl text-sm transition-all cursor-pointer">
          📄 Export PDF (All Cities)
        </button>
        {unpaidApprovedCount > 0 && (
          <div className="text-right">
            <div className="flex items-center gap-2 justify-end">
              {upcomingCityOptions.length > 1 && (
                <select value={resendCity} onChange={e => setResendCity(e.target.value)}
                  className="bg-black/40 border border-white/15 text-white/70 text-sm rounded-xl px-2 py-2 cursor-pointer">
                  <option value="">All upcoming cities</option>
                  {upcomingCityOptions.map(o => <option key={o.city} value={o.city}>{o.city} {o.year} only</option>)}
                </select>
              )}
              <button onClick={resendAllUnpaid} disabled={resendingAll}
                className="bg-white/5 hover:bg-white/10 border border-white/15 disabled:opacity-60 text-white/70 font-semibold px-4 py-2 rounded-xl text-sm transition-all cursor-pointer">
                {resendingAll ? "Sending…" : `Resend Payment Link to Unpaid (${unpaidApprovedCount})`}
              </button>
            </div>
            <p className="text-white text-xs mt-1.5">Past events (e.g. completed cities) are always skipped automatically.</p>
            {resendAllStatus && (
              <p className={`text-xs mt-1.5 ${resendAllStatus.startsWith("Error") ? "text-red-400" : "text-green-400"}`}>{resendAllStatus}</p>
            )}
          </div>
        )}
      </div>

      {/* Paid vendors by city — one card per known city, always shown, with a
          year selector since vendor_applications has no direct event/year
          link (inferred from paid_at) and cities can host multiple years. */}
      {!loading && (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {KNOWN_VENDOR_CITIES.map(city => {
            const years = cityYears[city] || [];
            const year = cardYear[city] ?? defaultYearForCity(city);
            const rows = getPaidRows(city, year);
            const page = cityPage[city] || 0;
            const totalPages = Math.max(1, Math.ceil(rows.length / PAID_PAGE_SIZE));
            const visible = rows.slice(page * PAID_PAGE_SIZE, (page + 1) * PAID_PAGE_SIZE);
            return (
              <div key={city} className="bg-white/[0.03] border border-white/10 rounded-2xl p-5">
                <div className="flex items-center justify-between mb-3 gap-2">
                  <h3 className="text-white font-bold text-sm uppercase tracking-wider truncate">{city}</h3>
                  {years.length > 1 ? (
                    <select value={year}
                      onChange={e => { setCardYear(p => ({ ...p, [city]: Number(e.target.value) })); setCityPage(p => ({ ...p, [city]: 0 })); }}
                      className="bg-black/40 border border-white/15 text-white/70 text-xs rounded-lg px-1.5 py-1 cursor-pointer flex-shrink-0">
                      {years.map(y => <option key={y.year} value={y.year}>{y.year}{y.status === "completed" ? " (past)" : ""}</option>)}
                    </select>
                  ) : (
                    <span className="text-white/80 text-xs flex-shrink-0">{year}</span>
                  )}
                </div>
                <div className="flex items-center gap-2 mb-3 flex-wrap">
                  <span className="text-xs font-bold px-2.5 py-0.5 rounded-full border bg-green-500/15 text-green-400 border-green-500/30">
                    {rows.length} Paid
                  </span>
                  <button onClick={() => exportVendorPdf(city)}
                    className="text-xs font-semibold px-2.5 py-0.5 rounded-full border bg-white/5 text-white/60 border-white/15 hover:bg-white/10 transition-all cursor-pointer">
                    📄 PDF
                  </button>
                  <button onClick={() => openEmailModal(city)}
                    className="text-xs font-semibold px-2.5 py-0.5 rounded-full border bg-yellow-500/10 text-yellow-400 border-yellow-500/25 hover:bg-yellow-500/20 transition-all cursor-pointer">
                    ✉ Email
                  </button>
                </div>
                {rows.length === 0 ? (
                  <p className="text-white/80 text-xs py-2">No paid vendors yet for {year}.</p>
                ) : (
                  <div className="space-y-2">
                    {visible.map((v, i) => (
                      <div key={i} className="border-b border-white/5 pb-1.5 last:border-0 last:pb-0 flex items-center justify-between gap-2">
                        <div className="min-w-0">
                          <p className="text-white/80 text-sm font-medium truncate">{v.business_name}</p>
                          <p className="text-white/80 text-xs truncate">{v.name}</p>
                        </div>
                        {v.stripe_payment_intent_id && (
                          <a href={`https://dashboard.stripe.com/payments/${v.stripe_payment_intent_id}`} target="_blank" rel="noopener noreferrer"
                            className="text-[11px] text-yellow-500/70 hover:text-yellow-400 underline underline-offset-2 flex-shrink-0">Stripe</a>
                        )}
                      </div>
                    ))}
                  </div>
                )}
                {totalPages > 1 && (
                  <div className="flex items-center justify-between mt-3 pt-2 border-t border-white/5">
                    <button onClick={() => setCityPage(p => ({ ...p, [city]: Math.max(0, page - 1) }))}
                      disabled={page === 0}
                      className="text-xs text-white/80 hover:text-white disabled:opacity-30 disabled:cursor-not-allowed cursor-pointer">
                      ← Prev
                    </button>
                    <span className="text-[11px] text-white/80">{page + 1} / {totalPages}</span>
                    <button onClick={() => setCityPage(p => ({ ...p, [city]: Math.min(totalPages - 1, page + 1) }))}
                      disabled={page >= totalPages - 1}
                      className="text-xs text-white/80 hover:text-white disabled:opacity-30 disabled:cursor-not-allowed cursor-pointer">
                      Next →
                    </button>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}

      {/* ── EMAIL PAID VENDORS BY CITY MODAL ── */}
      <AnimatePresence>
        {emailModalCity && (
          <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
            className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/70 backdrop-blur-sm"
            onClick={e => { if (e.target === e.currentTarget) setEmailModalCity(null); }}>
            <motion.div initial={{ scale: 0.95, y: 20 }} animate={{ scale: 1, y: 0 }} exit={{ scale: 0.95, y: 20 }}
              className="bg-[#0d0500] border border-white/10 rounded-2xl p-6 w-full max-w-xl max-h-[90vh] overflow-y-auto">
              <div className="flex items-center justify-between mb-1">
                <h3 className="text-lg font-semibold text-white">Email Paid Vendors — {emailModalCity}</h3>
                <button onClick={() => setEmailModalCity(null)} className="text-white/80 hover:text-white cursor-pointer"><X size={18} /></button>
              </div>
              <p className="text-white/80 text-xs mb-5">
                Sends to all {emailModalCity ? allPaidCountForCity(emailModalCity) : 0} paid vendor{(emailModalCity ? allPaidCountForCity(emailModalCity) : 0) === 1 ? "" : "s"} in {emailModalCity} (all years), from vendors@mail.tequilafestusa.com. Replies land in the Vendors inbox.
              </p>
              <div className="space-y-4">
                <div>
                  <label className="block text-xs text-white/80 uppercase tracking-wider mb-1">Subject</label>
                  <input value={emailSubject} onChange={e => setEmailSubject(e.target.value)}
                    className="w-full bg-white/5 border border-white/10 rounded-lg px-3 py-2 text-sm text-white placeholder-white/30 focus:outline-none focus:border-yellow-500/50"
                    placeholder="Event details subject line" />
                </div>
                <div>
                  <label className="block text-xs text-white/80 uppercase tracking-wider mb-1">Message</label>
                  <textarea value={emailBody} onChange={e => setEmailBody(e.target.value)} rows={8}
                    className="w-full bg-white/5 border border-white/10 rounded-lg px-3 py-2 text-sm text-white placeholder-white/30 focus:outline-none focus:border-yellow-500/50"
                    placeholder="Load-in time, venue directions, booth assignment, anything vendors need to know. Blank lines start a new paragraph." />
                </div>
                <div>
                  <label className="block text-xs text-white/80 uppercase tracking-wider mb-1">Attachment (map, PDF, image — optional)</label>
                  <input type="file" onChange={e => setEmailAttachment(e.target.files?.[0] || null)}
                    className="w-full text-sm text-white/60 file:mr-3 file:py-2 file:px-3 file:rounded-lg file:border-0 file:bg-white/10 file:text-white/70 file:text-xs file:font-semibold hover:file:bg-white/15 file:cursor-pointer cursor-pointer" />
                  {emailAttachment && <p className="text-white/80 text-xs mt-1">{emailAttachment.name} ({(emailAttachment.size / 1024 / 1024).toFixed(2)} MB)</p>}
                </div>
                {cityEmailResult && (
                  <p className={`text-sm ${cityEmailResult.startsWith("Error") ? "text-red-400" : "text-green-400"}`}>{cityEmailResult}</p>
                )}
                <div className="flex gap-3 pt-2">
                  <button onClick={() => setEmailModalCity(null)} className="flex-1 py-2.5 border border-white/10 text-white/80 rounded-xl text-sm hover:text-white transition-all cursor-pointer">Cancel</button>
                  <button onClick={sendCityEmail} disabled={sendingCityEmail || !emailSubject.trim() || !emailBody.trim()}
                    className="flex-1 py-2.5 bg-yellow-500 hover:bg-yellow-400 text-black font-semibold rounded-xl text-sm transition-all cursor-pointer disabled:opacity-40">
                    {sendingCityEmail ? "Sending…" : `Send to ${emailModalCity ? allPaidCountForCity(emailModalCity) : 0} Vendor${(emailModalCity ? allPaidCountForCity(emailModalCity) : 0) === 1 ? "" : "s"}`}
                  </button>
                </div>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Filter tabs */}
      <div className="flex flex-wrap gap-2">
        {(["all","pending","approved","paid","rejected"] as const).map(tab => (
          <button key={tab} onClick={() => setFilter(tab)}
            className={`px-4 py-1.5 rounded-full text-sm font-medium border transition-all cursor-pointer ${
              filter === tab ? "bg-yellow-500 border-yellow-500 text-black" : "bg-white/[0.03] border-white/10 text-white/80 hover:text-white"
            }`}>
            {tab.charAt(0).toUpperCase() + tab.slice(1)} <span className="opacity-60">({counts[tab]})</span>
          </button>
        ))}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-5 gap-4">
        {/* List */}
        <div className="lg:col-span-2 space-y-2">
          {loading ? (
            <div className="text-white/80 text-sm py-8 text-center">Loading...</div>
          ) : filtered.length === 0 ? (
            <div className="text-white/80 text-sm py-8 text-center">No {filter === "all" ? "" : filter} applications</div>
          ) : filtered.map(app => (
            <button key={app.id} onClick={() => { setSelected(app); setNotes(app.admin_notes || ""); }}
              className={`w-full text-left p-4 rounded-xl border transition-all cursor-pointer ${
                selected?.id === app.id ? "bg-yellow-500/10 border-yellow-500/30" : "bg-white/[0.03] border-white/10 hover:border-white/20"
              }`}>
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <p className="text-white font-semibold text-sm truncate">{app.business_name}</p>
                  <p className="text-white/80 text-xs mt-0.5">{app.name} · {app.vendor_type}</p>
                  <p className="text-white/80 text-xs mt-0.5">{app.cities?.join(", ")}</p>
                </div>
                <div className="flex flex-col items-end gap-1 flex-shrink-0">
                  <span className={`text-xs font-bold px-2 py-0.5 rounded-full border uppercase ${VENDOR_STATUS_STYLES[app.paid ? "paid" : app.status] || VENDOR_STATUS_STYLES.pending}`}>
                    {app.paid ? "Paid" : app.status}
                  </span>
                  <span className="text-white/80 text-xs">{new Date(app.created_at).toLocaleDateString()}</span>
                </div>
              </div>
            </button>
          ))}
        </div>

        {/* Detail panel */}
        <div className="lg:col-span-3">
          {!selected ? (
            <div className="bg-white/[0.02] border border-white/10 rounded-2xl p-8 text-center text-white/80 text-sm h-full flex items-center justify-center">
              Select an application to review
            </div>
          ) : (
            <div className="bg-white/[0.03] border border-white/10 rounded-2xl p-6 space-y-5">
              {/* Header */}
              <div className="flex items-start justify-between">
                <div>
                  <h3 className="text-white font-bold text-xl">{selected.business_name}</h3>
                  <p className="text-white/80 text-sm">{selected.vendor_type}</p>
                </div>
                <span className={`text-xs font-bold px-3 py-1 rounded-full border uppercase ${VENDOR_STATUS_STYLES[selected.paid ? "paid" : selected.status] || VENDOR_STATUS_STYLES.pending}`}>
                  {selected.paid ? "Paid" : selected.status}
                </span>
              </div>

              {/* Info grid */}
              <div className="grid grid-cols-2 gap-3 text-sm">
                {[
                  ["Contact", selected.name],
                  ["Email", selected.email],
                  ["Phone", selected.phone || "—"],
                  ["Cities", selected.cities?.join(", ") || "—"],
                  ["Fee", `$${150 * (selected.cities?.length || 1)} (${selected.cities?.length || 1} city × $150)`],
                  ["Applied", new Date(selected.created_at).toLocaleDateString()],
                ].map(([label, value]) => (
                  <div key={label} className="bg-white/[0.03] border border-white/8 rounded-xl px-4 py-3">
                    <p className="text-white/80 text-xs uppercase tracking-wider mb-1">{label}</p>
                    <p className="text-white/80 font-medium break-all">{value}</p>
                  </div>
                ))}
              </div>

              {/* Description */}
              {selected.description && (
                <div className="bg-white/[0.03] border border-white/8 rounded-xl px-4 py-3">
                  <p className="text-white/80 text-xs uppercase tracking-wider mb-1">Description</p>
                  <p className="text-white/70 text-sm leading-relaxed">{selected.description}</p>
                </div>
              )}

              {/* Payment link + email tracking */}
              {selected.payment_link ? (
                <div className="bg-blue-500/10 border border-blue-500/20 rounded-xl px-4 py-3 space-y-3">
                  <div className="flex items-center justify-between gap-3">
                    <div>
                      <p className="text-blue-400 text-xs font-bold uppercase tracking-wider">Payment Link Sent</p>
                      <p className="text-white/80 text-xs mt-0.5">Stripe checkout link was emailed to vendor</p>
                    </div>
                    <div className="flex items-center gap-3 flex-shrink-0">
                      <button
                        onClick={() => {
                          navigator.clipboard.writeText(selected.payment_link);
                          setCopiedLinkId(selected.id);
                          setTimeout(() => setCopiedLinkId(null), 1800);
                        }}
                        className="text-blue-400 hover:text-blue-300 text-xs underline cursor-pointer">
                        {copiedLinkId === selected.id ? "Copied!" : "Copy Link"}
                      </button>
                      <a href={selected.payment_link} target="_blank" rel="noopener noreferrer"
                        className="text-blue-400 hover:text-blue-300 text-xs underline">View Link</a>
                    </div>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    <span className={`text-xs font-semibold px-2 py-1 rounded-full border ${selected.approval_email_sent_at ? "bg-white/10 border-white/20 text-white/70" : "bg-white/5 border-white/10 text-white/80"}`}>
                      Sent{selected.approval_email_sent_at ? ` · ${new Date(selected.approval_email_sent_at).toLocaleString()}` : ""}
                    </span>
                    <span className={`text-xs font-semibold px-2 py-1 rounded-full border ${selected.approval_email_delivered_at ? "bg-green-500/15 border-green-500/25 text-green-400" : "bg-white/5 border-white/10 text-white/80"}`}>
                      Delivered{selected.approval_email_delivered_at ? ` · ${new Date(selected.approval_email_delivered_at).toLocaleString()}` : ""}
                    </span>
                    <span className={`text-xs font-semibold px-2 py-1 rounded-full border ${selected.approval_email_opened_at ? "bg-yellow-500/15 border-yellow-500/25 text-yellow-400" : "bg-white/5 border-white/10 text-white/80"}`}>
                      Opened{selected.approval_email_open_count ? ` · ${selected.approval_email_open_count}×` : ""}
                    </span>
                    <span className={`text-xs font-semibold px-2 py-1 rounded-full border ${selected.approval_email_clicked_at ? "bg-blue-500/15 border-blue-500/25 text-blue-400" : "bg-white/5 border-white/10 text-white/80"}`}>
                      Clicked{selected.approval_email_click_count ? ` · ${selected.approval_email_click_count}×` : ""}
                    </span>
                    {selected.approval_email_bounced_at && (
                      <span className="text-xs font-semibold px-2 py-1 rounded-full border bg-red-500/15 border-red-500/25 text-red-400">
                        Bounced · {new Date(selected.approval_email_bounced_at).toLocaleString()}
                      </span>
                    )}
                  </div>
                </div>
              ) : selected.status === "approved" ? (
                <div className="bg-red-500/10 border border-red-500/20 rounded-xl px-4 py-3">
                  <p className="text-red-400 text-xs font-bold uppercase tracking-wider">No Payment Link On File</p>
                  <p className="text-white/80 text-xs mt-0.5">This vendor was approved but the payment link/email never went out — use Resend below.</p>
                </div>
              ) : null}
              {resendStatus && (
                <p className={`text-xs ${resendStatus.startsWith("Error") ? "text-red-400" : "text-green-400"}`}>{resendStatus}</p>
              )}

              {/* Admin notes */}
              <div>
                <label className="text-white/80 text-xs uppercase tracking-wider block mb-1.5">Admin Notes (included in rejection email)</label>
                <textarea value={notes} onChange={e => setNotes(e.target.value)} rows={3}
                  className="w-full bg-white/5 border border-white/15 focus:border-yellow-500/40 rounded-xl px-3 py-2.5 text-white text-sm outline-none resize-none placeholder-white/20"
                  placeholder="Optional notes for vendor..." />
              </div>

              {/* Actions */}
              {selected.status === "pending" && (
                <div className="flex gap-3">
                  <button onClick={() => updateStatus(selected.id, "approved")} disabled={saving}
                    className="flex-1 bg-green-500 hover:bg-green-400 disabled:opacity-60 text-black font-bold py-2.5 rounded-xl text-sm transition-all cursor-pointer">
                    {saving ? "Processing..." : "✓ Approve & Send Payment Link"}
                  </button>
                  <button onClick={() => updateStatus(selected.id, "rejected")} disabled={saving}
                    className="flex-1 bg-red-500/20 hover:bg-red-500/30 border border-red-500/30 disabled:opacity-60 text-red-400 font-bold py-2.5 rounded-xl text-sm transition-all cursor-pointer">
                    ✗ Reject
                  </button>
                </div>
              )}
              {selected.status === "approved" && !selected.paid && (
                <div className="flex gap-3">
                  <button onClick={() => updateStatus(selected.id, "rejected")} disabled={saving}
                    className="bg-red-500/20 hover:bg-red-500/30 border border-red-500/30 text-red-400 font-bold py-2.5 px-4 rounded-xl text-sm transition-all cursor-pointer">
                    Reject
                  </button>
                </div>
              )}
              {selected.status === "rejected" && (
                <button onClick={() => updateStatus(selected.id, "approved")} disabled={saving}
                  className="w-full bg-green-500/20 hover:bg-green-500/30 border border-green-500/30 text-green-400 font-bold py-2.5 rounded-xl text-sm transition-all cursor-pointer">
                  Re-approve & Send Payment Link
                </button>
              )}
              {selected.status === "approved" && (
                <div className="flex gap-3">
                  <button onClick={() => resendPaymentLink(selected.id)} disabled={saving}
                    className="flex-1 bg-white/5 hover:bg-white/10 border border-white/15 text-white/60 font-bold py-2.5 rounded-xl text-sm transition-all cursor-pointer">
                    {saving ? "Sending..." : "Resend Payment Link"}
                  </button>
                  <button onClick={() => generateAndCopyLink(selected.id)} disabled={saving}
                    className="flex-1 bg-yellow-500/10 hover:bg-yellow-500/20 border border-yellow-500/30 text-yellow-400 font-bold py-2.5 rounded-xl text-sm transition-all cursor-pointer">
                    {saving ? "Generating..." : "Generate & Copy Link"}
                  </button>
                </div>
              )}
              {selected.paid && (
                <button onClick={() => resendConfirmation(selected.id)} disabled={saving}
                  className="w-full bg-white/5 hover:bg-white/10 border border-white/15 text-white/60 font-bold py-2.5 rounded-xl text-sm transition-all cursor-pointer">
                  {saving ? "Sending..." : "Resend Vendor Confirmation Email"}
                </button>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

// ─── Media Partners Section ────────────────────────────────────────────────────
interface MediaAllocation {
  id: string;
  event_id: string;
  ticket_type: string;
  quota: number;
  issued_count: number;
  events: { city: string; state: string; date: string; slug: string } | null;
}
interface MediaPartner {
  id: string;
  company_name: string;
  contact_name: string | null;
  email: string;
  status: string;
  created_at: string;
  media_partner_allocations: MediaAllocation[];
}

function MediaPartnersSection({ adminToken, events }: { adminToken: string; events: EventRow[] }) {
  const headers = { "x-admin-token": adminToken };
  const [partners, setPartners] = useState<MediaPartner[]>([]);
  const [loading, setLoading] = useState(true);
  const [selected, setSelected] = useState<MediaPartner | null>(null);
  const [showAdd, setShowAdd] = useState(false);
  const [form, setForm] = useState({ company_name: "", contact_name: "", email: "" });
  const [saving, setSaving] = useState(false);
  const [status, setStatus] = useState("");

  const [allocEventId, setAllocEventId] = useState("");
  const [typeQuotas, setTypeQuotas] = useState<Record<string, string>>({});
  const [savingAlloc, setSavingAlloc] = useState(false);
  const [allocStatus, setAllocStatus] = useState("");

  const allocEvent = events.find(e => e.id === allocEventId) || null;

  // When the event changes, prefill quota inputs with whatever this partner
  // already has allocated for that event, so admin can see & adjust existing
  // ticket types instead of only adding new ones.
  const handleEventChange = (eventId: string) => {
    setAllocEventId(eventId);
    const ev = events.find(e => e.id === eventId);
    const prefill: Record<string, string> = {};
    (ev?.ticket_types || []).forEach(tt => {
      const existing = selected?.media_partner_allocations?.find(a => a.event_id === eventId && a.ticket_type === tt.name);
      prefill[tt.name] = existing ? String(existing.quota) : "";
    });
    setTypeQuotas(prefill);
  };

  const fetchPartners = useCallback(async () => {
    setLoading(true);
    const res = await fetch("/api/admin/media-partners", { headers });
    if (res.ok) {
      const data = await res.json();
      setPartners(data.partners || []);
      if (selected) {
        const refreshed = (data.partners || []).find((p: MediaPartner) => p.id === selected.id);
        if (refreshed) setSelected(refreshed);
      }
    }
    setLoading(false);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [adminToken]);

  useEffect(() => { fetchPartners(); }, [fetchPartners]);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setStatus("");
    try {
      const res = await fetch("/api/admin/media-partners", {
        method: "POST",
        headers: { ...headers, "Content-Type": "application/json" },
        body: JSON.stringify(form),
      });
      const data = await res.json();
      if (res.ok) {
        setStatus("Media partner created — login sent via email");
        setForm({ company_name: "", contact_name: "", email: "" });
        setShowAdd(false);
        fetchPartners();
      } else {
        setStatus(`Error: ${data.error || "failed to create"}`);
      }
    } catch (e: any) {
      setStatus(`Error: ${e?.message || "failed to create"}`);
    }
    setSaving(false);
  };

  const handleAddAllocation = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selected || !allocEventId) return;
    const rows = Object.entries(typeQuotas).filter(([, v]) => v.trim() !== "" && parseInt(v) > 0);
    if (rows.length === 0) {
      alert("Enter a quota for at least one ticket type");
      return;
    }
    setSavingAlloc(true);
    setAllocStatus("");
    try {
      const results = await Promise.all(rows.map(([ticket_type, quota]) =>
        fetch("/api/admin/media-partners/allocations", {
          method: "POST",
          headers: { ...headers, "Content-Type": "application/json" },
          body: JSON.stringify({ media_partner_id: selected.id, event_id: allocEventId, ticket_type, quota: parseInt(quota) }),
        })
      ));
      const failed = results.filter(r => !r.ok);
      if (failed.length) {
        setAllocStatus(`Error: ${failed.length} of ${rows.length} allocation(s) failed to save`);
      } else {
        setAllocStatus(`Saved ${rows.length} ticket type${rows.length > 1 ? "s" : ""} for ${allocEvent?.city}`);
        setTimeout(() => setAllocStatus(""), 3000);
      }
      fetchPartners();
    } catch (e: any) {
      setAllocStatus(`Error: ${e?.message || "failed to add allocations"}`);
    }
    setSavingAlloc(false);
  };

  const handleDeleteAllocation = async (id: string) => {
    if (!confirm("Remove this ticket allocation?")) return;
    await fetch("/api/admin/media-partners/allocations", {
      method: "DELETE",
      headers: { ...headers, "Content-Type": "application/json" },
      body: JSON.stringify({ id }),
    });
    fetchPartners();
  };

  const [editingAllocId, setEditingAllocId] = useState<string | null>(null);
  const [editingQuota, setEditingQuota] = useState("");
  const [savingEditAlloc, setSavingEditAlloc] = useState(false);

  const startEditAllocation = (a: MediaAllocation) => {
    setEditingAllocId(a.id);
    setEditingQuota(String(a.quota));
  };

  const saveEditAllocation = async (a: MediaAllocation) => {
    if (!selected) return;
    const newQuota = parseInt(editingQuota);
    if (!newQuota || newQuota < a.issued_count) {
      alert(`Quota must be a number and at least ${a.issued_count} (already issued)`);
      return;
    }
    setSavingEditAlloc(true);
    try {
      const res = await fetch("/api/admin/media-partners/allocations", {
        method: "POST",
        headers: { ...headers, "Content-Type": "application/json" },
        body: JSON.stringify({ media_partner_id: selected.id, event_id: a.event_id, ticket_type: a.ticket_type, quota: newQuota }),
      });
      if (res.ok) {
        setEditingAllocId(null);
        fetchPartners();
      } else {
        const data = await res.json();
        alert(`Error: ${data.error || "failed to update quota"}`);
      }
    } catch (e: any) {
      alert(`Error: ${e?.message || "failed to update quota"}`);
    }
    setSavingEditAlloc(false);
  };

  const handleDeletePartner = async (id: string) => {
    if (!confirm("Delete this media partner? They will lose portal access.")) return;
    await fetch("/api/admin/media-partners", {
      method: "DELETE",
      headers: { ...headers, "Content-Type": "application/json" },
      body: JSON.stringify({ id }),
    });
    setSelected(null);
    fetchPartners();
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="font-display text-white text-3xl mb-1">MEDIA PARTNERS</h2>
          <p className="text-white/80 text-sm">Radio, news, and other outlets that give away contest-winner tickets</p>
        </div>
        <button onClick={() => setShowAdd(true)} className="flex items-center gap-2 bg-yellow-500 hover:bg-yellow-400 text-black text-sm font-semibold px-4 py-2 rounded-xl transition-all cursor-pointer">
          <Plus size={15} /> Add Partner
        </button>
      </div>

      {status && <p className={`text-sm ${status.startsWith("Error") ? "text-red-400" : "text-green-400"}`}>{status}</p>}

      <div className="grid grid-cols-1 lg:grid-cols-5 gap-4">
        <div className="lg:col-span-2 space-y-2">
          {loading ? (
            <div className="text-white/80 text-sm py-8 text-center">Loading...</div>
          ) : partners.length === 0 ? (
            <div className="text-white/80 text-sm py-8 text-center">No media partners yet.</div>
          ) : partners.map(p => (
            <button key={p.id} onClick={() => setSelected(p)}
              className={`w-full text-left p-4 rounded-xl border transition-all cursor-pointer ${selected?.id === p.id ? "bg-yellow-500/10 border-yellow-500/30" : "bg-white/[0.03] border-white/10 hover:border-white/20"}`}>
              <p className="text-white font-semibold text-sm">{p.company_name}</p>
              <p className="text-white/80 text-xs mt-0.5">{p.contact_name} · {p.email}</p>
              <p className="text-white/80 text-xs mt-1">{p.media_partner_allocations?.length || 0} allocation(s)</p>
            </button>
          ))}
        </div>

        <div className="lg:col-span-3">
          {!selected ? (
            <div className="bg-white/[0.02] border border-white/10 rounded-2xl p-8 text-center text-white/80 text-sm h-full flex items-center justify-center">
              Select a media partner to manage their ticket allocations
            </div>
          ) : (
            <div className="bg-white/[0.03] border border-white/10 rounded-2xl p-6 space-y-5">
              <div className="flex items-start justify-between">
                <div>
                  <h3 className="text-white font-bold text-xl">{selected.company_name}</h3>
                  <p className="text-white/80 text-sm">{selected.contact_name} · {selected.email}</p>
                </div>
                <button onClick={() => handleDeletePartner(selected.id)} className="p-1.5 text-white/80 hover:text-red-400 transition-colors cursor-pointer"><Trash2 size={14} /></button>
              </div>

              <div>
                <p className="text-white/80 text-xs uppercase tracking-wider mb-2">Ticket Allocations</p>
                {(selected.media_partner_allocations || []).length === 0 ? (
                  <p className="text-white/80 text-sm">No allocations yet — add one below.</p>
                ) : (
                  <div className="space-y-2">
                    {selected.media_partner_allocations.map(a => (
                      <div key={a.id} className="flex items-center justify-between bg-white/[0.03] border border-white/8 rounded-xl px-4 py-3 gap-3">
                        <div className="min-w-0">
                          <p className="text-white text-sm font-medium">{a.events?.city}, {a.events?.state} — {a.ticket_type}</p>
                          {editingAllocId === a.id ? (
                            <div className="flex items-center gap-2 mt-1.5">
                              <input type="number" min={a.issued_count} value={editingQuota} autoFocus
                                onChange={e => setEditingQuota(e.target.value)}
                                onKeyDown={e => { if (e.key === "Enter") saveEditAllocation(a); if (e.key === "Escape") setEditingAllocId(null); }}
                                className="w-24 bg-white/5 border border-yellow-500/40 rounded-lg px-2 py-1 text-white text-xs outline-none" />
                              <span className="text-white/80 text-xs">quota · {a.issued_count} already issued</span>
                            </div>
                          ) : (
                            <p className="text-white/80 text-xs mt-0.5">{a.issued_count} issued / {a.quota} quota ({a.quota - a.issued_count} remaining)</p>
                          )}
                        </div>
                        <div className="flex items-center gap-1 flex-shrink-0">
                          {editingAllocId === a.id ? (
                            <>
                              <button onClick={() => saveEditAllocation(a)} disabled={savingEditAlloc}
                                className="p-1.5 text-green-400 hover:text-green-300 disabled:opacity-50 transition-colors cursor-pointer"><CheckCircle size={14} /></button>
                              <button onClick={() => setEditingAllocId(null)} className="p-1.5 text-white/80 hover:text-white transition-colors cursor-pointer"><X size={14} /></button>
                            </>
                          ) : (
                            <>
                              <button onClick={() => startEditAllocation(a)} className="p-1.5 text-white/80 hover:text-yellow-400 transition-colors cursor-pointer"><Edit2 size={14} /></button>
                              <button onClick={() => handleDeleteAllocation(a.id)} className="p-1.5 text-white/80 hover:text-red-400 transition-colors cursor-pointer"><Trash2 size={14} /></button>
                            </>
                          )}
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              <form onSubmit={handleAddAllocation} className="bg-white/[0.02] border border-white/10 rounded-xl p-4 space-y-3">
                <p className="text-white/80 text-xs uppercase tracking-wider">Add / Edit Allocations</p>
                {allocStatus && (
                  <p className={`text-xs ${allocStatus.startsWith("Error") ? "text-red-400" : "text-green-400"}`}>{allocStatus}</p>
                )}
                <select value={allocEventId} onChange={e => handleEventChange(e.target.value)}
                  className="w-full bg-white/5 border border-white/15 rounded-xl px-3 py-2 text-white text-sm outline-none cursor-pointer">
                  <option value="" className="bg-[#0d0500]">Select event</option>
                  {events.map(ev => (
                    <option key={ev.id} value={ev.id} className="bg-[#0d0500]">{ev.city} — {ev.date}</option>
                  ))}
                </select>

                {allocEvent && (
                  <>
                    <p className="text-white/80 text-xs">Set a quota for each ticket type this partner can give away for {allocEvent.city}. Leave blank to skip.</p>
                    <div className="grid grid-cols-2 gap-3">
                      {(allocEvent.ticket_types || []).map(tt => (
                        <div key={tt.id}>
                          <label className="text-white/80 text-xs block mb-1">{tt.name}</label>
                          <input type="number" min={0} value={typeQuotas[tt.name] ?? ""}
                            onChange={e => setTypeQuotas(q => ({ ...q, [tt.name]: e.target.value }))}
                            placeholder="Quota"
                            className="w-full bg-white/5 border border-white/15 rounded-xl px-3 py-2 text-white text-sm outline-none" />
                        </div>
                      ))}
                    </div>
                  </>
                )}

                <button type="submit" disabled={savingAlloc || !allocEventId}
                  className="w-full bg-white/5 hover:bg-white/10 border border-white/15 disabled:opacity-60 text-white/70 font-semibold py-2 rounded-xl text-sm transition-all cursor-pointer">
                  {savingAlloc ? "Saving..." : "Save Allocations"}
                </button>
              </form>
            </div>
          )}
        </div>
      </div>

      {showAdd && (
        <div className="fixed inset-0 bg-black/70 flex items-center justify-center z-50 p-4" onClick={() => setShowAdd(false)}>
          <div className="bg-[#1a0f00] border border-white/10 rounded-2xl p-6 w-full max-w-md" onClick={e => e.stopPropagation()}>
            <h3 className="text-white font-bold text-lg mb-4">Add Media Partner</h3>
            <form onSubmit={handleCreate} className="space-y-3">
              <input value={form.company_name} onChange={e => setForm(f => ({ ...f, company_name: e.target.value }))} placeholder="Company name (e.g. Q104 Radio)" required
                className="w-full bg-white/5 border border-white/15 rounded-xl px-3 py-2.5 text-white text-sm outline-none" />
              <input value={form.contact_name} onChange={e => setForm(f => ({ ...f, contact_name: e.target.value }))} placeholder="Contact name"
                className="w-full bg-white/5 border border-white/15 rounded-xl px-3 py-2.5 text-white text-sm outline-none" />
              <input type="email" value={form.email} onChange={e => setForm(f => ({ ...f, email: e.target.value }))} placeholder="Login email" required
                className="w-full bg-white/5 border border-white/15 rounded-xl px-3 py-2.5 text-white text-sm outline-none" />
              <p className="text-white/80 text-xs">A password will be generated automatically and emailed to them with their login link.</p>
              <div className="flex gap-3 pt-2">
                <button type="submit" disabled={saving} className="flex-1 bg-yellow-500 hover:bg-yellow-400 disabled:opacity-60 text-black font-bold py-2.5 rounded-xl text-sm transition-all cursor-pointer">
                  {saving ? "Creating..." : "Create & Send Login"}
                </button>
                <button type="button" onClick={() => setShowAdd(false)} className="px-4 py-2.5 text-white/80 hover:text-white text-sm cursor-pointer">Cancel</button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}

// ─── Tools Section ─────────────────────────────────────────────────────────────
function SocialClaimsSection({ adminToken }: { adminToken: string }) {
  const [claims, setClaims] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [acting, setActing] = useState<string | null>(null);
  const headers = { "x-admin-token": adminToken };

  const fetchClaims = async () => {
    const res = await fetch("/api/admin/social-claims", { headers });
    const data = await res.json();
    setClaims(data.claims || []);
    setLoading(false);
  };

  useEffect(() => { fetchClaims(); }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const act = async (claim_id: string, action: "approve" | "reject") => {
    setActing(claim_id + action);
    await fetch("/api/admin/social-claims", {
      method: "POST",
      headers: { ...headers, "Content-Type": "application/json" },
      body: JSON.stringify({ claim_id, action }),
    });
    await fetchClaims();
    setActing(null);
  };

  const pending = claims.filter(c => c.status === "pending");
  const reviewed = claims.filter(c => c.status !== "pending");

  return (
    <div>
      <h2 className="font-display text-white text-3xl mb-6">SOCIAL SHARE CLAIMS</h2>

      <div className="space-y-8">
        {/* Pending */}
        <div>
          <p className="text-white/80 text-xs uppercase tracking-wider mb-3">Pending Review ({pending.length})</p>
          {loading ? (
            <div className="h-20 bg-white/5 rounded-2xl animate-pulse" />
          ) : pending.length === 0 ? (
            <div className="bg-white/[0.03] border border-white/10 rounded-2xl p-8 text-center text-white/80 text-sm">No pending claims</div>
          ) : (
            <div className="space-y-3">
              {pending.map(c => (
                <div key={c.id} className="bg-white/[0.03] border border-white/10 rounded-2xl p-4 flex items-start gap-4">
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2 mb-1">
                      <span className="text-xs font-bold px-2 py-0.5 rounded-full bg-purple-500/20 border border-purple-500/30 text-purple-400 uppercase">{c.platform}</span>
                      <span className="text-white/80 text-xs">{c.event_id}</span>
                      <span className="text-white/80 text-xs ml-auto">{new Date(c.created_at).toLocaleDateString()}</span>
                    </div>
                    <a href={c.post_url} target="_blank" rel="noopener noreferrer"
                      className="text-yellow-400 text-sm hover:underline break-all truncate block">{c.post_url}</a>
                    {c.customer_email && <p className="text-white/80 text-xs mt-1">{c.customer_email}</p>}
                  </div>
                  <div className="flex gap-2 flex-shrink-0">
                    <button onClick={() => act(c.id, "approve")} disabled={!!acting}
                      className="px-3 py-1.5 bg-green-500/20 hover:bg-green-500/30 border border-green-500/30 text-green-400 text-xs font-bold rounded-lg transition-all cursor-pointer disabled:opacity-50">
                      {acting === c.id + "approve" ? "..." : "✓ Approve (+75 pts)"}
                    </button>
                    <button onClick={() => act(c.id, "reject")} disabled={!!acting}
                      className="px-3 py-1.5 bg-red-500/10 hover:bg-red-500/20 border border-red-500/20 text-red-400 text-xs font-bold rounded-lg transition-all cursor-pointer disabled:opacity-50">
                      {acting === c.id + "reject" ? "..." : "✗ Reject"}
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Reviewed */}
        {reviewed.length > 0 && (
          <div>
            <p className="text-white/80 text-xs uppercase tracking-wider mb-3">Reviewed ({reviewed.length})</p>
            <div className="space-y-2">
              {reviewed.slice(0, 20).map(c => (
                <div key={c.id} className="bg-white/[0.02] border border-white/8 rounded-xl px-4 py-3 flex items-center gap-3">
                  <span className={`text-xs font-bold px-2 py-0.5 rounded-full border ${c.status === "approved" ? "bg-green-500/15 border-green-500/30 text-green-400" : "bg-red-500/10 border-red-500/20 text-red-400"}`}>
                    {c.status}
                  </span>
                  <span className="text-white/80 text-xs uppercase">{c.platform}</span>
                  <a href={c.post_url} target="_blank" rel="noopener noreferrer" className="text-white/80 text-xs hover:text-yellow-400 truncate flex-1">{c.post_url}</a>
                  {c.points_awarded > 0 && <span className="text-green-400 text-xs font-bold">+{c.points_awarded} pts</span>}
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

interface ShortLink { id: string; slug: string; destination_url: string; label: string | null; clicks: number; uniqueClicks: number; created_at: string; }

function ToolsSection({ adminToken }: { adminToken: string }) {
  const [syncLog, setSyncLog] = useState<string[]>([]);
  const [syncing, setSyncing] = useState(false);
  const [syncDone, setSyncDone] = useState(false);

  const SITE_URL = "https://www.tequilafestusa.com";
  const [links, setLinks] = useState<ShortLink[]>([]);
  const [linksLoading, setLinksLoading] = useState(true);
  const [destUrl, setDestUrl] = useState("");
  const [customSlug, setCustomSlug] = useState("");
  const [linkLabel, setLinkLabel] = useState("");
  const [creating, setCreating] = useState(false);
  const [createError, setCreateError] = useState("");
  const [copiedSlug, setCopiedSlug] = useState<string | null>(null);

  const loadLinks = useCallback(async () => {
    setLinksLoading(true);
    const res = await fetch("/api/admin/short-links", { headers: { "x-admin-token": adminToken } });
    if (res.ok) { const data = await res.json(); setLinks(data.links || []); }
    setLinksLoading(false);
  }, [adminToken]);

  useEffect(() => { if (adminToken) loadLinks(); }, [adminToken, loadLinks]);

  const createLink = async () => {
    setCreateError("");
    if (!destUrl.trim()) { setCreateError("Enter a destination URL"); return; }
    if (!linkLabel.trim()) { setCreateError("Enter a name so you can tell this QR code apart from others"); return; }
    setCreating(true);
    try {
      const res = await fetch("/api/admin/short-links", {
        method: "POST",
        headers: { "x-admin-token": adminToken, "Content-Type": "application/json" },
        body: JSON.stringify({ destinationUrl: destUrl, slug: customSlug, label: linkLabel }),
      });
      const data = await res.json();
      if (res.ok) {
        setLinks(prev => [data.link, ...prev]);
        setDestUrl(""); setCustomSlug(""); setLinkLabel("");
      } else {
        setCreateError(data.error || "Failed to create link");
      }
    } catch {
      setCreateError("Network error — try again");
    }
    setCreating(false);
  };

  const deleteLink = async (id: string) => {
    if (!confirm("Delete this QR link? This can't be undone.")) return;
    await fetch(`/api/admin/short-links/${id}`, { method: "DELETE", headers: { "x-admin-token": adminToken } });
    setLinks(prev => prev.filter(l => l.id !== id));
  };

  const copyLink = (slug: string) => {
    navigator.clipboard.writeText(`${SITE_URL}/go/${slug}`);
    setCopiedSlug(slug);
    setTimeout(() => setCopiedSlug(null), 1500);
  };

  const qrUrl = (slug: string, size = 300) =>
    `https://api.qrserver.com/v1/create-qr-code/?size=${size}x${size}&margin=10&data=${encodeURIComponent(`${SITE_URL}/go/${slug}`)}`;

  const [statsLink, setStatsLink] = useState<ShortLink | null>(null);
  const [statsDays, setStatsDays] = useState<{ date: string; count: number; uniqueCount: number }[] | null>(null);
  const [statsUniqueTotal, setStatsUniqueTotal] = useState(0);
  const [statsLoading, setStatsLoading] = useState(false);

  const openLinkStats = async (link: ShortLink) => {
    setStatsLink(link);
    setStatsDays(null);
    setStatsUniqueTotal(0);
    setStatsLoading(true);
    const res = await fetch(`/api/admin/short-links/${link.id}/clicks`, { headers: { "x-admin-token": adminToken } });
    if (res.ok) { const data = await res.json(); setStatsDays(data.days || []); setStatsUniqueTotal(data.uniqueTotal || 0); }
    setStatsLoading(false);
  };

  const [editLink, setEditLink] = useState<ShortLink | null>(null);
  const [editName, setEditName] = useState("");
  const [editSlug, setEditSlug] = useState("");
  const [editDest, setEditDest] = useState("");
  const [editSaving, setEditSaving] = useState(false);
  const [editError, setEditError] = useState("");

  const openEditLink = (link: ShortLink) => {
    setEditLink(link);
    setEditName(link.label || "");
    setEditSlug(link.slug);
    setEditDest(link.destination_url);
    setEditError("");
  };

  const saveEditLink = async () => {
    if (!editLink) return;
    setEditError("");
    if (!editName.trim()) { setEditError("Enter a name so you can tell this QR code apart from others"); return; }
    if (!editDest.trim()) { setEditError("Enter a destination URL"); return; }
    setEditSaving(true);
    try {
      const res = await fetch(`/api/admin/short-links/${editLink.id}`, {
        method: "PATCH",
        headers: { "x-admin-token": adminToken, "Content-Type": "application/json" },
        body: JSON.stringify({ destinationUrl: editDest, slug: editSlug, label: editName }),
      });
      const data = await res.json();
      if (res.ok) {
        setLinks(prev => prev.map(l => l.id === data.link.id ? data.link : l));
        setEditLink(null);
      } else {
        setEditError(data.error || "Failed to save changes");
      }
    } catch {
      setEditError("Network error — try again");
    }
    setEditSaving(false);
  };

  const [repairQueue, setRepairQueue] = useState<{ pending: number; repaired: number; failed: number } | null>(null);
  const [runningBatch, setRunningBatch] = useState(false);
  const [batchResult, setBatchResult] = useState("");


  const loadRepairQueue = useCallback(async () => {
    const res = await fetch("/api/admin/repair-logins/status", { headers: { "x-admin-token": adminToken } });
    if (res.ok) setRepairQueue(await res.json());
  }, [adminToken]);

  useEffect(() => { if (adminToken) loadRepairQueue(); }, [adminToken, loadRepairQueue]);

  const runRepairBatch = async () => {
    setRunningBatch(true);
    setBatchResult("");
    try {
      const res = await fetch("/api/cron/repair-logins", { headers: { "x-admin-token": adminToken } });
      const data = await res.json();
      if (res.ok) {
        setBatchResult(data.done ? "All done — nothing left to repair" : `Repaired ${data.repaired}, ${data.failed} failed this batch`);
        loadRepairQueue();
      } else {
        setBatchResult(`Error: ${data.error || "failed"}`);
      }
    } catch {
      setBatchResult("Network error");
    }
    setRunningBatch(false);
  };

  const [blasting, setBlasting] = useState(false);
  const [blastResult, setBlastResult] = useState<{ sent: number; failed: number; total: number } | null>(null);
  const [blastError, setBlastError] = useState("");

  const sendClaimBlast = async () => {
    if (!confirm(`This will email all ticket buyers who haven't created an account yet. Continue?`)) return;
    setBlasting(true);
    setBlastResult(null);
    setBlastError("");
    try {
      const res = await fetch("/api/admin/email-blast/claim-account", {
        method: "POST",
        headers: { "x-admin-token": adminToken },
      });
      const data = await res.json();
      if (res.ok) {
        setBlastResult(data);
      } else {
        setBlastError(data.error || "Blast failed");
      }
    } catch {
      setBlastError("Network error");
    } finally {
      setBlasting(false);
    }
  };

  const runSync = async () => {
    setSyncing(true);
    setSyncDone(false);
    setSyncLog(["Starting sync..."]);

    const res = await fetch("/api/admin/sync", {
      method: "POST",
      headers: { "x-admin-token": adminToken },
    });

    if (!res.body) { setSyncLog(["Error: no response"]); setSyncing(false); return; }

    const reader = res.body.getReader();
    const decoder = new TextDecoder();
    let buffer = "";

    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      buffer += decoder.decode(value, { stream: true });
      const lines = buffer.split("\n");
      buffer = lines.pop() || "";
      for (const line of lines) {
        if (line.startsWith("data: ")) {
          try {
            const { msg } = JSON.parse(line.slice(6));
            setSyncLog(prev => [...prev, msg]);
            if (msg.startsWith("✅ Done") || msg.includes("up to date")) setSyncDone(true);
          } catch { /* skip */ }
        }
      }
    }
    setSyncing(false);
  };

  return (
    <div className="space-y-8">
      <div>
        <h2 className="font-display text-white text-3xl mb-1">TOOLS</h2>
        <p className="text-white/80 text-sm">Admin utilities and data management</p>
      </div>

      {/* QR Code Generator */}
      <div className="bg-white/[0.03] border border-white/10 rounded-2xl p-6">
        <div className="mb-4">
          <h3 className="text-white font-bold text-lg flex items-center gap-2">
            <QrCode size={18} className="text-yellow-400" /> QR Code Generator
          </h3>
          <p className="text-white/80 text-sm mt-1">
            Create a custom short link (tequilafestusa.com/go/&lt;slug&gt;) with a matching QR code — great for flyers, vendor booths, and print ads. Point it anywhere and change the destination later without reprinting.
          </p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 mb-3">
          <div className="sm:col-span-2">
            <label className="text-white/80 text-xs uppercase tracking-wider mb-1.5 block">Destination URL</label>
            <input value={destUrl} onChange={e => setDestUrl(e.target.value)} placeholder="https://tequilafestusa.com/events/cincinnati"
              className="w-full bg-white/5 border border-white/15 focus:border-yellow-500/50 rounded-xl px-4 py-2.5 text-white placeholder-white/25 outline-none text-sm" />
          </div>
          <div>
            <label className="text-white/80 text-xs uppercase tracking-wider mb-1.5 block">Name</label>
            <input value={linkLabel} onChange={e => setLinkLabel(e.target.value)} placeholder="Cincinnati vendor booth flyer"
              className="w-full bg-white/5 border border-white/15 focus:border-yellow-500/50 rounded-xl px-4 py-2.5 text-white placeholder-white/25 outline-none text-sm" />
          </div>
          <div>
            <label className="text-white/80 text-xs uppercase tracking-wider mb-1.5 block">Custom slug (optional)</label>
            <input value={customSlug} onChange={e => setCustomSlug(e.target.value)} placeholder="cincinnati-flyer"
              className="w-full bg-white/5 border border-white/15 focus:border-yellow-500/50 rounded-xl px-4 py-2.5 text-white placeholder-white/25 outline-none text-sm" />
          </div>
        </div>

        {createError && <p className="text-red-400 text-sm bg-red-500/10 border border-red-500/20 rounded-xl px-4 py-2.5 mb-3">{createError}</p>}

        <button onClick={createLink} disabled={creating}
          className="flex items-center gap-2 bg-yellow-500 hover:bg-yellow-400 disabled:opacity-60 text-black font-bold px-5 py-2.5 rounded-xl text-sm transition-all cursor-pointer mb-6">
          <Link2 size={15} /> {creating ? "Creating..." : "Generate QR Code"}
        </button>

        {linksLoading ? (
          <p className="text-white/80 text-sm">Loading…</p>
        ) : !links.length ? (
          <p className="text-white/80 text-sm text-center py-6 border border-dashed border-white/10 rounded-xl">No QR links yet — create one above.</p>
        ) : (
          <div className="space-y-3">
            {links.map(link => (
              <div key={link.id} className="flex items-start gap-4 bg-white/[0.02] border border-white/10 rounded-xl p-4">
                <img src={qrUrl(link.slug, 100)} alt={`QR code for ${link.slug}`} width={72} height={72} className="rounded-lg border-2 border-white flex-shrink-0" />
                <div className="flex-1 min-w-0">
                  {link.label && <p className="text-white font-semibold text-sm truncate">{link.label}</p>}
                  <p className="text-yellow-400 text-xs font-mono mt-0.5">{SITE_URL.replace(/^https?:\/\//, "")}/go/{link.slug}</p>
                  <p className="text-white/80 text-xs mt-0.5 truncate">→ {link.destination_url}</p>
                  <button onClick={() => openLinkStats(link)}
                    className="text-white text-[11px] mt-1 underline decoration-white/30 hover:decoration-white underline-offset-2 cursor-pointer">
                    {link.clicks} click{link.clicks !== 1 ? "s" : ""} ({link.uniqueClicks} unique) · {new Date(link.created_at).toLocaleDateString()}
                  </button>
                </div>
                <div className="flex flex-col gap-1.5 flex-shrink-0">
                  <button onClick={() => openEditLink(link)}
                    className="flex items-center gap-1.5 px-3 py-1.5 bg-white/5 hover:bg-white/10 border border-white/10 text-white/60 hover:text-white text-xs font-semibold rounded-lg transition-all cursor-pointer">
                    <Edit2 size={11} /> Edit
                  </button>
                  <button onClick={() => copyLink(link.slug)}
                    className="flex items-center gap-1.5 px-3 py-1.5 bg-white/5 hover:bg-white/10 border border-white/10 text-white/60 hover:text-white text-xs font-semibold rounded-lg transition-all cursor-pointer">
                    <Copy size={11} /> {copiedSlug === link.slug ? "Copied!" : "Copy Link"}
                  </button>
                  <a href={qrUrl(link.slug, 512)} download={`qr-${link.slug}.png`} target="_blank" rel="noopener noreferrer"
                    className="flex items-center gap-1.5 px-3 py-1.5 bg-white/5 hover:bg-white/10 border border-white/10 text-white/60 hover:text-white text-xs font-semibold rounded-lg transition-all cursor-pointer">
                    <Download size={11} /> Download PNG
                  </a>
                  <button onClick={() => deleteLink(link.id)}
                    className="flex items-center gap-1.5 px-3 py-1.5 bg-red-500/10 hover:bg-red-500/20 border border-red-500/20 text-red-400 text-xs font-semibold rounded-lg transition-all cursor-pointer">
                    <Trash2 size={11} /> Delete
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Login Repair Backfill */}
      {repairQueue && (repairQueue.pending > 0 || repairQueue.repaired > 0 || repairQueue.failed > 0) && (
        <div className="bg-white/[0.03] border border-white/10 rounded-2xl p-6">
          <div className="flex items-start justify-between mb-4 flex-wrap gap-3">
            <div>
              <h3 className="text-white font-bold text-lg flex items-center gap-2">
                <Wrench size={18} className="text-yellow-400" /> Login Repair Backfill
              </h3>
              <p className="text-white/80 text-sm mt-1">
                One-time fix for accounts stuck without a working login (see the pre-checkout bug fix). A cron job runs a batch of 20 every 2 hours automatically — you don't need to do anything, but you can run one now.
              </p>
            </div>
            <button onClick={runRepairBatch} disabled={runningBatch || repairQueue.pending === 0}
              className="flex items-center gap-2 bg-yellow-500 hover:bg-yellow-400 disabled:opacity-50 text-black font-bold px-4 py-2.5 rounded-xl text-sm transition-all cursor-pointer flex-shrink-0">
              <RefreshCw size={15} className={runningBatch ? "animate-spin" : ""} />
              {runningBatch ? "Running…" : "Run Batch Now"}
            </button>
          </div>
          <div className="flex gap-3 text-sm">
            <span className="text-white/80">Pending: <span className="text-white font-semibold">{repairQueue.pending}</span></span>
            <span className="text-white/80">Repaired: <span className="text-green-400 font-semibold">{repairQueue.repaired}</span></span>
            <span className="text-white/80">Failed: <span className="text-red-400 font-semibold">{repairQueue.failed}</span></span>
          </div>
          {batchResult && <p className="text-white/60 text-xs mt-2">{batchResult}</p>}
        </div>
      )}

      {/* Claim Account Email Blast */}
      <div className="bg-white/[0.03] border border-white/10 rounded-2xl p-6">
        <div className="flex items-start justify-between mb-4">
          <div>
            <h3 className="text-white font-bold text-lg flex items-center gap-2">
              <Mail size={18} className="text-yellow-400" /> Claim Account Email Blast
            </h3>
            <p className="text-white/80 text-sm mt-1">
              Email all ticket buyers who haven&apos;t created an account yet. Tells them their points are waiting and walks them through signup step-by-step.
            </p>
          </div>
        </div>

        <button onClick={sendClaimBlast} disabled={blasting}
          className="flex items-center gap-2 bg-yellow-500 hover:bg-yellow-400 disabled:opacity-60 text-black font-bold px-5 py-2.5 rounded-xl text-sm transition-all cursor-pointer mb-4">
          <Mail size={15} />
          {blasting ? "Sending..." : "Send Claim Account Emails"}
        </button>

        {blastResult && (
          <div className="bg-green-500/10 border border-green-500/30 rounded-xl px-4 py-3 text-sm">
            <p className="text-green-400 font-bold">✅ Blast complete</p>
            <p className="text-white/80 mt-1">Sent: {blastResult.sent} · Failed: {blastResult.failed} · Total: {blastResult.total}</p>
          </div>
        )}
        {blastError && <p className="text-red-400 text-sm bg-red-500/10 border border-red-500/20 rounded-xl px-4 py-3">{blastError}</p>}
      </div>

      {/* Sync from old site */}
      <div className="bg-white/[0.03] border border-white/10 rounded-2xl p-6">
        <div className="flex items-start justify-between mb-4">
          <div>
            <h3 className="text-white font-bold text-lg flex items-center gap-2">
              <RefreshCw size={18} className="text-yellow-400" /> Sync from Old Site
            </h3>
            <p className="text-white/80 text-sm mt-1">
              Pull any new ticket sales from the old Replit site that aren&apos;t already in the new database.
              Safe to run anytime — duplicate orders are automatically skipped.
            </p>
          </div>
        </div>

        <button onClick={runSync} disabled={syncing}
          className="flex items-center gap-2 bg-yellow-500 hover:bg-yellow-400 disabled:opacity-60 text-black font-bold px-5 py-2.5 rounded-xl text-sm transition-all cursor-pointer mb-4">
          <RefreshCw size={15} className={syncing ? "animate-spin" : ""} />
          {syncing ? "Syncing..." : "Run Sync Now"}
        </button>

        {syncLog.length > 0 && (
          <div className="bg-black/40 border border-white/10 rounded-xl p-4 font-mono text-xs space-y-1 max-h-64 overflow-y-auto">
            {syncLog.map((line, i) => (
              <p key={i} className={
                line.startsWith("✅") ? "text-green-400" :
                line.startsWith("❌") ? "text-red-400" :
                line.startsWith("⚠️") ? "text-yellow-400" :
                line.startsWith("🆕") ? "text-blue-400" :
                "text-white/80"
              }>{line}</p>
            ))}
            {syncDone && <p className="text-white/80 mt-2 pt-2 border-t border-white/10">— sync complete —</p>}
          </div>
        )}
      </div>

      {/* ── EDIT QR LINK MODAL ── */}
      <AnimatePresence>
        {editLink && (
          <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
            className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/70 backdrop-blur-sm"
            onClick={e => { if (e.target === e.currentTarget) setEditLink(null); }}>
            <motion.div initial={{ scale: 0.95, y: 20 }} animate={{ scale: 1, y: 0 }} exit={{ scale: 0.95, y: 20 }}
              className="bg-[#0d0500] border border-white/10 rounded-2xl p-6 w-full max-w-md">
              <div className="flex items-center justify-between mb-5">
                <h3 className="text-lg font-semibold text-white">Edit QR Code</h3>
                <button onClick={() => setEditLink(null)} className="text-white/80 hover:text-white cursor-pointer"><X size={18} /></button>
              </div>
              <div className="space-y-4">
                <div>
                  <label className="text-white/80 text-xs uppercase tracking-wider mb-1.5 block">Name</label>
                  <input value={editName} onChange={e => setEditName(e.target.value)} placeholder="Cincinnati vendor booth flyer"
                    className="w-full bg-white/5 border border-white/15 focus:border-yellow-500/50 rounded-xl px-4 py-2.5 text-white placeholder-white/25 outline-none text-sm" />
                </div>
                <div>
                  <label className="text-white/80 text-xs uppercase tracking-wider mb-1.5 block">Slug</label>
                  <input value={editSlug} onChange={e => setEditSlug(e.target.value)} placeholder="cincinnati-flyer"
                    className="w-full bg-white/5 border border-white/15 focus:border-yellow-500/50 rounded-xl px-4 py-2.5 text-white placeholder-white/25 outline-none text-sm" />
                  <p className="text-white/80 text-[11px] mt-1">Changing this changes the QR code image — any already-printed copies will point to the old page.</p>
                </div>
                <div>
                  <label className="text-white/80 text-xs uppercase tracking-wider mb-1.5 block">Destination URL</label>
                  <input value={editDest} onChange={e => setEditDest(e.target.value)} placeholder="https://tequilafestusa.com/events/cincinnati"
                    className="w-full bg-white/5 border border-white/15 focus:border-yellow-500/50 rounded-xl px-4 py-2.5 text-white placeholder-white/25 outline-none text-sm" />
                </div>
              </div>
              {editError && <p className="text-red-400 text-sm bg-red-500/10 border border-red-500/20 rounded-xl px-4 py-2.5 mt-4">{editError}</p>}
              <button onClick={saveEditLink} disabled={editSaving}
                className="w-full flex items-center justify-center gap-2 bg-yellow-500 hover:bg-yellow-400 disabled:opacity-60 text-black font-bold px-5 py-2.5 rounded-xl text-sm transition-all cursor-pointer mt-5">
                {editSaving ? "Saving..." : "Save Changes"}
              </button>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* ── QR LINK DETAILED CLICK STATS MODAL ── */}
      <AnimatePresence>
        {statsLink && (
          <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
            className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/70 backdrop-blur-sm"
            onClick={e => { if (e.target === e.currentTarget) setStatsLink(null); }}>
            <motion.div initial={{ scale: 0.95, y: 20 }} animate={{ scale: 1, y: 0 }} exit={{ scale: 0.95, y: 20 }}
              className="bg-[#0d0500] border border-white/10 rounded-2xl p-6 w-full max-w-md max-h-[80vh] overflow-y-auto">
              <div className="flex items-center justify-between mb-1">
                <h3 className="text-lg font-semibold text-white truncate">
                  {statsLink.label || statsLink.slug} — Click Stats
                </h3>
                <button onClick={() => setStatsLink(null)} className="text-white/80 hover:text-white cursor-pointer flex-shrink-0"><X size={18} /></button>
              </div>
              <p className="text-white/80 text-xs mb-5">/go/{statsLink.slug} · {statsLink.clicks} total click{statsLink.clicks !== 1 ? "s" : ""} · {statsUniqueTotal} unique</p>

              {statsLoading ? (
                <p className="text-white/80 text-sm py-6 text-center">Loading…</p>
              ) : !statsDays || statsDays.length === 0 ? (
                <p className="text-white/80 text-sm py-6 text-center border border-dashed border-white/10 rounded-xl">
                  No day-by-day data yet — daily tracking started after this feature was added, so older clicks are only reflected in the total above.
                </p>
              ) : (
                <div className="space-y-1.5">
                  {statsDays.map(d => (
                    <div key={d.date} className="flex items-center justify-between bg-white/[0.03] border border-white/10 rounded-lg px-3 py-2">
                      <span className="text-white/70 text-sm">
                        {new Date(d.date + "T00:00:00").toLocaleDateString(undefined, { weekday: "short", month: "short", day: "numeric", year: "numeric" })}
                      </span>
                      <span className="text-yellow-400 font-bold text-sm">{d.count} click{d.count !== 1 ? "s" : ""} <span className="text-white/80 font-normal">({d.uniqueCount} unique)</span></span>
                    </div>
                  ))}
                </div>
              )}
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

// ─── Affiliates Section ─────────────────────────────────────────────────────
interface AffiliateRow {
  id: string;
  email: string;
  first_name: string;
  last_name: string | null;
  phone: string | null;
  referral_code: string;
  commission_rate: number;
  status: string;
  created_at: string;
  slug: string | null;
  linkId: string | null;
  destinationUrl: string | null;
  clicks: number;
  uniqueClicks: number;
  orders: number;
  tickets: number;
  totalSales: number;
  totalCommission: number;
  totalPaid: number;
  balanceOwed: number;
  byCity: Record<string, { orders: number; tickets: number; sales: number; commission: number }>;
}

function AffiliatesSection({ adminToken }: { adminToken: string }) {
  const headers = { "x-admin-token": adminToken };
  const SITE_URL = "https://www.tequilafestusa.com";
  const [affiliates, setAffiliates] = useState<AffiliateRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [selected, setSelected] = useState<AffiliateRow | null>(null);
  const [showAdd, setShowAdd] = useState(false);
  const [form, setForm] = useState({ firstName: "", lastName: "", email: "", phone: "", commissionRate: "10", destinationUrl: SITE_URL });
  const [saving, setSaving] = useState(false);
  const [status, setStatus] = useState("");

  // City destination options — homepage + every upcoming event's page, so
  // an affiliate's link can be pushed straight to one city instead of
  // always landing on the homepage.
  const [cityOptions, setCityOptions] = useState<{ label: string; url: string }[]>([]);
  useEffect(() => {
    fetch("/api/events").then(r => r.json()).then(d => {
      setCityOptions((d.events || []).map((e: any) => ({ label: `Tequila Fest ${e.city}`, url: `${SITE_URL}/events/${e.slug}` })));
    }).catch(() => {});
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const [editingDestination, setEditingDestination] = useState(false);
  const [destinationDraft, setDestinationDraft] = useState("");
  const [destinationSaving, setDestinationSaving] = useState(false);

  const saveDestination = async (a: AffiliateRow) => {
    if (!a.linkId || !destinationDraft) return;
    setDestinationSaving(true);
    try {
      const res = await fetch(`/api/admin/short-links/${a.linkId}`, {
        method: "PATCH",
        headers: { ...headers, "Content-Type": "application/json" },
        body: JSON.stringify({ destinationUrl: destinationDraft }),
      });
      if (res.ok) {
        setEditingDestination(false);
        fetchAffiliates();
      } else {
        const data = await res.json();
        alert(`Error: ${data.error || "failed to update destination"}`);
      }
    } catch (e: any) {
      alert(`Error: ${e?.message || "failed to update destination"}`);
    }
    setDestinationSaving(false);
  };

  const [pickMode, setPickMode] = useState<"new" | "existing">("new");
  const [existingUsers, setExistingUsers] = useState<{ email: string; first_name: string; last_name: string; phone: string | null; name: string }[]>([]);
  const [usersLoading, setUsersLoading] = useState(false);
  const [selectedUserEmail, setSelectedUserEmail] = useState("");

  const loadExistingUsers = async () => {
    if (existingUsers.length || usersLoading) return;
    setUsersLoading(true);
    const res = await fetch("/api/admin/users", { headers });
    if (res.ok) {
      const data = await res.json();
      setExistingUsers((data.users || []).map((u: any) => ({ email: u.email, first_name: u.first_name || "", last_name: u.last_name || "", phone: u.phone, name: u.name || u.email })));
    }
    setUsersLoading(false);
  };

  const pickExistingUser = (email: string) => {
    setSelectedUserEmail(email);
    const u = existingUsers.find(x => x.email === email);
    if (u) setForm(f => ({ ...f, firstName: u.first_name, lastName: u.last_name, email: u.email, phone: u.phone || "" }));
  };

  const fillMyself = () => {
    setPickMode("existing");
    setSelectedUserEmail("adam@tequilafestusa.com");
    setForm(f => ({ ...f, firstName: "Adam", lastName: "Bossin", email: "adam@tequilafestusa.com", phone: f.phone }));
  };

  const [payoutAmount, setPayoutAmount] = useState("");
  const [payoutNote, setPayoutNote] = useState("");
  const [payoutSaving, setPayoutSaving] = useState(false);

  const [regenerating, setRegenerating] = useState(false);
  const regenerateCode = async (a: AffiliateRow) => {
    if (!confirm(`Generate a new link/QR code for ${a.first_name}? Their current link (${SITE_URL.replace(/^https?:\/\//, "")}/go/${a.slug}) will stop working immediately.`)) return;
    setRegenerating(true);
    try {
      const res = await fetch(`/api/admin/affiliates/${a.id}/regenerate-code`, { method: "POST", headers });
      if (res.ok) {
        fetchAffiliates();
      } else {
        const data = await res.json();
        alert(`Error: ${data.error || "failed to regenerate"}`);
      }
    } catch (e: any) {
      alert(`Error: ${e?.message || "failed to regenerate"}`);
    }
    setRegenerating(false);
  };

  const fetchAffiliates = useCallback(async () => {
    setLoading(true);
    const res = await fetch("/api/admin/affiliates", { headers });
    if (res.ok) {
      const data = await res.json();
      setAffiliates(data.affiliates || []);
      setSelected(prev => prev ? (data.affiliates || []).find((a: AffiliateRow) => a.id === prev.id) || null : null);
    }
    setLoading(false);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [adminToken]);

  useEffect(() => { fetchAffiliates(); }, [fetchAffiliates]);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setStatus("");
    try {
      const res = await fetch("/api/admin/affiliates", {
        method: "POST",
        headers: { ...headers, "Content-Type": "application/json" },
        body: JSON.stringify({ ...form, commissionRate: parseFloat(form.commissionRate) || 10 }),
      });
      const data = await res.json();
      if (res.ok) {
        setStatus("Affiliate created — login + QR code sent via email");
        setForm({ firstName: "", lastName: "", email: "", phone: "", commissionRate: "10", destinationUrl: SITE_URL });
        setPickMode("new");
        setSelectedUserEmail("");
        setShowAdd(false);
        fetchAffiliates();
      } else {
        setStatus(`Error: ${data.error || "failed to create"}`);
      }
    } catch (e: any) {
      setStatus(`Error: ${e?.message || "failed to create"}`);
    }
    setSaving(false);
  };

  const toggleStatus = async (a: AffiliateRow) => {
    const newStatus = a.status === "active" ? "revoked" : "active";
    if (newStatus === "revoked" && !confirm(`Revoke ${a.first_name}'s affiliate access? Their link stays live but their account can't log in.`)) return;
    await fetch("/api/admin/affiliates", {
      method: "PATCH",
      headers: { ...headers, "Content-Type": "application/json" },
      body: JSON.stringify({ id: a.id, status: newStatus }),
    });
    fetchAffiliates();
  };

  const updateCommission = async (a: AffiliateRow, rate: string) => {
    const parsed = parseFloat(rate);
    if (isNaN(parsed) || parsed < 0) return;
    await fetch("/api/admin/affiliates", {
      method: "PATCH",
      headers: { ...headers, "Content-Type": "application/json" },
      body: JSON.stringify({ id: a.id, commissionRate: parsed }),
    });
    fetchAffiliates();
  };

  const handleDelete = async (id: string) => {
    if (!confirm("Delete this affiliate? Their link, QR code, and history will be removed.")) return;
    await fetch("/api/admin/affiliates", {
      method: "DELETE",
      headers: { ...headers, "Content-Type": "application/json" },
      body: JSON.stringify({ id }),
    });
    setSelected(null);
    fetchAffiliates();
  };

  const recordPayout = async () => {
    if (!selected || !payoutAmount) return;
    setPayoutSaving(true);
    try {
      const res = await fetch(`/api/admin/affiliates/${selected.id}/payout`, {
        method: "POST",
        headers: { ...headers, "Content-Type": "application/json" },
        body: JSON.stringify({ amount: parseFloat(payoutAmount), note: payoutNote }),
      });
      if (res.ok) {
        setPayoutAmount("");
        setPayoutNote("");
        fetchAffiliates();
      } else {
        const data = await res.json();
        alert(`Error: ${data.error || "failed to record payout"}`);
      }
    } catch (e: any) {
      alert(`Error: ${e?.message || "failed to record payout"}`);
    }
    setPayoutSaving(false);
  };

  const [leaderboardSort, setLeaderboardSort] = useState<"commission" | "sales" | "clicks" | "orders">("commission");

  // Everything below is derived client-side from the same per-affiliate
  // payload the list already has — no extra endpoint needed.
  const totals = affiliates.reduce((acc, a) => {
    acc.clicks += a.clicks;
    acc.uniqueClicks += a.uniqueClicks;
    acc.orders += a.orders;
    acc.tickets += a.tickets;
    acc.sales += a.totalSales;
    acc.commission += a.totalCommission;
    acc.paid += a.totalPaid;
    return acc;
  }, { clicks: 0, uniqueClicks: 0, orders: 0, tickets: 0, sales: 0, commission: 0, paid: 0 });
  const activeCount = affiliates.filter(a => a.status === "active").length;
  // Rate is against unique clicks, not raw clicks — one visitor clicking 5
  // times and buying once is a 100% conversion rate, not 20%.
  const conversionRate = totals.uniqueClicks > 0 ? (totals.orders / totals.uniqueClicks) * 100 : 0;

  const leaderboard = [...affiliates].sort((a, b) => {
    if (leaderboardSort === "commission") return b.totalCommission - a.totalCommission;
    if (leaderboardSort === "sales") return b.totalSales - a.totalSales;
    if (leaderboardSort === "clicks") return b.clicks - a.clicks;
    return b.orders - a.orders;
  });

  const combinedByCity: Record<string, { clicks: number; orders: number; tickets: number; sales: number; commission: number }> = {};
  for (const a of affiliates) {
    for (const [city, s] of Object.entries(a.byCity)) {
      const bucket = (combinedByCity[city] ||= { clicks: 0, orders: 0, tickets: 0, sales: 0, commission: 0 });
      bucket.orders += s.orders;
      bucket.tickets += s.tickets;
      bucket.sales += s.sales;
      bucket.commission += s.commission;
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="font-display text-white text-3xl mb-1">AFFILIATES</h2>
          <p className="text-white/80 text-sm">Custom QR codes/links per affiliate — clicks + sales tracked automatically, broken down by city</p>
        </div>
        <button onClick={() => setShowAdd(true)} className="flex items-center gap-2 bg-yellow-500 hover:bg-yellow-400 text-black text-sm font-semibold px-4 py-2 rounded-xl transition-all cursor-pointer">
          <Plus size={15} /> Add Affiliate
        </button>
      </div>

      {status && <p className={`text-sm ${status.startsWith("Error") ? "text-red-400" : "text-green-400"}`}>{status}</p>}

      {!loading && affiliates.length > 0 && (
        <>
          {/* Program-wide totals */}
          <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-8 gap-3">
            {[
              { label: "Affiliates", value: `${activeCount}/${affiliates.length}` },
              { label: "Clicks", value: totals.clicks },
              { label: "Unique Clicks", value: totals.uniqueClicks },
              { label: "Orders", value: totals.orders },
              { label: "Tickets", value: totals.tickets },
              { label: "Sales", value: `$${totals.sales.toFixed(2)}` },
              { label: "Commission", value: `$${totals.commission.toFixed(2)}`, color: "text-green-400" },
              { label: "Owed", value: `$${(totals.commission - totals.paid).toFixed(2)}`, color: "text-yellow-400" },
            ].map(s => (
              <div key={s.label} className="bg-white/[0.03] border border-white/10 rounded-2xl p-4 text-center">
                <p className={`font-bold text-lg ${s.color || "text-white"}`}>{s.value}</p>
                <p className="text-white/80 text-[11px] mt-1">{s.label}</p>
              </div>
            ))}
          </div>
          <p className="text-white/80 text-xs -mt-3">{conversionRate.toFixed(1)}% click-to-order conversion rate across all affiliates</p>

          {/* Top affiliates leaderboard */}
          <div className="bg-white/[0.03] border border-white/10 rounded-2xl p-5">
            <div className="flex items-center justify-between mb-3 flex-wrap gap-2">
              <h3 className="text-white font-bold text-sm">Top Affiliates</h3>
              <div className="flex items-center gap-1.5">
                {([
                  { id: "commission", label: "Commission" },
                  { id: "sales", label: "Sales" },
                  { id: "clicks", label: "Clicks" },
                  { id: "orders", label: "Orders" },
                ] as const).map(opt => (
                  <button key={opt.id} onClick={() => setLeaderboardSort(opt.id)}
                    className={`px-2.5 py-1 rounded-full text-[11px] font-semibold border transition-all cursor-pointer ${leaderboardSort === opt.id ? "bg-yellow-500 text-black border-yellow-500" : "bg-white/5 text-white/80 border-white/15 hover:bg-white/10"}`}>
                    {opt.label}
                  </button>
                ))}
              </div>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="text-white/80 text-[11px] uppercase tracking-wider text-left">
                    <th className="pb-2 pr-3">#</th>
                    <th className="pb-2 pr-3">Affiliate</th>
                    <th className="pb-2 pr-3 text-right">Clicks (Unique)</th>
                    <th className="pb-2 pr-3 text-right">Orders</th>
                    <th className="pb-2 pr-3 text-right">Rate</th>
                    <th className="pb-2 pr-3 text-right">Sales</th>
                    <th className="pb-2 text-right">Commission</th>
                  </tr>
                </thead>
                <tbody>
                  {leaderboard.slice(0, 10).map((a, i) => {
                    const rate = a.uniqueClicks > 0 ? (a.orders / a.uniqueClicks) * 100 : 0;
                    return (
                      <tr key={a.id} onClick={() => setSelected(a)}
                        className="border-t border-white/5 hover:bg-white/[0.03] cursor-pointer transition-colors">
                        <td className="py-2 pr-3 text-white/80">{i + 1}</td>
                        <td className="py-2 pr-3">
                          <span className="text-white font-medium">{a.first_name} {a.last_name || ""}</span>
                          {a.status !== "active" && <span className="ml-2 text-[10px] text-red-400">revoked</span>}
                        </td>
                        <td className="py-2 pr-3 text-right text-white/70">{a.clicks} <span className="text-white/80">({a.uniqueClicks})</span></td>
                        <td className="py-2 pr-3 text-right text-white/70">{a.orders}</td>
                        <td className="py-2 pr-3 text-right text-white/80">{rate.toFixed(1)}%</td>
                        <td className="py-2 pr-3 text-right text-white/70">${a.totalSales.toFixed(2)}</td>
                        <td className="py-2 text-right text-green-400 font-semibold">${a.totalCommission.toFixed(2)}</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>

          {/* Combined sales by city, across every affiliate */}
          {Object.keys(combinedByCity).length > 0 && (
            <div className="bg-white/[0.03] border border-white/10 rounded-2xl p-5">
              <h3 className="text-white font-bold text-sm mb-3">Affiliate-Driven Sales by City</h3>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2">
                {Object.entries(combinedByCity).sort((a, b) => b[1].commission - a[1].commission).map(([city, s]) => (
                  <div key={city} className="bg-white/[0.02] border border-white/5 rounded-xl p-3">
                    <p className="text-white font-semibold text-sm">{city}</p>
                    <p className="text-white/80 text-xs mt-0.5">{s.orders} orders · {s.tickets} tickets</p>
                    <p className="text-white/70 text-xs mt-1">${s.sales.toFixed(2)} sales</p>
                    <p className="text-green-400 text-xs font-semibold">${s.commission.toFixed(2)} commission</p>
                  </div>
                ))}
              </div>
            </div>
          )}
        </>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-5 gap-4">
        <div className="lg:col-span-2 space-y-2">
          {loading ? (
            <div className="text-white/80 text-sm py-8 text-center">Loading...</div>
          ) : affiliates.length === 0 ? (
            <div className="text-white/80 text-sm py-8 text-center border border-dashed border-white/10 rounded-xl">No affiliates yet — click Add Affiliate.</div>
          ) : (
            affiliates.map(a => (
              <button key={a.id} onClick={() => setSelected(a)}
                className={`w-full text-left rounded-xl px-4 py-3 border transition-all cursor-pointer ${selected?.id === a.id ? "border-yellow-500/50 bg-yellow-500/10" : "border-white/10 bg-white/[0.02] hover:border-white/20"}`}>
                <div className="flex items-center justify-between gap-2">
                  <p className="text-white font-semibold text-sm truncate">{a.first_name} {a.last_name || ""}</p>
                  <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full flex-shrink-0 ${a.status === "active" ? "bg-green-500/15 text-green-400" : "bg-red-500/15 text-red-400"}`}>
                    {a.status}
                  </span>
                </div>
                <p className="text-white/80 text-xs truncate">{a.email}</p>
                <div className="flex items-center gap-3 mt-1.5 text-[11px] text-white/80">
                  <span>{a.clicks} clicks ({a.uniqueClicks} unique)</span>
                  <span>{a.orders} sales</span>
                  <span className="text-green-400 font-semibold">${a.totalCommission.toFixed(2)}</span>
                </div>
              </button>
            ))
          )}
        </div>

        <div className="lg:col-span-3 bg-white/[0.03] border border-white/10 rounded-2xl p-5">
          {!selected ? (
            <p className="text-white/80 text-sm text-center py-12">Select an affiliate to view stats and manage payouts.</p>
          ) : (
            <div className="space-y-5">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <h3 className="text-white font-bold text-lg">{selected.first_name} {selected.last_name || ""}</h3>
                  <p className="text-white/80 text-sm">{selected.email}{selected.phone ? ` · ${selected.phone}` : ""}</p>
                </div>
                <div className="flex items-center gap-2 flex-shrink-0">
                  <button onClick={() => toggleStatus(selected)}
                    className="text-xs font-semibold px-3 py-1.5 rounded-full border bg-white/5 text-white/60 border-white/15 hover:bg-white/10 transition-all cursor-pointer">
                    {selected.status === "active" ? "Revoke" : "Reactivate"}
                  </button>
                  <button onClick={() => handleDelete(selected.id)}
                    className="text-xs font-semibold px-3 py-1.5 rounded-full border bg-red-500/10 text-red-400 border-red-500/25 hover:bg-red-500/20 transition-all cursor-pointer">
                    Delete
                  </button>
                </div>
              </div>

              {selected.slug && (
                <div className="flex items-center gap-4 bg-white/[0.02] border border-white/10 rounded-xl p-4">
                  <img src={`https://api.qrserver.com/v1/create-qr-code/?size=100x100&margin=10&data=${encodeURIComponent(`${SITE_URL}/go/${selected.slug}`)}`}
                    alt="QR code" width={72} height={72} className="rounded-lg border-2 border-white flex-shrink-0" />
                  <div className="min-w-0">
                    <p className="text-yellow-400 text-sm font-mono truncate">{SITE_URL.replace(/^https?:\/\//, "")}/go/{selected.slug}</p>
                    <div className="flex items-center gap-3 mt-1">
                      <button onClick={() => navigator.clipboard.writeText(`${SITE_URL}/go/${selected.slug}`)}
                        className="text-white/80 hover:text-white text-xs cursor-pointer">Copy Link</button>
                      <button onClick={() => regenerateCode(selected)} disabled={regenerating}
                        className="text-white/80 hover:text-yellow-400 text-xs cursor-pointer disabled:opacity-40">
                        {regenerating ? "Generating…" : "Regenerate Link"}
                      </button>
                    </div>
                  </div>
                </div>
              )}

              {selected.linkId && (
                <div>
                  <p className="text-white/80 text-xs uppercase tracking-wider mb-1.5">Their Link Sends People To</p>
                  {!editingDestination ? (
                    <div className="flex items-center justify-between gap-2 bg-white/[0.02] border border-white/10 rounded-xl px-4 py-2.5">
                      <span className="text-white/70 text-sm truncate">
                        {cityOptions.find(c => c.url === selected.destinationUrl)?.label || selected.destinationUrl || "Homepage"}
                      </span>
                      <button onClick={() => { setEditingDestination(true); setDestinationDraft(selected.destinationUrl || SITE_URL); }}
                        className="text-yellow-400 hover:text-yellow-300 text-xs font-semibold cursor-pointer flex-shrink-0">Change</button>
                    </div>
                  ) : (
                    <div className="flex items-center gap-2">
                      <select value={destinationDraft} onChange={e => setDestinationDraft(e.target.value)}
                        className="flex-1 bg-white/5 border border-white/15 focus:border-yellow-500/50 rounded-xl px-3 py-2 text-white outline-none text-sm">
                        <option value={SITE_URL}>Homepage</option>
                        {cityOptions.map(c => <option key={c.url} value={c.url}>{c.label}</option>)}
                      </select>
                      <button onClick={() => saveDestination(selected)} disabled={destinationSaving}
                        className="px-3 py-2 bg-yellow-500 hover:bg-yellow-400 disabled:opacity-40 text-black text-xs font-semibold rounded-lg cursor-pointer">
                        {destinationSaving ? "Saving…" : "Save"}
                      </button>
                      <button onClick={() => setEditingDestination(false)} className="text-white/80 hover:text-white text-xs cursor-pointer">Cancel</button>
                    </div>
                  )}
                </div>
              )}

              <div className="grid grid-cols-2 sm:grid-cols-5 gap-2">
                {[
                  { label: "Clicks", value: selected.clicks },
                  { label: "Unique", value: selected.uniqueClicks },
                  { label: "Orders", value: selected.orders },
                  { label: "Tickets", value: selected.tickets },
                  { label: "Sales", value: `$${selected.totalSales.toFixed(2)}` },
                ].map(s => (
                  <div key={s.label} className="bg-white/[0.02] border border-white/5 rounded-lg p-3 text-center">
                    <p className="text-white font-bold">{s.value}</p>
                    <p className="text-white/80 text-[11px]">{s.label}</p>
                  </div>
                ))}
              </div>

              <div className="flex items-center gap-3">
                <label className="text-white/80 text-xs uppercase tracking-wider">Commission Rate</label>
                <div className="flex items-center gap-1">
                  <input type="number" defaultValue={selected.commission_rate} step="0.5" min="0"
                    onBlur={e => updateCommission(selected, e.target.value)}
                    className="w-20 bg-white/5 border border-white/15 focus:border-yellow-500/50 rounded-lg px-2 py-1 text-white text-sm outline-none" />
                  <span className="text-white/80 text-sm">%</span>
                </div>
              </div>

              <div className="grid grid-cols-3 gap-2">
                <div className="bg-green-500/10 border border-green-500/25 rounded-xl p-3 text-center">
                  <p className="text-green-400 font-bold">${selected.totalCommission.toFixed(2)}</p>
                  <p className="text-white/80 text-[11px]">Earned</p>
                </div>
                <div className="bg-white/[0.02] border border-white/5 rounded-xl p-3 text-center">
                  <p className="text-white font-bold">${selected.totalPaid.toFixed(2)}</p>
                  <p className="text-white/80 text-[11px]">Paid Out</p>
                </div>
                <div className="bg-yellow-500/10 border border-yellow-500/25 rounded-xl p-3 text-center">
                  <p className="text-yellow-400 font-bold">${selected.balanceOwed.toFixed(2)}</p>
                  <p className="text-white/80 text-[11px]">Owed</p>
                </div>
              </div>

              <div className="bg-white/[0.02] border border-white/10 rounded-xl p-3 space-y-2">
                <p className="text-white/80 text-xs uppercase tracking-wider">Record a Payout</p>
                <div className="flex items-center gap-2">
                  <input value={payoutAmount} onChange={e => setPayoutAmount(e.target.value)} type="number" step="0.01" placeholder="Amount"
                    className="w-28 bg-white/5 border border-white/10 rounded-lg px-2 py-1.5 text-sm text-white placeholder-white/30 outline-none" />
                  <input value={payoutNote} onChange={e => setPayoutNote(e.target.value)} placeholder="Note (optional)"
                    className="flex-1 bg-white/5 border border-white/10 rounded-lg px-2 py-1.5 text-sm text-white placeholder-white/30 outline-none" />
                  <button onClick={recordPayout} disabled={payoutSaving || !payoutAmount}
                    className="px-3 py-1.5 bg-yellow-500 hover:bg-yellow-400 disabled:opacity-40 text-black text-xs font-semibold rounded-lg cursor-pointer">
                    {payoutSaving ? "Saving…" : "Log Payout"}
                  </button>
                </div>
              </div>

              {Object.keys(selected.byCity).length > 0 && (
                <div>
                  <p className="text-white/80 text-xs uppercase tracking-wider mb-2">Sales by City</p>
                  <div className="space-y-1.5">
                    {Object.entries(selected.byCity).sort((a, b) => b[1].commission - a[1].commission).map(([city, s]) => (
                      <div key={city} className="flex items-center justify-between bg-white/[0.02] border border-white/5 rounded-lg px-3 py-2">
                        <span className="text-white text-sm">{city}</span>
                        <span className="text-white/80 text-xs">{s.orders} orders · {s.tickets} tickets · ${s.sales.toFixed(2)} · <span className="text-green-400">${s.commission.toFixed(2)}</span></span>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}
        </div>
      </div>

      {/* Add Affiliate modal */}
      <AnimatePresence>
        {showAdd && (
          <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
            className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/70 backdrop-blur-sm"
            onClick={e => { if (e.target === e.currentTarget) setShowAdd(false); }}>
            <motion.div initial={{ scale: 0.95, y: 20 }} animate={{ scale: 1, y: 0 }} exit={{ scale: 0.95, y: 20 }}
              className="bg-[#0d0500] border border-white/10 rounded-2xl p-6 w-full max-w-md">
              <div className="flex items-center justify-between mb-5">
                <h3 className="text-lg font-semibold text-white">Add Affiliate</h3>
                <button onClick={() => setShowAdd(false)} className="text-white/80 hover:text-white cursor-pointer"><X size={18} /></button>
              </div>

              <div className="flex items-center gap-2 mb-4">
                <button type="button" onClick={() => setPickMode("new")}
                  className={`px-3 py-1.5 rounded-full text-xs font-semibold border transition-all cursor-pointer ${pickMode === "new" ? "bg-yellow-500 text-black border-yellow-500" : "bg-white/5 text-white/60 border-white/15 hover:bg-white/10"}`}>
                  New Person
                </button>
                <button type="button" onClick={() => { setPickMode("existing"); loadExistingUsers(); }}
                  className={`px-3 py-1.5 rounded-full text-xs font-semibold border transition-all cursor-pointer ${pickMode === "existing" ? "bg-yellow-500 text-black border-yellow-500" : "bg-white/5 text-white/60 border-white/15 hover:bg-white/10"}`}>
                  Existing User
                </button>
                <button type="button" onClick={fillMyself}
                  className="ml-auto px-3 py-1.5 rounded-full text-xs font-semibold border bg-white/5 text-yellow-400 border-yellow-500/25 hover:bg-yellow-500/10 transition-all cursor-pointer">
                  + Add Myself (Admin)
                </button>
              </div>

              {pickMode === "existing" && (
                <div className="mb-4">
                  <label className="text-white/80 text-xs uppercase tracking-wider mb-1.5 block">Pick a User</label>
                  <select value={selectedUserEmail} onChange={e => pickExistingUser(e.target.value)}
                    className="w-full bg-white/5 border border-white/15 focus:border-yellow-500/50 rounded-xl px-4 py-2.5 text-white outline-none text-sm">
                    <option value="">{usersLoading ? "Loading users…" : "Select a user…"}</option>
                    {existingUsers.map(u => (
                      <option key={u.email} value={u.email}>{u.name} — {u.email}</option>
                    ))}
                  </select>
                  <p className="text-white/80 text-xs mt-1.5">Fills the fields below — this still creates a separate affiliate account/login for them.</p>
                </div>
              )}

              <form onSubmit={handleCreate} className="space-y-4">
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="text-white/80 text-xs uppercase tracking-wider mb-1.5 block">First Name</label>
                    <input required value={form.firstName} onChange={e => setForm(f => ({ ...f, firstName: e.target.value }))}
                      className="w-full bg-white/5 border border-white/15 focus:border-yellow-500/50 rounded-xl px-4 py-2.5 text-white outline-none text-sm" />
                  </div>
                  <div>
                    <label className="text-white/80 text-xs uppercase tracking-wider mb-1.5 block">Last Name</label>
                    <input value={form.lastName} onChange={e => setForm(f => ({ ...f, lastName: e.target.value }))}
                      className="w-full bg-white/5 border border-white/15 focus:border-yellow-500/50 rounded-xl px-4 py-2.5 text-white outline-none text-sm" />
                  </div>
                </div>
                <div>
                  <label className="text-white/80 text-xs uppercase tracking-wider mb-1.5 block">Email</label>
                  <input required type="email" value={form.email} onChange={e => setForm(f => ({ ...f, email: e.target.value }))}
                    className="w-full bg-white/5 border border-white/15 focus:border-yellow-500/50 rounded-xl px-4 py-2.5 text-white outline-none text-sm" />
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="text-white/80 text-xs uppercase tracking-wider mb-1.5 block">Phone</label>
                    <input value={form.phone} onChange={e => setForm(f => ({ ...f, phone: e.target.value }))}
                      className="w-full bg-white/5 border border-white/15 focus:border-yellow-500/50 rounded-xl px-4 py-2.5 text-white outline-none text-sm" />
                  </div>
                  <div>
                    <label className="text-white/80 text-xs uppercase tracking-wider mb-1.5 block">Commission %</label>
                    <input type="number" step="0.5" min="0" value={form.commissionRate} onChange={e => setForm(f => ({ ...f, commissionRate: e.target.value }))}
                      className="w-full bg-white/5 border border-white/15 focus:border-yellow-500/50 rounded-xl px-4 py-2.5 text-white outline-none text-sm" />
                  </div>
                </div>
                <div>
                  <label className="text-white/80 text-xs uppercase tracking-wider mb-1.5 block">Their Link Sends People To</label>
                  <select value={form.destinationUrl} onChange={e => setForm(f => ({ ...f, destinationUrl: e.target.value }))}
                    className="w-full bg-white/5 border border-white/15 focus:border-yellow-500/50 rounded-xl px-4 py-2.5 text-white outline-none text-sm">
                    <option value={SITE_URL}>Homepage</option>
                    {cityOptions.map(c => <option key={c.url} value={c.url}>{c.label}</option>)}
                  </select>
                  <p className="text-white/80 text-xs mt-1">They can change this themselves later from their own dashboard.</p>
                </div>
                <p className="text-white/80 text-xs">A login + QR code/link will be emailed automatically.</p>
                <button type="submit" disabled={saving}
                  className="w-full bg-yellow-500 hover:bg-yellow-400 disabled:opacity-60 text-black font-bold px-5 py-2.5 rounded-xl text-sm transition-all cursor-pointer">
                  {saving ? "Creating..." : "Create Affiliate"}
                </button>
              </form>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

// ─── Referrals Section ──────────────────────────────────────────────────────
interface ReferralRow {
  customerId: string;
  name: string;
  email: string;
  eventSlug: string;
  code: string;
  sent: number;
  converted: number;
  pending: number;
  progress: number;
  milestone: number;
  rewardStatus: string | null;
  rewardFulfilledAt: string | null;
  rewardId: string | null;
}

const REWARD_STATUS_STYLE: Record<string, string> = {
  fulfilled: "bg-green-500/15 text-green-400 border-green-500/30",
  capacity_blocked: "bg-red-500/15 text-red-400 border-red-500/30",
  no_ticket: "bg-red-500/15 text-red-400 border-red-500/30",
  pending: "bg-yellow-500/15 text-yellow-400 border-yellow-500/30",
};

function ReferralsSection({ adminToken }: { adminToken: string }) {
  const headers = { "x-admin-token": adminToken };
  const [rows, setRows] = useState<ReferralRow[]>([]);
  const [totals, setTotals] = useState({ referrers: 0, sent: 0, converted: 0, rewardsFulfilled: 0, rewardsNeedingAttention: 0 });
  const [loading, setLoading] = useState(true);

  const [resolving, setResolving] = useState<ReferralRow | null>(null);
  const [resolveTickets, setResolveTickets] = useState<{ id: string; ticket_type: string; holder_name: string }[]>([]);
  const [resolveTicketsLoading, setResolveTicketsLoading] = useState(false);
  const [resolveSaving, setResolveSaving] = useState(false);

  const fetchReferrals = useCallback(async () => {
    setLoading(true);
    const res = await fetch("/api/admin/referrals", { headers });
    if (res.ok) {
      const data = await res.json();
      setRows(data.rows || []);
      setTotals(data.totals);
    }
    setLoading(false);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [adminToken]);

  useEffect(() => { fetchReferrals(); }, [fetchReferrals]);

  const openResolve = async (row: ReferralRow) => {
    setResolving(row);
    setResolveTickets([]);
    setResolveTicketsLoading(true);
    const res = await fetch(`/api/admin/referrals/${row.rewardId}/fulfill`, { headers });
    if (res.ok) setResolveTickets((await res.json()).tickets || []);
    setResolveTicketsLoading(false);
  };

  const resolveWithTicket = async (ticketInstanceId: string) => {
    if (!resolving) return;
    setResolveSaving(true);
    try {
      const res = await fetch(`/api/admin/referrals/${resolving.rewardId}/fulfill`, {
        method: "POST",
        headers: { ...headers, "Content-Type": "application/json" },
        body: JSON.stringify({ ticketInstanceId }),
      });
      if (res.ok) {
        setResolving(null);
        fetchReferrals();
      } else {
        const data = await res.json();
        alert(`Error: ${data.error || "failed to upgrade"}`);
      }
    } catch (e: any) {
      alert(`Error: ${e?.message || "failed to upgrade"}`);
    }
    setResolveSaving(false);
  };

  const needsAttention = rows.filter(r => r.rewardStatus === "capacity_blocked" || r.rewardStatus === "no_ticket");

  return (
    <div className="space-y-6">
      <div>
        <h2 className="font-display text-white text-3xl mb-1">REFERRALS</h2>
        <p className="text-white/80 text-sm">Refer-a-friend rewards program — {REFERRAL_MILESTONE_LABEL} friends buying through a customer&apos;s link earns them a free VIP upgrade.</p>
      </div>

      {!loading && (
        <>
          <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
            {[
              { label: "Referrers", value: totals.referrers },
              { label: "Invites Sent", value: totals.sent },
              { label: "Converted", value: totals.converted, color: "text-green-400" },
              { label: "VIP Upgrades Given", value: totals.rewardsFulfilled, color: "text-yellow-400" },
              { label: "Needs Attention", value: totals.rewardsNeedingAttention, color: totals.rewardsNeedingAttention > 0 ? "text-red-400" : "text-white" },
            ].map(s => (
              <div key={s.label} className="bg-white/[0.03] border border-white/10 rounded-2xl p-4 text-center">
                <p className={`font-bold text-lg ${s.color || "text-white"}`}>{s.value}</p>
                <p className="text-white/80 text-[11px] mt-1">{s.label}</p>
              </div>
            ))}
          </div>

          {needsAttention.length > 0 && (
            <div className="bg-red-500/5 border border-red-500/20 rounded-2xl p-5">
              <h3 className="text-red-400 font-bold text-sm mb-3">⚠ Needs Attention — {needsAttention.length} Reward{needsAttention.length !== 1 ? "s" : ""}</h3>
              <div className="space-y-2">
                {needsAttention.map(r => (
                  <div key={r.rewardId} className="flex items-center justify-between bg-white/[0.02] border border-white/10 rounded-xl px-4 py-3">
                    <div>
                      <p className="text-white font-semibold text-sm">{r.name} <span className="text-white/80 font-normal">— {r.eventSlug}</span></p>
                      <p className="text-white/80 text-xs">{r.converted} referrals converted · {r.rewardStatus === "capacity_blocked" ? "VIP is sold out" : "no eligible ticket found"}</p>
                    </div>
                    <button onClick={() => openResolve(r)}
                      className="text-xs font-semibold px-3 py-1.5 rounded-full bg-yellow-500/10 text-yellow-400 border border-yellow-500/25 hover:bg-yellow-500/20 transition-all cursor-pointer">
                      Resolve
                    </button>
                  </div>
                ))}
              </div>
            </div>
          )}

          <div className="bg-white/[0.03] border border-white/10 rounded-2xl p-5">
            <h3 className="text-white font-bold text-sm mb-3">All Referrers</h3>
            {rows.length === 0 ? (
              <p className="text-white/80 text-sm text-center py-8">No referral activity yet.</p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="text-white/80 text-[11px] uppercase tracking-wider text-left">
                      <th className="pb-2 pr-3">Referrer</th>
                      <th className="pb-2 pr-3">Event</th>
                      <th className="pb-2 pr-3 text-right">Sent</th>
                      <th className="pb-2 pr-3 text-right">Converted</th>
                      <th className="pb-2 pr-3">Progress</th>
                      <th className="pb-2">Reward</th>
                    </tr>
                  </thead>
                  <tbody>
                    {rows.map(r => (
                      <tr key={`${r.customerId}-${r.eventSlug}`} className="border-t border-white/5">
                        <td className="py-2 pr-3">
                          <span className="text-white font-medium">{r.name}</span>
                          <p className="text-white/80 text-xs">{r.email}</p>
                        </td>
                        <td className="py-2 pr-3 text-white/70 capitalize">{r.eventSlug}</td>
                        <td className="py-2 pr-3 text-right text-white/70">{r.sent}</td>
                        <td className="py-2 pr-3 text-right text-white/70">{r.converted}</td>
                        <td className="py-2 pr-3">
                          <div className="w-24 h-1.5 rounded-full bg-white/10 overflow-hidden">
                            <div className="h-full bg-yellow-500" style={{ width: `${(r.progress / r.milestone) * 100}%` }} />
                          </div>
                          <span className="text-white/80 text-[11px]">{r.progress}/{r.milestone}</span>
                        </td>
                        <td className="py-2">
                          {r.rewardStatus ? (
                            <span className={`text-[11px] font-bold px-2 py-0.5 rounded-full border ${REWARD_STATUS_STYLE[r.rewardStatus] || "bg-white/5 text-white/80 border-white/15"}`}>
                              {r.rewardStatus.replace("_", " ")}
                            </span>
                          ) : (
                            <span className="text-white/80 text-xs">—</span>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </>
      )}

      {/* Resolve modal */}
      <AnimatePresence>
        {resolving && (
          <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
            className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/70 backdrop-blur-sm"
            onClick={e => { if (e.target === e.currentTarget) setResolving(null); }}>
            <motion.div initial={{ scale: 0.95, y: 20 }} animate={{ scale: 1, y: 0 }} exit={{ scale: 0.95, y: 20 }}
              className="bg-[#0d0500] border border-white/10 rounded-2xl p-6 w-full max-w-md">
              <div className="flex items-center justify-between mb-4">
                <h3 className="text-lg font-semibold text-white">Resolve Reward — {resolving.name}</h3>
                <button onClick={() => setResolving(null)} className="text-white/80 hover:text-white cursor-pointer"><X size={18} /></button>
              </div>
              <p className="text-white/80 text-xs mb-4">Pick which of their {resolving.eventSlug} tickets to upgrade to VIP.</p>
              {resolveTicketsLoading ? (
                <p className="text-white/80 text-sm">Loading…</p>
              ) : resolveTickets.length === 0 ? (
                <p className="text-white/80 text-sm">No paid tickets found for this customer/event.</p>
              ) : (
                <div className="space-y-2">
                  {resolveTickets.map(t => (
                    <button key={t.id} onClick={() => resolveWithTicket(t.id)} disabled={resolveSaving}
                      className="w-full flex items-center justify-between bg-white/[0.02] hover:bg-white/[0.06] border border-white/10 rounded-xl px-4 py-3 text-left transition-all cursor-pointer disabled:opacity-50">
                      <span className="text-white text-sm">{t.holder_name || "Ticket"} — {t.ticket_type}</span>
                      <span className="text-yellow-400 text-xs font-semibold">Upgrade →</span>
                    </button>
                  ))}
                </div>
              )}
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

interface ChargebackRow {
  id: string;
  stripe_dispute_id: string;
  order_id: string | null;
  customer_email: string | null;
  customer_name: string | null;
  amount: number;
  currency: string;
  reason: string | null;
  status: string;
  evidence_due_by: string | null;
  evidence_submitted_at: string | null;
  evidence_draft_saved_at: string | null;
  created_at: string;
  ticket_orders: { order_number: string; event_slug: string; event_city: string; ticket_type: string; quantity: number; created_at: string; billing_address: any; card_cvc_check: string | null; card_avs_check: string | null } | null;
  vendor_applications: { business_name: string; cities: string[]; vendor_type: string; created_at: string } | null;
}

interface BlacklistRow {
  id: string;
  email: string;
  name: string | null;
  phone: string | null;
  reason: string;
  notes: string | null;
  created_at: string;
}

const CHARGEBACK_STATUS_STYLE: Record<string, string> = {
  warning_needs_response: "bg-yellow-500/15 text-yellow-400 border-yellow-500/30",
  needs_response: "bg-red-500/15 text-red-400 border-red-500/30",
  warning_under_review: "bg-yellow-500/15 text-yellow-400 border-yellow-500/30",
  under_review: "bg-yellow-500/15 text-yellow-400 border-yellow-500/30",
  warning_closed: "bg-white/10 text-white/80 border-white/15",
  won: "bg-green-500/15 text-green-400 border-green-500/30",
  lost: "bg-red-500/15 text-red-400 border-red-500/30",
  charge_refunded: "bg-white/10 text-white/80 border-white/15",
};

function ChargebacksSection({ adminToken }: { adminToken: string }) {
  const headers = { "x-admin-token": adminToken };
  const [chargebacks, setChargebacks] = useState<ChargebackRow[]>([]);
  const [blacklist, setBlacklist] = useState<BlacklistRow[]>([]);
  const [totals, setTotals] = useState({ count: 0, openCount: 0, wonCount: 0, lostCount: 0, amountDisputed: 0 });
  const [loading, setLoading] = useState(true);
  const [syncing, setSyncing] = useState(false);
  const [tab, setTab] = useState<"disputes" | "blacklist">("disputes");

  const [viewing, setViewing] = useState<ChargebackRow | null>(null);
  const [evidenceText, setEvidenceText] = useState("");
  const [evidenceLoading, setEvidenceLoading] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [copyStatus, setCopyStatus] = useState("");

  const [blacklistEmail, setBlacklistEmail] = useState("");
  const [blacklistName, setBlacklistName] = useState("");
  const [blacklistNotes, setBlacklistNotes] = useState("");
  const [addingBlacklist, setAddingBlacklist] = useState(false);

  const fetchData = useCallback(async () => {
    setLoading(true);
    const res = await fetch("/api/admin/chargebacks", { headers });
    if (res.ok) {
      const data = await res.json();
      setChargebacks(data.chargebacks || []);
      setBlacklist(data.blacklist || []);
      setTotals(data.totals);
    }
    setLoading(false);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [adminToken]);

  useEffect(() => { fetchData(); }, [fetchData]);

  const runSync = async () => {
    setSyncing(true);
    try {
      const res = await fetch("/api/admin/chargebacks/sync", { method: "POST", headers });
      const data = await res.json();
      if (res.ok) {
        await fetchData();
        alert(`Synced ${data.synced} dispute${data.synced === 1 ? "" : "s"} from Stripe.`);
      } else {
        alert(`Error: ${data.error || "sync failed"}`);
      }
    } catch (e: any) {
      alert(`Error: ${e?.message || "sync failed"}`);
    }
    setSyncing(false);
  };

  const openDispute = async (row: ChargebackRow) => {
    setViewing(row);
    setEvidenceText("");
    setCopyStatus("");
    setEvidenceLoading(true);
    const res = await fetch(`/api/admin/chargebacks/${row.id}`, { headers });
    if (res.ok) setEvidenceText((await res.json()).evidenceText || "");
    setEvidenceLoading(false);
  };

  const copyEvidence = async () => {
    await navigator.clipboard.writeText(evidenceText);
    setCopyStatus("Copied!");
    setTimeout(() => setCopyStatus(""), 2000);
  };

  const submitEvidence = async (finalize: boolean) => {
    if (!viewing) return;
    const confirmMsg = finalize
      ? "Submit this evidence to Stripe NOW? This sends it to the card network for a final decision — it cannot be edited or resubmitted after this."
      : "Save this evidence to Stripe as a draft? You'll still need to click Submit in the Stripe Dashboard to finalize it.";
    if (!confirm(confirmMsg)) return;
    setSubmitting(true);
    try {
      const res = await fetch(`/api/admin/chargebacks/${viewing.id}/submit-evidence`, {
        method: "POST",
        headers: { ...headers, "Content-Type": "application/json" },
        body: JSON.stringify({ finalize }),
      });
      const data = await res.json();
      if (res.ok) {
        if (finalize) {
          setViewing(null);
        } else {
          alert("Evidence saved to Stripe as a draft — open the dispute in the Stripe Dashboard to review and submit it.");
        }
        fetchData();
      } else {
        alert(`Error: ${data.error || "failed to save evidence"}`);
      }
    } catch (e: any) {
      alert(`Error: ${e?.message || "failed to save evidence"}`);
    }
    setSubmitting(false);
  };

  const addToBlacklist = async () => {
    if (!blacklistEmail.trim()) return;
    setAddingBlacklist(true);
    try {
      const res = await fetch("/api/admin/blacklist", {
        method: "POST",
        headers: { ...headers, "Content-Type": "application/json" },
        body: JSON.stringify({ email: blacklistEmail, name: blacklistName, notes: blacklistNotes }),
      });
      if (res.ok) {
        setBlacklistEmail(""); setBlacklistName(""); setBlacklistNotes("");
        fetchData();
      } else {
        const data = await res.json();
        alert(`Error: ${data.error || "failed to add"}`);
      }
    } catch (e: any) {
      alert(`Error: ${e?.message || "failed to add"}`);
    }
    setAddingBlacklist(false);
  };

  const removeFromBlacklist = async (id: string, email: string) => {
    if (!confirm(`Remove ${email} from the blacklist? They'll be able to buy tickets again.`)) return;
    const res = await fetch("/api/admin/blacklist", {
      method: "DELETE",
      headers: { ...headers, "Content-Type": "application/json" },
      body: JSON.stringify({ id }),
    });
    if (res.ok) fetchData();
    else alert("Failed to remove");
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between flex-wrap gap-3">
        <div>
          <h2 className="font-display text-white text-3xl mb-1">CHARGEBACKS</h2>
          <p className="text-white/80 text-sm">Stripe disputes, evidence to fight them, and a blacklist so disputing buyers can never check out again.</p>
        </div>
        <button onClick={runSync} disabled={syncing}
          className="flex items-center gap-2 text-xs font-semibold px-4 py-2 rounded-full bg-white/[0.05] border border-white/10 text-white hover:bg-white/[0.1] transition-all cursor-pointer disabled:opacity-50">
          <RefreshCw size={13} className={syncing ? "animate-spin" : ""} /> {syncing ? "Syncing…" : "Sync from Stripe"}
        </button>
      </div>

      {!loading && (
        <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
          {[
            { label: "Total Disputes", value: totals.count },
            { label: "Open / Needs Response", value: totals.openCount, color: totals.openCount > 0 ? "text-red-400" : "text-white" },
            { label: "Won", value: totals.wonCount, color: "text-green-400" },
            { label: "Lost", value: totals.lostCount, color: "text-red-400" },
            { label: "Amount Disputed", value: `$${totals.amountDisputed.toFixed(2)}` },
          ].map(s => (
            <div key={s.label} className="bg-white/[0.03] border border-white/10 rounded-2xl p-4 text-center">
              <p className={`font-bold text-lg ${s.color || "text-white"}`}>{s.value}</p>
              <p className="text-white/80 text-[11px] mt-1">{s.label}</p>
            </div>
          ))}
        </div>
      )}

      <div className="flex gap-2">
        {[{ id: "disputes", label: `Disputes (${chargebacks.length})` }, { id: "blacklist", label: `Blacklist (${blacklist.length})` }].map(t => (
          <button key={t.id} onClick={() => setTab(t.id as "disputes" | "blacklist")}
            className={`text-xs font-semibold px-4 py-2 rounded-full border transition-all cursor-pointer ${tab === t.id ? "bg-yellow-500/15 text-yellow-400 border-yellow-500/30" : "bg-white/[0.03] text-white/80 border-white/10 hover:bg-white/[0.06]"}`}>
            {t.label}
          </button>
        ))}
      </div>

      {tab === "disputes" && (
        <div className="bg-white/[0.03] border border-white/10 rounded-2xl p-5">
          {loading ? (
            <p className="text-white/80 text-sm text-center py-8">Loading…</p>
          ) : chargebacks.length === 0 ? (
            <p className="text-white/80 text-sm text-center py-8">No disputes on file. Click &quot;Sync from Stripe&quot; to check for any that predate this page.</p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="text-white/80 text-[11px] uppercase tracking-wider text-left">
                    <th className="pb-2 pr-3">Customer</th>
                    <th className="pb-2 pr-3">Order</th>
                    <th className="pb-2 pr-3">Reason</th>
                    <th className="pb-2 pr-3 text-right">Amount</th>
                    <th className="pb-2 pr-3">Status</th>
                    <th className="pb-2 pr-3">Filed</th>
                    <th className="pb-2"></th>
                  </tr>
                </thead>
                <tbody>
                  {chargebacks.map(c => (
                    <tr key={c.id} className="border-t border-white/5">
                      <td className="py-2 pr-3">
                        <span className="text-white font-medium">{c.customer_name || "—"}</span>
                        <p className="text-white/80 text-xs">{c.customer_email || "—"}</p>
                      </td>
                      <td className="py-2 pr-3 text-white/70">
                        {c.ticket_orders ? (
                          <>
                            {c.ticket_orders.order_number}
                            <p className="text-white/80 text-xs capitalize">{c.ticket_orders.event_city} · {c.ticket_orders.ticket_type}</p>
                          </>
                        ) : c.vendor_applications ? (
                          <>
                            Vendor fee
                            <p className="text-white/80 text-xs">{c.vendor_applications.business_name} · {c.vendor_applications.cities?.join(", ")}</p>
                          </>
                        ) : (
                          <span className="text-white/80 text-xs italic">No matching order on file — likely a purchase from before this system was in place</span>
                        )}
                      </td>
                      <td className="py-2 pr-3 text-white/70 capitalize">{(c.reason || "—").replace(/_/g, " ")}</td>
                      <td className="py-2 pr-3 text-right text-white/70">${Number(c.amount).toFixed(2)}</td>
                      <td className="py-2 pr-3">
                        <span className={`text-[11px] font-bold px-2 py-0.5 rounded-full border ${CHARGEBACK_STATUS_STYLE[c.status] || "bg-white/5 text-white/80 border-white/15"}`}>
                          {c.status.replace(/_/g, " ")}
                        </span>
                        {c.evidence_submitted_at ? (
                          <p className="text-green-400 text-[10px] font-semibold mt-1">✓ Evidence submitted {new Date(c.evidence_submitted_at).toLocaleDateString()}</p>
                        ) : c.evidence_draft_saved_at ? (
                          <p className="text-white/80 text-[10px] mt-1">Draft saved {new Date(c.evidence_draft_saved_at).toLocaleDateString()}</p>
                        ) : null}
                      </td>
                      <td className="py-2 pr-3 text-white/70 text-xs">{new Date(c.created_at).toLocaleDateString()}</td>
                      <td className="py-2">
                        <button onClick={() => openDispute(c)}
                          className="text-xs font-semibold px-3 py-1.5 rounded-full bg-yellow-500/10 text-yellow-400 border border-yellow-500/25 hover:bg-yellow-500/20 transition-all cursor-pointer">
                          {c.evidence_submitted_at ? "View Evidence" : "Evidence"}
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {tab === "blacklist" && (
        <div className="space-y-4">
          <div className="bg-white/[0.03] border border-white/10 rounded-2xl p-5">
            <h3 className="text-white font-bold text-sm mb-3 flex items-center gap-2"><Ban size={15} className="text-red-400" /> Add to Blacklist Manually</h3>
            <div className="grid sm:grid-cols-3 gap-3">
              <input value={blacklistEmail} onChange={e => setBlacklistEmail(e.target.value)} placeholder="Email"
                className="bg-white/[0.04] border border-white/10 rounded-xl px-3 py-2 text-sm text-white placeholder:text-white/40" />
              <input value={blacklistName} onChange={e => setBlacklistName(e.target.value)} placeholder="Name (optional)"
                className="bg-white/[0.04] border border-white/10 rounded-xl px-3 py-2 text-sm text-white placeholder:text-white/40" />
              <input value={blacklistNotes} onChange={e => setBlacklistNotes(e.target.value)} placeholder="Reason / notes (optional)"
                className="bg-white/[0.04] border border-white/10 rounded-xl px-3 py-2 text-sm text-white placeholder:text-white/40" />
            </div>
            <button onClick={addToBlacklist} disabled={addingBlacklist || !blacklistEmail.trim()}
              className="mt-3 text-xs font-semibold px-4 py-2 rounded-full bg-red-500/10 text-red-400 border border-red-500/25 hover:bg-red-500/20 transition-all cursor-pointer disabled:opacity-50">
              {addingBlacklist ? "Adding…" : "Blacklist Email"}
            </button>
          </div>

          <div className="bg-white/[0.03] border border-white/10 rounded-2xl p-5">
            {blacklist.length === 0 ? (
              <p className="text-white/80 text-sm text-center py-8">No blacklisted buyers.</p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="text-white/80 text-[11px] uppercase tracking-wider text-left">
                      <th className="pb-2 pr-3">Email</th>
                      <th className="pb-2 pr-3">Name</th>
                      <th className="pb-2 pr-3">Reason</th>
                      <th className="pb-2 pr-3">Added</th>
                      <th className="pb-2"></th>
                    </tr>
                  </thead>
                  <tbody>
                    {blacklist.map(b => (
                      <tr key={b.id} className="border-t border-white/5">
                        <td className="py-2 pr-3 text-white">{b.email}</td>
                        <td className="py-2 pr-3 text-white/70">{b.name || "—"}</td>
                        <td className="py-2 pr-3 text-white/70">
                          <span className="capitalize">{b.reason}</span>
                          {b.notes && <p className="text-white/80 text-xs">{b.notes}</p>}
                        </td>
                        <td className="py-2 pr-3 text-white/70 text-xs">{new Date(b.created_at).toLocaleDateString()}</td>
                        <td className="py-2">
                          <button onClick={() => removeFromBlacklist(b.id, b.email)}
                            className="text-xs font-semibold px-3 py-1.5 rounded-full bg-white/[0.05] text-white/80 border border-white/10 hover:bg-white/[0.1] transition-all cursor-pointer">
                            Remove
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Evidence modal */}
      <AnimatePresence>
        {viewing && (
          <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
            className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/70 backdrop-blur-sm"
            onClick={e => { if (e.target === e.currentTarget) setViewing(null); }}>
            <motion.div initial={{ scale: 0.95, y: 20 }} animate={{ scale: 1, y: 0 }} exit={{ scale: 0.95, y: 20 }}
              className="bg-[#0d0500] border border-white/10 rounded-2xl p-6 w-full max-w-2xl max-h-[85vh] overflow-y-auto">
              <div className="flex items-center justify-between mb-4">
                <h3 className="text-lg font-semibold text-white">Dispute Evidence — {viewing.customer_name || viewing.customer_email}</h3>
                <button onClick={() => setViewing(null)} className="text-white/80 hover:text-white cursor-pointer"><X size={18} /></button>
              </div>
              {evidenceLoading ? (
                <p className="text-white/80 text-sm">Loading…</p>
              ) : (
                <>
                  <textarea readOnly value={evidenceText} rows={18}
                    className="w-full bg-white/[0.04] border border-white/10 rounded-xl px-3 py-3 text-xs text-white/90 font-mono leading-relaxed" />
                  <div className="flex items-center gap-3 mt-4 flex-wrap">
                    <button onClick={copyEvidence}
                      className="flex items-center gap-2 text-xs font-semibold px-4 py-2 rounded-full bg-white/[0.05] border border-white/10 text-white hover:bg-white/[0.1] transition-all cursor-pointer">
                      <Copy size={13} /> {copyStatus || "Copy to Clipboard"}
                    </button>
                    <button onClick={() => submitEvidence(false)} disabled={submitting}
                      className="text-xs font-semibold px-4 py-2 rounded-full bg-white/[0.05] border border-white/10 text-white hover:bg-white/[0.1] transition-all cursor-pointer disabled:opacity-50">
                      {submitting ? "Working…" : "Save as Draft to Stripe"}
                    </button>
                    <button onClick={() => submitEvidence(true)} disabled={submitting}
                      className="text-xs font-semibold px-4 py-2 rounded-full bg-red-500/10 text-red-400 border border-red-500/25 hover:bg-red-500/20 transition-all cursor-pointer disabled:opacity-50">
                      {submitting ? "Working…" : "Submit to Stripe Now"}
                    </button>
                  </div>
                  <p className="text-white/80 text-[11px] mt-2">Draft pre-fills Stripe's dispute form for you to review there. Submit sends it straight to the card network — final, can't be undone or resubmitted.</p>
                </>
              )}
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

const REFERRAL_MILESTONE_LABEL = 5;

// ─── Nav config ───────────────────────────────────────────────────────────────
const NAV_ITEMS = [
  { id: "overview",   label: "Overview",    icon: <LayoutDashboard size={17} /> },
  { id: "orders",     label: "Orders",      icon: <Ticket size={17} /> },
  { id: "events",     label: "Events",      icon: <CalendarDays size={17} /> },
  { id: "customers",  label: "Users",       icon: <Users size={17} /> },
  { id: "brands",     label: "Brands",      icon: <Star size={17} /> },
  { id: "sponsors",   label: "Sponsors",    icon: <Handshake size={17} /> },
  { id: "coupons",    label: "Coupons",     icon: <Tag size={17} /> },
  { id: "contest",    label: "Contest",     icon: <Trophy size={17} /> },
  { id: "checkin",    label: "Check-In",    icon: <QrCode size={17} /> },
  { id: "contacts",   label: "Inbox",       icon: <MessageSquare size={17} /> },
  { id: "ai-assistant", label: "AI Assistant", icon: <Sparkles size={17} /> },
  { id: "social",     label: "Social Claims", icon: <Share2 size={17} /> },
  { id: "social-share", label: "Social Share", icon: <Megaphone size={17} /> },
  { id: "staff",      label: "Staff",       icon: <Users size={17} /> },
  { id: "vendors",    label: "Vendors",     icon: <Utensils size={17} /> },
  { id: "loadin",     label: "Load In",     icon: <MapPin size={17} /> },
  { id: "media",      label: "Media Partners", icon: <Gift size={17} /> },
  { id: "affiliates", label: "Affiliates",  icon: <Link2 size={17} /> },
  { id: "referrals",  label: "Referrals",   icon: <Gift size={17} /> },
  { id: "newsletter", label: "Newsletter",  icon: <Mail size={17} /> },
  { id: "push",       label: "Push",        icon: <BellRing size={17} /> },
  { id: "marketing-plan", label: "Marketing Plan", icon: <CalendarDays size={17} /> },
  { id: "brevo", label: "Email (Brevo)", icon: <Mail size={17} /> },
  { id: "meta-ads",   label: "Meta Ads",    icon: <Megaphone size={17} /> },
  { id: "google-ads", label: "Google Ads",  icon: <Search size={17} /> },
  { id: "tools",      label: "Tools",       icon: <RefreshCw size={17} /> },
  { id: "blog",       label: "Blog",        icon: <FileText size={17} /> },
  { id: "security",   label: "Security",    icon: <ShieldCheck size={17} /> },
  { id: "chargebacks", label: "Chargebacks", icon: <ShieldAlert size={17} /> },
];

// ─── Admin login gate ─────────────────────────────────────────────────────────
function AdminLogin({ onLogin }: { onLogin: (token: string) => void }) {
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError("");
    try {
      // Verify against real ADMIN_PASSWORD via API
      const res = await fetch("/api/admin/auth", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ password }),
      });
      if (res.ok) {
        onLogin(password);
      } else {
        setError("Incorrect password");
      }
    } catch {
      setError("Network error. Please try again.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#0d0500] flex items-center justify-center px-4">
      <div className="w-full max-w-sm">
        <div className="rounded-3xl border border-white/10 bg-black/40 backdrop-blur-sm p-8 text-center">
          <Image src="/tequilafest_usa.png" alt="Tequila Fest USA" width={80} height={80} className="w-16 mx-auto mb-4 drop-shadow-lg" />
          <h1 className="font-display text-white text-3xl mb-1">ADMIN</h1>
          <p className="text-white/80 text-sm mb-6">Tequila Fest USA Dashboard</p>
          {error && <p className="text-red-400 text-sm mb-4 bg-red-500/10 border border-red-500/20 rounded-xl px-3 py-2">{error}</p>}
          <form onSubmit={handleSubmit} className="space-y-3">
            <input type="password" value={password} onChange={e => { setPassword(e.target.value); setError(""); }}
              placeholder="Admin password" autoFocus
              className="w-full bg-white/5 border border-white/15 rounded-xl px-4 py-3 text-white placeholder-white/30 text-sm outline-none focus:border-yellow-500/40" />
            <button type="submit" disabled={loading}
              className="w-full bg-yellow-500 hover:bg-yellow-400 disabled:opacity-60 text-black font-bold py-3 rounded-xl transition-all cursor-pointer">
              {loading ? "Checking..." : "ENTER"}
            </button>
          </form>
        </div>
      </div>
    </div>
  );
}

// ─── Main dashboard ───────────────────────────────────────────────────────────
export default function AdminDashboard() {
  const [adminToken, setAdminToken] = useState(() => {
    if (typeof window !== "undefined") return sessionStorage.getItem("admin_token") || "";
    return "";
  });
  const [activeSection, setActiveSection] = useState("overview");
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [editingEventId, setEditingEventId] = useState<string | null>(null);

  const { orders, stats, events, loading, error, refetch } = useAdminData(adminToken);

  const handleLogin = (token: string) => {
    sessionStorage.setItem("admin_token", token);
    setAdminToken(token);
  };

  const handleLogout = () => {
    sessionStorage.removeItem("admin_token");
    setAdminToken("");
  };

  // If token was invalidated by API, log out
  if (error === "unauthorized" && adminToken) {
    handleLogout();
  }

  // Refresh data whenever the user switches sections
  const handleSectionChange = (section: string) => {
    setActiveSection(section);
    setSidebarOpen(false);
    refetch();
  };

  if (!adminToken) return <AdminLogin onLogin={handleLogin} />;

  const SECTION_MAP: Record<string, React.ReactNode> = {
    overview:  <OverviewSection stats={stats} orders={orders} events={events} loading={loading} adminToken={adminToken} />,
    orders:    <OrdersSection orders={orders} loading={loading} adminToken={adminToken} onRefetch={refetch} />,
    events:    <EventsSection adminToken={adminToken} stats={stats} editingId={editingEventId} setEditingId={setEditingEventId} />,
    customers: <UsersSection adminToken={adminToken} />,
    brands:    <BrandsSection adminToken={adminToken} />,
    sponsors:  <SponsorsSection adminToken={adminToken} />,
    coupons:   <CouponsSection adminToken={adminToken} />,
    contest:   <ContestSection adminToken={adminToken} />,
    push:      <PushSection adminToken={adminToken} />,
    "marketing-plan": <MarketingPlanSection adminToken={adminToken} />,
    brevo: <BrevoSection adminToken={adminToken} />,
    "meta-ads":   <AdsSection key="meta" adminToken={adminToken} platform="meta" />,
    "google-ads": <AdsSection key="google" adminToken={adminToken} platform="google" />,
    checkin:   <CheckInSection adminToken={adminToken} />,
    contacts:  <ContactSection adminToken={adminToken} />,
    "ai-assistant": <AiAssistantSection adminToken={adminToken} />,
    social:    <SocialClaimsSection adminToken={adminToken} />,
    "social-share": <SocialShareSection adminToken={adminToken} />,
    staff:     <StaffSection adminToken={adminToken} />,
    vendors:    <VendorsSection adminToken={adminToken} />,
    loadin:     <LoadInSection adminToken={adminToken} />,
    media:      <MediaPartnersSection adminToken={adminToken} events={events} />,
    affiliates: <AffiliatesSection adminToken={adminToken} />,
    referrals:  <ReferralsSection adminToken={adminToken} />,
    newsletter: <NewsletterSection adminToken={adminToken} />,
    tools:     <ToolsSection adminToken={adminToken} />,
    blog:      <BlogSection adminToken={adminToken} />,
    security:  <SecuritySection adminToken={adminToken} />,
    chargebacks: <ChargebacksSection adminToken={adminToken} />,
  };

  return (
    <div className="min-h-screen bg-[#0d0500] flex">
      {/* Sidebar */}
      <aside className={`fixed inset-y-0 left-0 z-50 w-56 flex-shrink-0 flex flex-col border-r border-white/10 bg-black/60 backdrop-blur-xl transition-transform duration-300 ${sidebarOpen ? "translate-x-0" : "-translate-x-full"} lg:translate-x-0 lg:static lg:z-auto`}>
        {/* Logo */}
        <div className="p-5 border-b border-white/10 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <Image src="/tequilafest_usa.png" alt="TF" width={32} height={32} className="w-8 h-8" />
            <div>
              <p className="font-display text-yellow-400 text-sm leading-none">TEQUILA FEST</p>
              <p className="text-white/80 text-xs">Admin</p>
            </div>
          </div>
          <button onClick={() => setSidebarOpen(false)} className="lg:hidden text-white/80 hover:text-white cursor-pointer">
            <X size={16} />
          </button>
        </div>

        {/* Nav */}
        <nav className="flex-1 p-3 space-y-0.5 overflow-y-auto">
          {NAV_ITEMS.map(item => (
            <button key={item.id} onClick={() => { handleSectionChange(item.id); if (item.id === "events") setEditingEventId(null); }}
              className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-medium transition-all cursor-pointer text-left ${activeSection === item.id ? "bg-yellow-500/15 text-yellow-400 border border-yellow-500/20" : "text-white hover:bg-white/5"}`}>
              {item.icon}
              {item.label}
            </button>
          ))}
        </nav>

        {/* Footer */}
        <div className="p-3 border-t border-white/10 space-y-0.5">
          <Link href="/" target="_blank"
            className="flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm text-white hover:bg-white/5 transition-all cursor-pointer">
            <Eye size={15} /> View Site
          </Link>
          <button onClick={handleLogout}
            className="w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm text-white hover:text-red-400 hover:bg-red-500/5 transition-all cursor-pointer">
            <LogOut size={15} /> Log Out
          </button>
        </div>
      </aside>

      {/* Mobile overlay */}
      {sidebarOpen && (
        <div className="fixed inset-0 z-40 bg-black/60 lg:hidden" onClick={() => setSidebarOpen(false)} />
      )}

      {/* Main content */}
      <div className="flex-1 flex flex-col min-w-0">
        {/* Top bar */}
        <div className="sticky top-0 z-30 flex items-center justify-between px-5 h-14 border-b border-white/10 bg-[#0d0500]/90 backdrop-blur-sm">
          <button onClick={() => setSidebarOpen(true)} className="lg:hidden text-white/80 hover:text-white cursor-pointer">
            <Menu size={20} />
          </button>
          <p className="font-display text-white/60 text-lg capitalize lg:hidden">{activeSection}</p>
          <div className="hidden lg:flex items-center gap-2">
            <span className="w-2 h-2 rounded-full bg-green-500 animate-pulse" />
            <span className="text-white/80 text-xs">
              {(() => {
                const now = new Date();
                const upcoming = EVENTS_CONFIG
                  .map(ev => ({ ...ev, d: new Date(ev.date) }))
                  .filter(ev => ev.d >= new Date(now.toDateString()))
                  .sort((a, b) => a.d.getTime() - b.d.getTime())[0];
                if (!upcoming) return "All events complete";
                const diffMs = upcoming.d.getTime() - new Date(now.toDateString()).getTime();
                const days = Math.round(diffMs / 86400000);
                const label = days === 0 ? "Today" : days === 1 ? "Tomorrow" : `${days} days away`;
                return `${upcoming.city} · ${label}`;
              })()}
            </span>
          </div>
          <div className="flex items-center gap-2">
            <span className="text-white/80 text-xs hidden sm:block">Admin</span>
          </div>
        </div>

        {/* Section content */}
        <div className="flex-1 p-5 lg:p-8 overflow-y-auto">
          <AnimatePresence mode="wait">
            <motion.div key={activeSection}
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -8 }}
              transition={{ duration: 0.2 }}>
              {SECTION_MAP[activeSection]}
            </motion.div>
          </AnimatePresence>
        </div>
      </div>
    </div>
  );
}
