"use client";

import { useState, useMemo } from "react";
import { motion } from "framer-motion";
import Link from "next/link";
import { Check, Users, Globe2, TrendingUp, DollarSign, Send, Trophy, GlassWater, Sparkles, Smile, Gift, Star, Award, HandPlatter } from "lucide-react";

import Navbar from "@/components/Navbar";
import OfficialBanner from "@/components/OfficialBanner";
import Footer from "@/components/Footer";
import Turnstile from "@/components/Turnstile";
import HoneypotField from "@/components/HoneypotField";
import { HONEYPOT_FIELD } from "@/lib/spamGuard";
import { trackLead } from "@/lib/trackLead";
import { sponsorEventOptions, sponsorEventLabel, type SponsorPackage } from "@/lib/sponsorPackages";

// `events` = how many festival dates the option covers; price = pricePerCity × events.
type EventOption = { id: string; label: string; detail?: string; events: number };
type Pkg = {
  name: string;
  pricePerCity: number;
  blurb: string;
  features: string[];
  soldEventIds?: string[]; // event options where this package is sold out
  eventOptions?: readonly EventOption[]; // defaults to EVENTS (Ohio bundle + Phoenix)
  buyable?: boolean; // true = Stripe checkout, false = inject into inquiry form
};

// Ohio is sold only as a bundle of all three Ohio events. Keep in sync with
// EVENT_OPTIONS in /api/brand-checkout, which is what actually sets the price.
const EVENTS: EventOption[] = [
  { id: "ohio",    label: "Ohio", detail: "Cleveland · Cincinnati · Columbus", events: 3 },
  { id: "phoenix", label: "Phoenix, AZ", events: 1 },
];
const eventLabel = (id: string) => EVENTS.find(e => e.id === id)?.label ?? sponsorEventLabel(id);

const BRAND_PACKAGES: Pkg[] = [
  {
    name: "Value",
    pricePerCity: 250,
    blurb: "For brands with average retail bottle price of $25 or less",
    features: ["10x10 Area", "Tent & Table", "Staff Member to Pour", "1 Social Post per Week", "Listing on Website"],
    buyable: true,
  },
  {
    name: "Standard",
    pricePerCity: 300,
    blurb: "For brands with average retail bottle price of $25 to $45",
    features: ["10x10 Area", "Tent & Table", "Staff Member to Pour", "1 Social Post per Week", "Listing on Website"],
    buyable: true,
  },
  {
    name: "Premium",
    pricePerCity: 350,
    blurb: "For brands with average retail bottle price of $45 or more",
    features: ["10x10 Area", "Tent & Table", "Staff Member to Pour", "1 Social Post per Week", "Listing on Website"],
    buyable: true,
  },
];

// Fallback only: the live list comes from sponsor_packages (admin -> Sponsors)
// via page.tsx. Used if that load fails, so the section never renders empty by accident.
const FALLBACK_SPONSOR_PACKAGES: Pkg[] = [
  {
    name: "Official Tequila",
    pricePerCity: 3000,
    blurb: "Title beverage partner",
    features: ["5 Case Commitment", "Logo on koozies", "10 Tickets w/ Samples & Food", "2 Posts per Week on Social"],
    soldEventIds: ["ohio"],
  },
  {
    name: "VIP Sponsor",
    pricePerCity: 1500,
    blurb: "Premium VIP placement",
    features: ["Exclusive Table in VIP", "Logo on Flasks", "2 VIP Tickets for Guests", "1 Post per Week on Social"],
  },
  {
    name: "Official Beer",
    pricePerCity: 1500,
    blurb: "Title beer partner",
    features: ["10 Case Commitment", "Signage Around Venue", "4 Tickets w/ Samples and Food", "1 Post per Week on Social"],
  },
  {
    name: "Official RTD",
    pricePerCity: 1000,
    blurb: "Ready-to-drink partner",
    features: ["5 Case Commitment", "Signage Around Venue", "4 Tickets w/ Sampling & Food", "1 Post per Week on Social"],
  },
];

