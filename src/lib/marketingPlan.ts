// Admin → Marketing Plan: what ads and sends run for each city, and when.
// Client-safe (no server imports) — shared by the API routes and the admin UI.
//
// Items are timed either by fixed dates (a holiday push) or by days before the
// event, so a city whose date is still To Be Announced (Phoenix) can be
// planned now and its dates fill in once the event row gets a real date.

export const PLAN_CITIES = ["cincinnati", "cleveland", "columbus", "phoenix"] as const;
export type PlanCity = (typeof PLAN_CITIES)[number];
export const PLATFORMS = ["meta", "google", "email", "sms", "organic"] as const;
export type PlanPlatform = (typeof PLATFORMS)[number];
export const PHASES = ["holiday", "build", "push", "final", "post"] as const;
export type PlanPhase = (typeof PHASES)[number];
export const STATUSES = ["planned", "drafted", "live", "done", "skipped"] as const;
export type PlanStatus = (typeof STATUSES)[number];

export const PHASE_INFO: Record<PlanPhase, { label: string; when: string; why: string }> = {
  holiday: { label: "Holiday gift push", when: "Dec – Jan", why: "Tickets as gifts, early-bird prices, and re-engaging last year's audiences before they expire." },
  build: { label: "Build", when: "60 – 29 days out", why: "Steady, low-cost reach: searches for the festival, and people near the venue who like tequila, margaritas and festivals." },
  push: { label: "Hit it hard", when: "28 – 8 days out", why: "Most of the budget: broad sales campaigns, competitor and \"things to do\" searches, and retargeting everyone who has shown interest." },
  final: { label: "Final week", when: "7 – 0 days out", why: "Retargeting only: site visitors, people who started checkout, engagers — urgency and \"this weekend\" copy." },
  post: { label: "After the event", when: "after", why: "Thank-you, photos, and next year's early bird to people who came." },
};

export const PLATFORM_LABEL: Record<PlanPlatform, string> = { meta: "Meta", google: "Google", email: "Email (Brevo)", sms: "Text (TextMagic)", organic: "Organic / social" };

export type PlanItem = {
  id: string;
  city: PlanCity;
  season: number;
  platform: PlanPlatform;
  phase: PlanPhase;
  title: string;
  objective: string | null;
  audience: string | null;
  budget: number;
  start_date: string | null;
  end_date: string | null;
  start_offset_days: number | null;
  end_offset_days: number | null;
  keywords: string[];
  notes: string | null;
  status: PlanStatus;
  ad_draft_id: string | null;
  external_campaign_id: string | null;
  sort_order: number;
};

/** Days before the event → a calendar date (YYYY-MM-DD). Negative offsets are after the event. */
export function offsetDate(eventDateIso: string, offsetDays: number): string {
  const d = new Date(eventDateIso.slice(0, 10) + "T12:00:00Z");
  d.setUTCDate(d.getUTCDate() - offsetDays);
  return d.toISOString().slice(0, 10);
}

/** The item's start/end as dates, or null when it is offset-timed and the event date is unknown. */
export function itemDates(item: Pick<PlanItem, "start_date" | "end_date" | "start_offset_days" | "end_offset_days">, eventDateIso: string | null) {
  const start = item.start_date ?? (item.start_offset_days != null && eventDateIso ? offsetDate(eventDateIso, item.start_offset_days) : null);
  const end = item.end_date ?? (item.end_offset_days != null && eventDateIso ? offsetDate(eventDateIso, item.end_offset_days) : null);
  return { start, end };
}

