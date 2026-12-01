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
export const PHASES = ["holiday", "announce", "build", "push", "final", "post"] as const;
export type PlanPhase = (typeof PHASES)[number];
export const STATUSES = ["planned", "drafted", "live", "done", "skipped"] as const;
export type PlanStatus = (typeof STATUSES)[number];

export const PHASE_INFO: Record<PlanPhase, { label: string; when: string; why: string }> = {
  holiday: { label: "Holiday gift push", when: "Dec – Jan", why: "Tickets as gifts, early-bird prices, and re-engaging last year's audiences before they expire." },
  announce: { label: "Announce", when: "120 – 61 days out", why: "Cheap reach that fills the warm audiences later phases retarget: Facebook event responses (\"Going\"/\"Interested\" shows up in friends' feeds) and video views." },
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
// Standard plan (owner's direction, Dec 1 2026):
// - Meta $3,000 per city: Facebook event responses and video views early to
//   fill the warm audiences, sales ads from 60 days out, VIP ads of their own,
//   heavy retargeting in the final weeks.
// - Google is a deliberate 2027 TEST, because 2026 tracking was broken and no
//   campaign type can be judged on it: Search, Performance Max and Demand Gen
//   each get the same $500 over the same weeks and are compared on cost per
//   purchase. PMax gets a brand exclusion so it can't take credit for people
//   who searched our name (which Search would have won anyway).
// - Local media: reach their audiences through our own ads (Google custom
//   segments of their websites, Meta partnership ads with their handles)
//   instead of paying their rates for everything.
// Budgets are starting points to edit.
// ---------------------------------------------------------------------------

type CityFacts = { name: string; area: string; venue: string; month: string; competitors: string[]; nearby: string[]; media: string[] };

export const CITY_FACTS: Record<PlanCity, CityFacts> = {
  cincinnati: {
    name: "Cincinnati", area: "30 miles around Fountain Square", venue: "Fountain Square", month: "june",
    // Researched Dec 2026: Tacos & Tequila Festival (Florence Y'alls, Sept), The Real Taco Fest (Smale Park, May), Taste of Cincinnati.
    competitors: ["tacos and tequila festival cincinnati", "tacos and tequila festival florence", "tacos and tequila fest", "real taco fest cincinnati", "cincinnati taco festival", "taco fest cincinnati", "taste of cincinnati", "cincinnati margarita festival", "cincinnati food festival"],
    nearby: ["northern kentucky", "covington", "newport ky", "mason", "west chester"],
    media: ["cincinnati.com", "wcpo.com", "wlwt.com", "fox19.com", "local12.com", "citybeat.com", "cincinnatimagazine.com"],
  },
  cleveland: {
    name: "Cleveland", area: "30 miles around the Cuyahoga County Fairgrounds (Berea)", venue: "Cuyahoga County Fairgrounds", month: "july",
    // Researched Dec 2026: Tacos & Tequila Festival (ForeFront Field, Avon — July 25 2026, same weekend as ours), Cleveland Taco Fest (Labor Day), Cleveland Taco Week.
    competitors: ["tacos and tequila festival cleveland", "tacos and tequila festival avon", "tacos and tequila forefront field", "tacos and tequila fest", "cleveland taco fest", "cleveland taco festival", "cleveland taco week", "cleveland margarita festival", "cleveland food festival"],
    nearby: ["berea", "middleburg heights", "strongsville", "parma", "lakewood", "westlake"],
    media: ["cleveland.com", "wkyc.com", "news5cleveland.com", "fox8.com", "clevescene.com", "clevelandmagazine.com"],
  },
  columbus: {
    name: "Columbus", area: "30 miles around downtown Columbus", venue: "venue TBA", month: "august",
    // Researched Dec 2026: Columbus Taco Fest, Columbus Taco Week (Aug), Tacos & Tequila touring festival.
    competitors: ["columbus taco fest", "columbus taco festival", "taco fest columbus ohio", "columbus taco week", "tacos and tequila festival columbus", "tacos and tequila fest", "columbus margarita festival", "columbus food festival"],
    nearby: ["dublin ohio", "westerville", "grandview", "short north", "hilliard"],
    media: ["dispatch.com", "10tv.com", "nbc4i.com", "abc6onyourside.com", "columbusunderground.com", "columbusmonthly.com", "614now.com"],
  },
  phoenix: {
    name: "Phoenix", area: "30 miles around downtown Phoenix", venue: "venue TBA", month: "",
    // Researched Dec 2026: Taco Fest (Salt River Fields, Oct), Arizona Taco Festival, Spirits of Mexico Festival (Mar), Taste Tequila (Scottsdale), Arizona Arte Agave.
    competitors: ["taco fest salt river fields", "arizona taco festival", "scottsdale taco festival", "taco fest phx", "spirits of mexico festival", "taste tequila scottsdale", "arizona arte agave festival", "phoenix tequila festival", "scottsdale tequila festival"],
    nearby: ["scottsdale", "tempe", "mesa", "chandler", "glendale az"],
    media: ["azcentral.com", "abc15.com", "12news.com", "fox10phoenix.com", "phoenixnewtimes.com"],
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

  const vipUrl = `https://www.tequilafestusa.com/events/${city}#vip`;
  const vipPerks = "Private VIP lounge, 8 super-premium pours, build-your-own taco bar, priority entry, VIP bartenders, VIP-only souvenir";
  const warm = `Facebook event responders, video viewers (50%+), Page/Instagram engagers 365d, website visitors 180d (${sites})`;
  const mediaSites = f.media;

  return [
    // Announce — 120 to 61 days out
    meta({ phase: "announce", sort_order: 10, title: "Facebook event — responses", start_offset_days: 120, end_offset_days: 61, budget: 300,
      objective: "Engagement → Event responses, promoting the city Page's Facebook event",
      audience: `21+, ${f.area}; interests tequila, margaritas, Mexican food, festivals, live music.`,
      notes: "Each 'Going'/'Interested' shows in that person's friends' feeds and adds them to the event-responder audience every later retargeting ad uses. Video or best event photo." }),
    meta({ phase: "announce", sort_order: 20, title: "Video views — event recap", start_offset_days: 120, end_offset_days: 61, budget: 300,
      objective: "Awareness → ThruPlay, Reels + Stories + Feed",
      audience: `21+, ${f.area}, broad.`,
      notes: `${city === "phoenix" ? "No Phoenix footage yet: use Ohio recap cuts until there is." : `Short vertical cuts from the ${f.name} event videos in Dropbox (tequila-fest-content/${f.name}).`} Cheapest way to build a large warm audience: people who watch 50%+ get retargeted with ticket ads later.` }),

    // Build — 60 to 29 days out
    meta({ phase: "build", sort_order: 10, title: "Sales — video + carousel, early bird", start_offset_days: 60, end_offset_days: 29, budget: 500,
      objective: "Sales (pixel Purchase), Advantage+ placements incl. Reels, Facebook, Instagram, Messenger, Audience Network",
      audience: `21+, ${f.area}; interests tequila, margaritas, Mexican food, food festivals, live music. Exclude people who already bought.`,
      notes: "Two ads: a 15–30s video cut and the carousel (city creative first, then event photos). Copy: live music, Best Table and Brand voting, contests and giveaways. No emojis." }),
    meta({ phase: "build", sort_order: 15, title: "Facebook event — responses (keep it growing)", start_offset_days: 60, end_offset_days: 29, budget: 150,
      objective: "Engagement → Event responses", audience: `21+, ${f.area}, plus video viewers who haven't responded yet.` }),
    meta({ phase: "build", sort_order: 20, title: "VIP — the premium experience", start_offset_days: 60, end_offset_days: 29, budget: 200,
      objective: `Sales (pixel Purchase), landing on ${vipUrl}`,
      audience: `21+, ${f.area}; lookalike of past VIP buyers (needs the buyer-list OK), interests premium spirits, fine dining, cocktail bars, luxury. Exclude purchasers.`,
      notes: `VIP only, not the general ticket. Perks: ${vipPerks}. Show the VIP lounge and pours.` }),
    google({ phase: "build", sort_order: 30, title: "TEST · Search — brand + tequila festival", start_offset_days: 60, end_offset_days: 29, budget: 150,
      objective: "Search, Maximize conversions on Purchase (GTM)", audience: f.area, keywords: [...brand, ...core],
      notes: "Search's share of the 2027 test ($500 per city across the season, same weeks as PMax and Demand Gen)." }),
    google({ phase: "build", sort_order: 35, title: "TEST · Performance Max", start_offset_days: 60, end_offset_days: 29, budget: 150,
      objective: "Performance Max, Maximize conversion value on Purchase (GTM) only; final URL expansion off",
      audience: `${f.area}. Audience signals: site visitors (${sites}), past buyers list, custom segment of local media sites.`,
      keywords: mediaSites,
      notes: "Brand exclusion on (Tequila Fest names) so PMax can't take credit for brand searches Search would win. Assets: event photos + the city videos (otherwise Google auto-makes poor videos). Same $500 season budget as Search and Demand Gen." }),
    google({ phase: "build", sort_order: 40, title: "TEST · Demand Gen — YouTube/Discover/Gmail video", start_offset_days: 60, end_offset_days: 29, budget: 150,
      objective: "Demand Gen, Maximize conversions on Purchase (GTM)",
      audience: `${f.area}. Custom segment: people who browse local media sites (listed as keywords) or search festival/tequila terms; plus lookalike of site visitors.`,
      keywords: mediaSites,
      notes: "Taps local media audiences without paying their rates. Uses the city videos." }),
    owned("email", { phase: "build", sort_order: 30, title: "Email: lineup + early bird ends soon", start_offset_days: 45, end_offset_days: 45,
      audience: `Brevo list for ${f.name} (past buyers + signups)` }),

    // Hit it hard — 28 to 8 days out
    meta({ phase: "push", sort_order: 10, title: "Sales push — broad + lookalike", start_offset_days: 28, end_offset_days: 8, budget: 500,
      objective: "Sales (pixel Purchase), Advantage+ audience, all placements incl. Reels",
      audience: `21+, ${f.area}. Lookalike of past buyers once the owner approves uploading the hashed buyer list.`,
      notes: "Video + carousel rotating. Price-increase message once the next price tier is set." }),
    meta({ phase: "push", sort_order: 15, title: "Retargeting — warm audiences", start_offset_days: 28, end_offset_days: 8, budget: 300,
      objective: "Sales (pixel Purchase)", audience: `${warm}. Exclude purchasers.`,
      notes: "Different images/video cuts from the prospecting ads so the same people don't see the same ad twice." }),
    meta({ phase: "push", sort_order: 20, title: "VIP push — limited VIP", start_offset_days: 28, end_offset_days: 8, budget: 250,
      objective: `Sales (pixel Purchase), landing on ${vipUrl}`,
      audience: `${warm}, plus the VIP lookalike. Exclude people who already bought VIP.`,
      notes: `"VIP is limited" once it is past half sold (check Admin → Events). Perks: ${vipPerks}.` }),
    meta({ phase: "push", sort_order: 25, title: "Partnership ads with local media", start_offset_days: 28, end_offset_days: 8, budget: 150,
      objective: "Sales (pixel Purchase) run as Meta partnership ads from a media partner's Facebook/Instagram handle",
      audience: `21+, ${f.area}; the partner's followers and engagers.`,
      notes: "Ask each media partner (Taste CLE, Radio 107.3, m Radio, and whoever runs your paid media in this city) to approve partnership ads, a one-click permission on their account. Our ad then shows as theirs to their audience, and we control the spend instead of paying their rate. Give each partner a promo code so their sales can be counted." }),
    google({ phase: "push", sort_order: 30, title: "TEST · Search — things to do + competitors", start_offset_days: 28, end_offset_days: 8, budget: 250,
      objective: "Search: one ad group for things-to-do searches, one for competitor festival names", audience: f.area, keywords: [...generic, ...f.competitors],
      notes: "Bid on competitor festival names; never use their names in ad text (trademark policy)." }),
    google({ phase: "push", sort_order: 35, title: "TEST · Performance Max (raise budget)", start_offset_days: 28, end_offset_days: 8, budget: 250,
      objective: "Performance Max, Maximize conversion value", audience: "Same as build", keywords: mediaSites }),
    google({ phase: "push", sort_order: 40, title: "TEST · Demand Gen — remarketing + media audiences", start_offset_days: 28, end_offset_days: 8, budget: 200,
      objective: "Demand Gen, Maximize conversions",
      audience: `Remarketing: visitors of ${sites}. Plus the local-media custom segment. Exclude purchasers.`, keywords: mediaSites }),
    owned("email", { phase: "push", sort_order: 40, title: "Email: 4 weeks out — prices go up", start_offset_days: 28, end_offset_days: 28 }),
    owned("sms", { phase: "push", sort_order: 45, title: "Text: 2 weeks out reminder", start_offset_days: 14, end_offset_days: 14, audience: `TextMagic ${f.name} list (opted in)` }),

    // Final week — retargeting
    meta({ phase: "final", sort_order: 10, title: "Final push — retargeting", start_offset_days: 7, end_offset_days: 1, budget: 250,
      objective: "Sales (pixel Purchase)",
      audience: `Started checkout without buying, ${warm}. Exclude purchasers.`,
      notes: "Urgency: 'This Saturday', 'last chance for online prices', countdown. Same-day ad set on event morning if tickets remain." }),
    meta({ phase: "final", sort_order: 15, title: "VIP last call", start_offset_days: 7, end_offset_days: 1, budget: 100,
      objective: `Sales (pixel Purchase), landing on ${vipUrl}`, audience: `${warm}. Exclude VIP buyers.`,
      notes: "Upgrade angle: 'Make it VIP: skip the line, private lounge, 8 super-premium pours.'" }),
    google({ phase: "final", sort_order: 20, title: "TEST · Search — this weekend / last minute", start_offset_days: 7, end_offset_days: 0, budget: 100,
      objective: "Search", audience: f.area, keywords: [...brand, ...lastMinute] }),
    google({ phase: "final", sort_order: 25, title: "TEST · Performance Max — final week", start_offset_days: 7, end_offset_days: 0, budget: 100,
      objective: "Performance Max, Maximize conversion value", audience: "Same as build" }),
    google({ phase: "final", sort_order: 30, title: "TEST · Demand Gen remarketing — final week", start_offset_days: 7, end_offset_days: 1, budget: 150,
      objective: "Demand Gen, Maximize conversions", audience: `Visitors of ${sites} in the last 30 days, excluding purchasers.` }),
    owned("email", { phase: "final", sort_order: 30, title: "Email: this weekend", start_offset_days: 5, end_offset_days: 5 }),
    owned("sms", { phase: "final", sort_order: 35, title: "Text: tomorrow — last chance online", start_offset_days: 1, end_offset_days: 1 }),

    // After
    owned("email", { phase: "post", sort_order: 10, title: "Email: thank you + photos + next year's early bird", start_offset_days: -2, end_offset_days: -2,
      audience: "Everyone who bought" }),
  ];
}