const WHY = [
  { icon: <DollarSign size={22} />, title: "Sales Generation",      body: "We buy 12+ bottles of your brand at every event, and guests go on to buy the bottles they sampled and loved." },
  { icon: <HandPlatter size={22} />, title: "Staffing",             body: "A pourer will be assigned to your table to pour samples, and we cover the cost." },
  { icon: <Users size={22} />,      title: "Massive Event Reach",   body: "Our events draw 1,500+ attendees per city and tens of thousands viewing online." },
  { icon: <Globe2 size={22} />,     title: "Brand Visibility",      body: "Get featured on our website, social media, and at every event with prominent branding." },
  { icon: <TrendingUp size={22} />, title: "Growth Opportunities",  body: "Put your product directly into consumers' mouths — no better way to gain new followers." },
];

const CONTEST_CATEGORIES = [
  { icon: <GlassWater size={20} />, title: "Tequila Taste" },
  { icon: <Sparkles size={20} />,   title: "Table Decoration" },
  { icon: <Smile size={20} />,      title: "Staff" },
  { icon: <Gift size={20} />,       title: "Souvenirs" },
  { icon: <Star size={20} />,       title: "Overall Best Experience" },
];

// ─── Package card with event picker + running total ───────────────────────────

function PackageCard({ pkg, index, onSelect, accent = "#F5A623", closedEventIds = [] }: { pkg: Pkg; index: number; onSelect: (pkgName: string, cities: string[], total: number) => void; accent?: string; closedEventIds?: string[]; }) {
  const [picked, setPicked] = useState<Set<string>>(new Set());
  const sold = pkg.soldEventIds || [];
  const options = pkg.eventOptions ?? EVENTS;
  // Cities without a confirmed date (src/lib/eventSignups.ts); the API refuses them too.
  const notOpen = (id: string) => !sold.includes(id) && closedEventIds.includes(id);
  const toggle = (id: string) => {
    if (sold.includes(id) || notOpen(id)) return;
    setPicked(prev => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id); else next.add(id);
      return next;
    });
  };
  const total = useMemo(
    () => options.filter(e => picked.has(e.id)).reduce((sum, e) => sum + e.events * pkg.pricePerCity, 0),
    [picked, pkg.pricePerCity, options],
  );

  return (
    <motion.div initial={{ opacity: 0, y: 18 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.08 * index }}
      className="rounded-2xl border border-white/10 bg-white/[0.03] p-6 flex flex-col">
      <div>
        <p className="text-white font-bold text-xl">{pkg.name}</p>
        <p className="font-display text-4xl text-white mt-1">
          ${pkg.pricePerCity.toLocaleString()}
          <span className="text-white/80 text-base font-sans font-normal"> / event</span>
        </p>
        <p className="text-white/80 text-sm mt-2">{pkg.blurb}</p>
      </div>

      <div className="mt-5 pt-5 border-t border-white/10">
        <p className="text-white/80 text-xs uppercase tracking-wider mb-3">Package Includes</p>
        <ul className="space-y-2">
          {pkg.features.map(f => (
            <li key={f} className="flex items-start gap-2 text-sm text-white/75">
              <Check size={15} className="flex-shrink-0 mt-0.5" style={{ color: accent }} />
              <span>{f}</span>
            </li>
          ))}
        </ul>
      </div>

      <div className="mt-5 pt-5 border-t border-white/10">
        <p className="text-white/80 text-xs uppercase tracking-wider mb-3">Select Events</p>
        <div className="space-y-1.5">
          {options.map(ev => {
            const isSold = sold.includes(ev.id);
            const isClosed = notOpen(ev.id);
            const isChecked = picked.has(ev.id);
            return (
              <label key={ev.id} className={`flex items-center justify-between gap-3 rounded-lg px-3 py-2 border transition-all ${isSold ? "border-yellow-500/20 bg-yellow-500/5 cursor-not-allowed" : isClosed ? "border-white/5 opacity-50 cursor-not-allowed" : "border-white/5 hover:border-white/15 cursor-pointer"}`}>
                <div className="flex items-center gap-2.5">
                  <input type="checkbox" checked={isChecked} disabled={isSold || isClosed} onChange={() => toggle(ev.id)}
                    className="accent-yellow-500 disabled:opacity-30" />
                  <div>
                    {isSold ? (
                      <span className="text-yellow-400/60 line-through text-sm flex items-center gap-1.5">
                        <Trophy size={13} /> {ev.label}
                      </span>
                    ) : (
                      <span className="text-white/80 text-sm">{ev.label}</span>
                    )}
                    {ev.detail && <span className="block text-white/50 text-[11px]">{ev.detail}</span>}
                  </div>
                </div>
                {isSold
                  ? <span className="text-[10px] font-bold tracking-widest text-yellow-400 bg-yellow-500/10 border border-yellow-500/30 rounded-full px-2 py-0.5">SOLD</span>
                  : isClosed
                  ? <span className="text-[10px] font-bold tracking-widest text-white/60 bg-white/5 border border-white/15 rounded-full px-2 py-0.5 whitespace-nowrap">NOT OPEN YET</span>
                  : <span className="text-white/70 text-sm">${(ev.events * pkg.pricePerCity).toLocaleString()}</span>}
              </label>
            );
          })}
        </div>
      </div>

      <div className="mt-5 pt-5 border-t border-white/10">
        <div className="flex items-center justify-between mb-3">
          <p className="text-white/80 text-sm">{picked.size ? options.filter(e => picked.has(e.id)).map(e => e.label).join(" + ") : "No events selected"}</p>
          <p className="font-display text-2xl" style={{ color: accent }}>${total.toLocaleString()}</p>
        </div>
        <button onClick={() => onSelect(pkg.name, [...picked], total)} disabled={picked.size === 0}
          className="w-full flex items-center justify-center gap-2 bg-yellow-500 hover:bg-yellow-400 disabled:opacity-40 disabled:hover:bg-yellow-500 text-black font-bold tracking-widest text-xs px-4 py-3 rounded-xl transition-all cursor-pointer disabled:cursor-not-allowed">
          {pkg.buyable ? "BUY NOW" : "REQUEST EVENTS"}
        </button>
      </div>
    </motion.div>
  );
}