/** Whitelists writable columns from an admin request body. Returns an error string on bad input. */
export function parsePlanInput(body: Record<string, unknown>, partial: boolean): { data: Partial<PlanItem> } | { error: string } {
  const out: Partial<PlanItem> = {};
  const str = (k: string, max = 2000) => {
    const v = body[k];
    if (v === undefined) return undefined;
    if (v === null || v === "") return null;
    if (typeof v !== "string") throw new Error(`${k} must be text`);
    return v.trim().slice(0, max);
  };
  const int = (k: string) => {
    const v = body[k];
    if (v === undefined) return undefined;
    if (v === null || v === "") return null;
    const n = Number(v);
    if (!Number.isInteger(n) || Math.abs(n) > 400) throw new Error(`${k} must be a whole number of days`);
    return n;
  };
  const date = (k: string) => {
    const v = str(k, 10);
    if (v && !/^\d{4}-\d{2}-\d{2}$/.test(v)) throw new Error(`${k} must be YYYY-MM-DD`);
    return v;
  };
  try {
    const pick = <T extends readonly string[]>(k: string, list: T) => {
      const v = body[k];
      if (v === undefined) return undefined;
      if (typeof v !== "string" || !list.includes(v)) throw new Error(`${k} must be one of ${list.join(", ")}`);
      return v as T[number];
    };
    const city = pick("city", PLAN_CITIES); if (city) out.city = city;
    const platform = pick("platform", PLATFORMS); if (platform) out.platform = platform;
    const phase = pick("phase", PHASES); if (phase) out.phase = phase;
    const status = pick("status", STATUSES); if (status) out.status = status;
    const title = str("title", 200); if (title !== undefined) { if (!title) throw new Error("title is required"); out.title = title; }
    for (const k of ["objective", "audience", "notes", "external_campaign_id"] as const) { const v = str(k); if (v !== undefined) out[k] = v; }
    for (const k of ["start_date", "end_date"] as const) { const v = date(k); if (v !== undefined) out[k] = v; }
    for (const k of ["start_offset_days", "end_offset_days", "sort_order"] as const) { const v = int(k); if (v !== undefined) (out as Record<string, unknown>)[k] = k === "sort_order" ? (v ?? 0) : v; }
    if (body.budget !== undefined) {
      const n = Number(body.budget);
      if (!Number.isFinite(n) || n < 0 || n > 100000) throw new Error("budget must be 0 – 100,000");
      out.budget = Math.round(n * 100) / 100;
    }
    if (body.season !== undefined) {
      const n = Number(body.season);
      if (!Number.isInteger(n) || n < 2026 || n > 2035) throw new Error("season must be a year");
      out.season = n;
    }
    if (body.keywords !== undefined) {
      const raw = Array.isArray(body.keywords) ? body.keywords : typeof body.keywords === "string" ? body.keywords.split(/\n|,/) : null;
      if (!raw) throw new Error("keywords must be a list");
      out.keywords = raw.map(k => String(k).trim()).filter(Boolean).slice(0, 200).map(k => k.slice(0, 80));
    }
  } catch (err) {
    return { error: err instanceof Error ? err.message : "Invalid input" };
  }
  if (!partial && (!out.city || !out.platform || !out.phase || !out.title)) return { error: "city, platform, phase and title are required" };
  return { data: out };
}

// ---------------------------------------------------------------------------
// Standard plan. Built from what the 2026 season showed: Google Search was
// cheap and converted in Columbus, while Performance Max spent in Cincinnati and
// Cleveland with almost nothing to show — so Google here is Search plus
// remarketing, not PMax. Budgets are starting points to edit, roughly
// $1,000 Meta + $1,000 Google per city.
// ---------------------------------------------------------------------------

type CityFacts = { name: string; area: string; venue: string; month: string; competitors: string[]; nearby: string[] };

export const CITY_FACTS: Record<PlanCity, CityFacts> = {
  cincinnati: {
    name: "Cincinnati", area: "30 miles around Fountain Square", venue: "Fountain Square", month: "june",
    // Researched Dec 2026: Tacos & Tequila Festival (Florence Y'alls, Sept), The Real Taco Fest (Smale Park, May), Taste of Cincinnati.
    competitors: ["tacos and tequila festival cincinnati", "tacos and tequila festival florence", "tacos and tequila fest", "real taco fest cincinnati", "cincinnati taco festival", "taco fest cincinnati", "taste of cincinnati", "cincinnati margarita festival", "cincinnati food festival"],
    nearby: ["northern kentucky", "covington", "newport ky", "mason", "west chester"],
  },
  cleveland: {
    name: "Cleveland", area: "30 miles around the Cuyahoga County Fairgrounds (Berea)", venue: "Cuyahoga County Fairgrounds", month: "july",
    // Researched Dec 2026: Tacos & Tequila Festival (ForeFront Field, Avon — July 25 2026, same weekend as ours), Cleveland Taco Fest (Labor Day), Cleveland Taco Week.
    competitors: ["tacos and tequila festival cleveland", "tacos and tequila festival avon", "tacos and tequila forefront field", "tacos and tequila fest", "cleveland taco fest", "cleveland taco festival", "cleveland taco week", "cleveland margarita festival", "cleveland food festival"],
    nearby: ["berea", "middleburg heights", "strongsville", "parma", "lakewood", "westlake"],
  },
  columbus: {
    name: "Columbus", area: "30 miles around downtown Columbus", venue: "venue TBA", month: "august",
    // Researched Dec 2026: Columbus Taco Fest, Columbus Taco Week (Aug), Tacos & Tequila touring festival.
    competitors: ["columbus taco fest", "columbus taco festival", "taco fest columbus ohio", "columbus taco week", "tacos and tequila festival columbus", "tacos and tequila fest", "columbus margarita festival", "columbus food festival"],
    nearby: ["dublin ohio", "westerville", "grandview", "short north", "hilliard"],
  },
  phoenix: {
    name: "Phoenix", area: "30 miles around downtown Phoenix", venue: "venue TBA", month: "",
    // Researched Dec 2026: Taco Fest (Salt River Fields, Oct), Arizona Taco Festival, Spirits of Mexico Festival (Mar), Taste Tequila (Scottsdale), Arizona Arte Agave.
    competitors: ["taco fest salt river fields", "arizona taco festival", "scottsdale taco festival", "taco fest phx", "spirits of mexico festival", "taste tequila scottsdale", "arizona arte agave festival", "phoenix tequila festival", "scottsdale tequila festival"],
    nearby: ["scottsdale", "tempe", "mesa", "chandler", "glendale az"],
  },
};

type TemplateItem = Omit<PlanItem, "id" | "city" | "season" | "ad_draft_id" | "external_campaign_id" | "status"> & { status?: PlanStatus };