// ─── Page ─────────────────────────────────────────────────────────────────────

export default function BrandPackagesPage({ sponsorPackages, closedEventIds = [] }: { sponsorPackages: SponsorPackage[] | null; closedEventIds?: string[] }) {
  const sponsorPkgs: Pkg[] = sponsorPackages
    ? sponsorPackages.map(p => ({
        name: p.name,
        pricePerCity: p.price_per_event,
        blurb: p.blurb,
        features: p.features,
        soldEventIds: p.sold_events,
        eventOptions: sponsorEventOptions(p.per_city),
      }))
    : FALLBACK_SPONSOR_PACKAGES;

  const [form, setForm] = useState({ name: "", email: "", brand: "", phone: "", message: "" });
  const [loading, setLoading] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const [error, setError] = useState("");
  const [captchaToken, setCaptchaToken] = useState("");
  const [hp, setHp] = useState("");

  // Checkout modal state
  const [checkout, setCheckout] = useState<{ tier: string; cities: string[]; total: number } | null>(null);
  const [coBrand, setCoBrand] = useState("");
  const [coName, setCoName] = useState("");
  const [coEmail, setCoEmail] = useState("");
  const [coPhone, setCoPhone] = useState("");
  const [coCaptcha, setCoCaptcha] = useState("");
  const [coLoading, setCoLoading] = useState(false);
  const [coError, setCoError] = useState("");

  const set = (k: keyof typeof form) => (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) =>
    setForm(f => ({ ...f, [k]: e.target.value }));

  const onPackagePick = (pkgName: string, cities: string[], total: number) => {
    const pkg = [...BRAND_PACKAGES, ...sponsorPkgs].find(p => p.name === pkgName);
    if (pkg?.buyable) {
      setCheckout({ tier: pkgName, cities, total });
      setCoError("");
      return;
    }
    const cityLabels = cities.map(eventLabel).filter(Boolean).join(", ");
    setForm(f => ({
      ...f,
      message: `${f.message ? f.message + "\n\n" : ""}Interested in ${pkgName} — ${cityLabels} (~$${total.toLocaleString()})`,
    }));
    if (typeof window !== "undefined") {
      document.getElementById("inquire")?.scrollIntoView({ behavior: "smooth", block: "start" });
    }
  };

  const startCheckout = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!checkout) return;
    setCoError("");
    setCoLoading(true);
    try {
      const res = await fetch("/api/brand-checkout", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          brandName: coBrand,
          contactName: coName,
          contactEmail: coEmail,
          contactPhone: coPhone,
          tier: checkout.tier,
          cities: checkout.cities,
          captchaToken: coCaptcha,
        }),
      });
      const data = await res.json();
      if (!res.ok || !data.url) throw new Error(data.error || "Checkout failed");
      trackLead({ type: "brand_checkout", value: checkout.total, cities: checkout.cities, email: coEmail, phone: coPhone });
      window.location.href = data.url;
    } catch (err: any) {
      setCoError(err.message || "Something went wrong");
      setCoCaptcha("");
      setCoLoading(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    setLoading(true);
    try {
      const res = await fetch("/api/contact", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: form.name,
          email: form.email,
          phone: form.phone,
          subject: "Brand Inquiry",
          message: `Brand: ${form.brand}\n\n${form.message}`,
          captchaToken,
          [HONEYPOT_FIELD]: hp,
        }),
      });
      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        throw new Error(data.error || "Submission failed");
      }
      trackLead({ type: "brand_inquiry", email: form.email, phone: form.phone });
      setSubmitted(true);
    } catch (err: any) {
      setError(err.message || "Something went wrong");
      setCaptchaToken("");
    } finally {
      setLoading(false);
    }
  };

  return (
    <>
      <OfficialBanner />
      <Navbar />
      <main className="bg-[#0d0500] min-h-screen pt-24 pb-24">

        {/* ─── HERO ─── */}
        <section className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 text-center">
          <motion.div initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.5 }}>
            <p className="text-yellow-400 text-xs uppercase tracking-[4px] font-bold mb-4">Brand Packages</p>
            <h1 className="font-display text-white text-4xl sm:text-5xl lg:text-6xl tracking-wider mb-5">
              GROW YOUR BRAND WITH US
            </h1>
            <p className="text-white/60 text-lg max-w-2xl mx-auto leading-relaxed">
              Partner with Tequila Fest USA and reach <span className="text-yellow-400 font-semibold">thousands of tequila enthusiasts</span> across the nation.
            </p>
          </motion.div>
        </section>

        {/* ─── WHY PARTNER ─── */}
        <section className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 mt-20">
          <div className="text-center mb-10">
            <h2 className="font-display text-white text-3xl sm:text-4xl tracking-wider mb-3">WHY PARTNER WITH US?</h2>
            <p className="text-white/80 text-sm">Join the premier tequila festival experience in the Midwest and Southwest.</p>
          </div>
          <div className="flex flex-wrap justify-center gap-4">
            {WHY.map((w, i) => (
              <motion.div key={w.title} initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.06 * i }}
                className="w-full sm:w-[calc(50%-0.5rem)] lg:w-[calc(33.333%-0.667rem)] bg-white/[0.03] border border-white/10 rounded-2xl p-5 text-center">
                <div className="w-12 h-12 rounded-xl mx-auto mb-3 flex items-center justify-center bg-yellow-500/10 border border-yellow-500/30 text-yellow-400">{w.icon}</div>
                <p className="text-white font-bold mb-1.5">{w.title}</p>
                <p className="text-white/55 text-sm leading-relaxed">{w.body}</p>
              </motion.div>
            ))}
          </div>
          <div className="mt-10 flex flex-col sm:flex-row items-center justify-center gap-3">
            <a href="#brand-packages"
              className="w-full sm:w-auto inline-flex items-center justify-center bg-yellow-500 hover:bg-yellow-400 text-black font-bold tracking-widest text-sm px-8 py-3.5 rounded-xl transition-all">
              ADD YOUR TEQUILA BRAND
            </a>
            {sponsorPkgs.length > 0 && (
              <a href="#sponsorships"
                className="w-full sm:w-auto inline-flex items-center justify-center border border-yellow-500/60 text-yellow-400 hover:bg-yellow-500/10 font-bold tracking-widest text-sm px-8 py-3.5 rounded-xl transition-all">
                SPONSORSHIPS
              </a>
            )}
          </div>
        </section>

        {/* ─── BEST TABLE CONTEST ─── */}
        <section id="contest" className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 mt-24">
          <div className="relative overflow-hidden rounded-3xl border border-yellow-500/30 bg-gradient-to-br from-yellow-500/[0.12] via-[#C8102E]/[0.08] to-[#7B2FBE]/[0.10] p-6 sm:p-10">
            <div className="text-center max-w-3xl mx-auto">
              <div className="w-14 h-14 rounded-2xl mx-auto mb-4 flex items-center justify-center bg-yellow-500/15 border border-yellow-500/40 text-yellow-400">
                <Award size={28} />
              </div>
              <p className="text-yellow-400 text-xs uppercase tracking-[4px] font-bold mb-3">Brand Contest · Every Event</p>
              <h2 className="font-display text-white text-4xl sm:text-5xl tracking-wider mb-4">THE BEST TABLE CONTEST</h2>
              <p className="text-white/75 text-base sm:text-lg leading-relaxed">
                It&apos;s not just about the best tequila. It&apos;s about the best <span className="text-yellow-400 font-semibold">table</span>.
                Make your table look awesome, engage with guests, and make it fun and educational. At every event, attendees vote,
                and the winning brand gets its <span className="text-yellow-400 font-semibold">brand fee comped for the 2027 season</span>.
              </p>
            </div>

            <div className="mt-10">
              <p className="text-center text-white/80 text-xs uppercase tracking-wider mb-4">Attendees rate every table from 1 to 10 on</p>
              <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3">
                {CONTEST_CATEGORIES.map(c => (
                  <div key={c.title} className="bg-black/30 border border-white/10 rounded-2xl p-4 text-center last:col-span-2 sm:last:col-span-1">
                    <div className="w-10 h-10 rounded-xl mx-auto mb-2 flex items-center justify-center bg-yellow-500/10 border border-yellow-500/30 text-yellow-400">{c.icon}</div>
                    <p className="text-white font-semibold text-sm leading-snug">{c.title}</p>
                    <p className="text-white/50 text-xs mt-1">1–10</p>
                  </div>
                ))}
              </div>
            </div>

            <div className="mt-10 grid grid-cols-1 md:grid-cols-3 gap-4">
              {[
                { step: "1", title: "Win your city", body: "The top-scoring brand at each event wins that city." },
                { step: "2", title: "Ohio goes head-to-head", body: "The Cleveland, Cincinnati and Columbus winners are compared. The highest score wins Ohio." },
                { step: "3", title: "Your 2027 fee, comped", body: "The Ohio winner and the Phoenix winner each get their brand fee comped for the 2027 season." },
              ].map(s => (
                <div key={s.step} className="flex gap-3 bg-black/30 border border-white/10 rounded-2xl p-5">
                  <span className="font-display text-3xl text-yellow-400 leading-none">{s.step}</span>
                  <div>
                    <p className="text-white font-bold mb-1">{s.title}</p>
                    <p className="text-white/60 text-sm leading-relaxed">{s.body}</p>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* ─── TEQUILA BRAND PACKAGES ─── */}
        <section id="brand-packages" className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 mt-24 scroll-mt-36">
          <div className="text-center mb-10">
            <h2 className="font-display text-white text-3xl sm:text-4xl tracking-wider mb-3">TEQUILA BRAND PACKAGES</h2>
            <p className="text-white/80 text-sm max-w-2xl mx-auto">
              Choose your package tier based on your tequila's price point and select the events you want to participate in. Ohio covers all three Ohio events: Cleveland, Cincinnati and Columbus.
            </p>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
            {BRAND_PACKAGES.map((p, i) => (
              <PackageCard key={p.name} pkg={p} index={i} onSelect={onPackagePick} accent="#F5A623" closedEventIds={closedEventIds} />
            ))}
          </div>
        </section>

        {/* ─── BECOME A SPONSOR ─── */}
        {sponsorPkgs.length > 0 && (
        <section id="sponsorships" className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 mt-24 scroll-mt-36">
          <div className="text-center mb-10">
            <h2 className="font-display text-white text-3xl sm:text-4xl tracking-wider mb-3">BECOME A SPONSOR</h2>
            <p className="text-white/80 text-sm">Exclusive sponsorship opportunities for beverage brands.</p>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-5">
            {sponsorPkgs.map((p, i) => (
              <PackageCard key={p.name} pkg={p} index={i} onSelect={onPackagePick} accent="#C8102E" closedEventIds={closedEventIds} />
            ))}
          </div>
        </section>
        )}

        {/* ─── INQUIRE FORM ─── */}
        <section id="inquire" className="max-w-3xl mx-auto px-4 sm:px-6 lg:px-8 mt-24">
          <div className="text-center mb-10">
            <h2 className="font-display text-white text-3xl sm:text-4xl tracking-wider mb-3">GET IN TOUCH</h2>
            <p className="text-white/80 text-sm">Tell us about your brand. We'll follow up within 1–2 business days.</p>
          </div>

          <div className="bg-white/[0.03] border border-white/10 rounded-3xl p-6 sm:p-8">
            {submitted ? (
              <div className="text-center py-10">
                <p className="text-yellow-400 text-3xl font-display mb-2">¡SALUD!</p>
                <p className="text-white/70">Thanks — we'll be in touch shortly.</p>
              </div>
            ) : (
              <form onSubmit={handleSubmit} className="space-y-4">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-white/80 text-xs uppercase tracking-wider mb-1.5">Your Name *</label>
                    <input required value={form.name} onChange={set("name")} className="w-full bg-white/5 border border-white/10 rounded-xl px-4 py-2.5 text-white text-sm outline-none focus:border-yellow-500/50 placeholder-white/30" placeholder="Jane Smith" />
                  </div>
                  <div>
                    <label className="block text-white/80 text-xs uppercase tracking-wider mb-1.5">Brand Name *</label>
                    <input required value={form.brand} onChange={set("brand")} className="w-full bg-white/5 border border-white/10 rounded-xl px-4 py-2.5 text-white text-sm outline-none focus:border-yellow-500/50 placeholder-white/30" placeholder="Casa Tequila" />
                  </div>
                  <div>
                    <label className="block text-white/80 text-xs uppercase tracking-wider mb-1.5">Email *</label>
                    <input required type="email" value={form.email} onChange={set("email")} className="w-full bg-white/5 border border-white/10 rounded-xl px-4 py-2.5 text-white text-sm outline-none focus:border-yellow-500/50 placeholder-white/30" placeholder="you@brand.com" />
                  </div>
                  <div>
                    <label className="block text-white/80 text-xs uppercase tracking-wider mb-1.5">Phone</label>
                    <input type="tel" value={form.phone} onChange={set("phone")} className="w-full bg-white/5 border border-white/10 rounded-xl px-4 py-2.5 text-white text-sm outline-none focus:border-yellow-500/50 placeholder-white/30" placeholder="(555) 000-0000" />
                  </div>
                </div>
                <div>
                  <label className="block text-white/80 text-xs uppercase tracking-wider mb-1.5">Tell us about your brand & goals *</label>
                  <textarea required rows={5} value={form.message} onChange={set("message")} className="w-full bg-white/5 border border-white/10 rounded-xl px-4 py-3 text-white text-sm outline-none focus:border-yellow-500/50 placeholder-white/30 resize-y" placeholder="Distribution, target cities, package interest, anything else…" />
                </div>

                <HoneypotField value={hp} onChange={setHp} />
                <Turnstile onVerify={setCaptchaToken} onError={() => setCaptchaToken("")} onExpire={() => setCaptchaToken("")} />

                {error && <p className="text-red-400 text-sm">{error}</p>}

                <button type="submit" disabled={loading || !captchaToken}
                  className="w-full flex items-center justify-center gap-2 bg-yellow-500 hover:bg-yellow-400 disabled:opacity-50 text-black font-bold tracking-widest text-sm px-6 py-3.5 rounded-xl transition-all cursor-pointer">
                  {loading ? "SENDING…" : <><Send size={15} /> SEND INQUIRY</>}
                </button>
              </form>
            )}
          </div>

          <div className="text-center mt-8">
            <p className="text-white/80 text-sm">Prefer email? <a href="mailto:brands@mail.tequilafestusa.com" className="text-yellow-400 hover:text-yellow-300 underline">brands@mail.tequilafestusa.com</a></p>
            <p className="mt-4">
              <Link href="/contact" className="text-white/80 hover:text-white text-sm transition-colors">← Back to contact</Link>
            </p>
          </div>
        </section>

        {/* ─── CHECKOUT MODAL ─── */}
        {checkout && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm"
            onClick={e => { if (e.target === e.currentTarget && !coLoading) setCheckout(null); }}>
            <div className="bg-[#0d0500] border border-white/15 rounded-3xl p-6 sm:p-8 w-full max-w-lg max-h-[90vh] overflow-y-auto">
              <div className="flex items-start justify-between gap-4 mb-5">
                <div>
                  <p className="text-yellow-400 text-xs uppercase tracking-[3px] font-bold mb-1">Checkout</p>
                  <h3 className="text-white font-display text-2xl tracking-wider">{checkout.tier} BRAND PACKAGE</h3>
                  <p className="text-white/80 text-xs mt-1">
                    {checkout.cities.map(eventLabel).filter(Boolean).join(", ")}
                  </p>
                </div>
                <button onClick={() => !coLoading && setCheckout(null)} className="text-white/80 hover:text-white text-2xl leading-none">×</button>
              </div>

              <div className="bg-white/[0.04] border border-white/10 rounded-2xl px-4 py-3 mb-5 flex items-baseline justify-between">
                <span className="text-white/80 text-sm">Total</span>
                <span className="font-display text-3xl text-yellow-400">${checkout.total.toLocaleString()}</span>
              </div>

              <form onSubmit={startCheckout} className="space-y-3">
                <div>
                  <label className="block text-white/80 text-xs uppercase tracking-wider mb-1.5">Brand Name *</label>
                  <input required value={coBrand} onChange={e => setCoBrand(e.target.value)} placeholder="Casa Tequila"
                    className="w-full bg-white/5 border border-white/10 rounded-xl px-4 py-2.5 text-white text-sm outline-none focus:border-yellow-500/50 placeholder-white/30" />
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-white/80 text-xs uppercase tracking-wider mb-1.5">Your Name *</label>
                    <input required value={coName} onChange={e => setCoName(e.target.value)} placeholder="Jane Smith"
                      className="w-full bg-white/5 border border-white/10 rounded-xl px-4 py-2.5 text-white text-sm outline-none focus:border-yellow-500/50 placeholder-white/30" />
                  </div>
                  <div>
                    <label className="block text-white/80 text-xs uppercase tracking-wider mb-1.5">Phone</label>
                    <input type="tel" value={coPhone} onChange={e => setCoPhone(e.target.value)} placeholder="(555) 000-0000"
                      className="w-full bg-white/5 border border-white/10 rounded-xl px-4 py-2.5 text-white text-sm outline-none focus:border-yellow-500/50 placeholder-white/30" />
                  </div>
                </div>
                <div>
                  <label className="block text-white/80 text-xs uppercase tracking-wider mb-1.5">Email *</label>
                  <input required type="email" value={coEmail} onChange={e => setCoEmail(e.target.value)} placeholder="you@brand.com"
                    className="w-full bg-white/5 border border-white/10 rounded-xl px-4 py-2.5 text-white text-sm outline-none focus:border-yellow-500/50 placeholder-white/30" />
                </div>

                <Turnstile onVerify={setCoCaptcha} onError={() => setCoCaptcha("")} onExpire={() => setCoCaptcha("")} />

                {coError && <p className="text-red-400 text-sm">{coError}</p>}

                <button type="submit" disabled={coLoading || !coCaptcha || !coBrand.trim() || !coName.trim() || !coEmail.trim()}
                  className="w-full flex items-center justify-center gap-2 bg-yellow-500 hover:bg-yellow-400 disabled:opacity-50 text-black font-bold tracking-widest text-sm px-6 py-3.5 rounded-xl transition-all cursor-pointer">
                  {coLoading ? "REDIRECTING…" : `PAY $${checkout.total.toLocaleString()}`}
                </button>
                <p className="text-white/80 text-xs text-center">You'll be redirected to Stripe to complete payment.</p>
              </form>
            </div>
          </div>
        )}
      </main>
      <Footer />
    </>
  );
}