export function planTemplate(city: PlanCity): TemplateItem[] {
  const f = CITY_FACTS[city];
  const c = f.name.toLowerCase();
  // Phoenix has no splash site of its own yet — only tequilafestusa.com carries its tags.
  const sites = city === "phoenix" ? "tequilafestusa.com" : `tequilafestusa.com and the ${f.name} site`;
  const brand = [`tequila fest ${c}`, `${c} tequila fest`, `tequila festival ${c}`, `${c} tequila festival`, "tequila fest usa", "tequilafestusa"];
  const core = [`tequila tasting ${c}`, `tequila event ${c}`, `margarita festival ${c}`, `tequila and tacos ${c}`, `${c} festivals`, ...f.nearby.map(n => `tequila tasting ${n}`)];
  const generic = [`things to do in ${c} this weekend`, `${c} events this weekend`, `things to do in ${c}`, `${c} festivals this weekend`, ...(f.month ? [`${c} festivals ${f.month}`, `${c} events ${f.month}`, `things to do in ${c} in ${f.month}`] : []), `${c} food festival`, `date night ${c}`, `bachelorette party ${c}`, `birthday ideas ${c}`];
  const lastMinute = [`${c} events today`, `${c} events tomorrow`, `things to do in ${c} today`, `things to do in ${c} saturday`, `tequila fest ${c} tickets`];
  const meta = (o: Partial<TemplateItem> & Pick<TemplateItem, "phase" | "title">): TemplateItem => ({ platform: "meta", objective: null, audience: null, budget: 0, start_date: null, end_date: null, start_offset_days: null, end_offset_days: null, keywords: [], notes: null, sort_order: 0, ...o });
  const google = (o: Partial<TemplateItem> & Pick<TemplateItem, "phase" | "title">): TemplateItem => meta({ platform: "google", ...o });
  const owned = (platform: PlanPlatform, o: Partial<TemplateItem> & Pick<TemplateItem, "phase" | "title">): TemplateItem => meta({ platform, ...o });

  return [
    // Build — 60 to 29 days out
    meta({ phase: "build", sort_order: 10, title: "Prospecting carousel — early bird", start_offset_days: 60, end_offset_days: 29, budget: 300,
      objective: "Sales (pixel Purchase), Advantage+ placements: Facebook, Instagram feed/stories/reels, Messenger, Audience Network",
      audience: `21+, ${f.area}; interests tequila, margaritas, Mexican food, food festivals, live music. Exclude people who already bought.`,
      notes: "Carousel: city creative first, then event photos. Copy: live music, Best Table and Brand voting, contests and giveaways. No emojis." }),
    google({ phase: "build", sort_order: 20, title: "Search — brand + tequila festival", start_offset_days: 60, end_offset_days: 29, budget: 250,
      objective: "Search, Maximize conversions on Purchase (GTM), ~$8/day", audience: f.area, keywords: [...brand, ...core],
      notes: "Low-cost catch-all for people already looking for us or for a tequila event." }),
    owned("email", { phase: "build", sort_order: 30, title: "Email: lineup + early bird ends soon", start_offset_days: 45, end_offset_days: 45,
      audience: `Brevo list for ${f.name} (past buyers + signups)` }),

    // Hit it hard — 28 to 8 days out
    meta({ phase: "push", sort_order: 10, title: "Sales push — broad + lookalike", start_offset_days: 28, end_offset_days: 8, budget: 400,
      objective: "Sales (pixel Purchase), Advantage+ audience, all placements incl. Reels",
      audience: `21+, ${f.area}. Lookalike of past buyers once the owner approves uploading the hashed buyer list.`,
      notes: "Two creatives rotating (VIP experience / tasting). Price-increase message once the next price tier is set." }),
    meta({ phase: "push", sort_order: 15, title: "Retargeting — visitors and engagers", start_offset_days: 28, end_offset_days: 8, budget: 200,
      objective: "Sales (pixel Purchase)",
      audience: `Website visitors 180d (${sites}), Facebook/Instagram engagers 365d, event responders. Exclude purchasers.`,
      notes: "Different images from the prospecting ads so the same people don't see the same carousel twice." }),
    google({ phase: "push", sort_order: 20, title: "Search — things to do / events", start_offset_days: 28, end_offset_days: 8, budget: 250,
      objective: "Search, Maximize conversions, ~$12/day", audience: f.area, keywords: [...generic, ...core] }),
    google({ phase: "push", sort_order: 25, title: "Search — competitor keywords", start_offset_days: 28, end_offset_days: 8, budget: 150,
      objective: "Search, separate campaign so its cost per sale can be judged on its own, ~$7/day", audience: f.area, keywords: f.competitors,
      notes: "Bid on competitor festival names; never use their names in ad text (trademark policy). Ad copy: '50+ tequilas, one ticket'." }),
    google({ phase: "push", sort_order: 30, title: "Demand Gen / YouTube remarketing", start_offset_days: 28, end_offset_days: 8, budget: 100,
      objective: "Demand Gen (YouTube, Discover, Gmail), Maximize conversions",
      audience: `Google Ads remarketing list: visitors of ${sites} (Google tag on the city sites since Dec 1 2026). Exclude purchasers.` }),
    owned("email", { phase: "push", sort_order: 40, title: "Email: 4 weeks out — prices go up", start_offset_days: 28, end_offset_days: 28 }),
    owned("sms", { phase: "push", sort_order: 45, title: "Text: 2 weeks out reminder", start_offset_days: 14, end_offset_days: 14, audience: `TextMagic ${f.name} list (opted in)` }),

    // Final week — retargeting
    meta({ phase: "final", sort_order: 10, title: "Final push — retargeting", start_offset_days: 7, end_offset_days: 1, budget: 200,
      objective: "Sales (pixel Purchase)",
      audience: "Started checkout (InitiateCheckout) without buying, website visitors 30d, engagers 90d. Exclude purchasers.",
      notes: "Urgency: 'This Saturday', 'last chance for online prices', countdown. Same-day ad set on event morning if tickets remain." }),
    google({ phase: "final", sort_order: 20, title: "Search — this weekend / last minute", start_offset_days: 7, end_offset_days: 0, budget: 150,
      objective: "Search, raise budget to ~$20/day", audience: f.area, keywords: [...brand, ...lastMinute] }),
    google({ phase: "final", sort_order: 25, title: "Demand Gen remarketing — final week", start_offset_days: 7, end_offset_days: 1, budget: 100,
      objective: "Demand Gen, Maximize conversions", audience: `Visitors of ${sites} in the last 30 days, excluding purchasers.` }),
    owned("email", { phase: "final", sort_order: 30, title: "Email: this weekend", start_offset_days: 5, end_offset_days: 5 }),
    owned("sms", { phase: "final", sort_order: 35, title: "Text: tomorrow — last chance online", start_offset_days: 1, end_offset_days: 1 }),

    // After
    owned("email", { phase: "post", sort_order: 10, title: "Email: thank you + photos + next year's early bird", start_offset_days: -2, end_offset_days: -2,
      audience: "Everyone who bought" }),
  ];
}
