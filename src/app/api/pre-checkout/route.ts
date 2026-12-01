import { NextRequest, NextResponse } from "next/server";
import { metaBrowserContext } from "@/lib/metaConversions";
import { stripe } from "@/lib/stripe";
import { TICKET_PRICES, TICKET_LABELS, type TicketType } from "@/lib/ticket-config";
import { getEvent } from "@/lib/events";
import { verifyTurnstile } from "@/lib/turnstile";
import { supabaseAdmin } from "@/lib/supabase";
import { calculateFeesForCart } from "@/lib/fees";
import { areTicketSalesClosed, ticketSalesClosedMessage } from "@/lib/eventSales";
import { eventLabel } from "@/lib/eventLabel";
import { validateCoupon } from "@/lib/coupons";
import type { SupabaseClient } from "@supabase/supabase-js";

interface CartItem { ticketType: TicketType; quantity: number; price: number; platformFee?: number; }

export async function POST(req: NextRequest) {
  const { firstName, lastName, email, phone, eventSlug, items, ticketType, quantity, captchaToken, refCode, couponCode } = await req.json();

  // Affiliate attribution — set as a cookie by /go/[slug] when the buyer
  // arrived through an affiliate's link/QR code, not a query param, since
  // they may land on any page and browse elsewhere before checking out.
  const affiliateCode = req.cookies.get("tf_aff")?.value || "";

  if (!firstName || !email || !eventSlug) {
    return NextResponse.json({ error: "Missing required fields" }, { status: 400 });
  }

  // Turnstile verification — always enforced (verifyTurnstile self-skips in dev when no secret is set)
  const ip = req.headers.get("cf-connecting-ip") || req.headers.get("x-forwarded-for") || undefined;
  const captchaOk = await verifyTurnstile(captchaToken || "", ip);
  if (!captchaOk) return NextResponse.json({ error: "CAPTCHA verification failed" }, { status: 400 });

  const event = getEvent(eventSlug);
  if (!event) return NextResponse.json({ error: "Event not found" }, { status: 404 });

  const db = supabaseAdmin as any;

  // getEvent() above reads the STATIC src/lib/events.ts list, which carries no
  // status and no live date — on its own it will happily sell a festival that
  // finished last month. Check the real DB row before creating any Stripe
  // session. A slug with no DB row is let through rather than blocked, so a
  // naming mismatch can't take checkout down for a live event.
  const { data: eventRow } = await db
    .from("events")
    .select("status, date_iso")
    .eq("slug", eventSlug)
    .maybeSingle();
  if (eventRow && areTicketSalesClosed(eventRow.status, eventRow.date_iso)) {
    return NextResponse.json(
      { error: ticketSalesClosedMessage(eventRow.status) },
      { status: 409 },
    );
  }

  // Year comes from the event's own date (DB first, static definition as a
  // fallback), never a literal — see src/lib/eventLabel.ts.
  const label = eventLabel(event.city, eventRow?.date_iso ?? event.dateISO);

  // Anyone who's ever disputed a charge with us is blocked from buying
  // again — checked before any Stripe/Supabase writes happen.
  const { data: blacklisted } = await db.from("blacklisted_buyers").select("id").eq("email", email.trim().toLowerCase()).maybeSingle();
  if (blacklisted) {
    return NextResponse.json({ error: "Unable to process this order. Please contact support." }, { status: 403 });
  }

  // Support both old single-item format and new multi-item cart format
  const cartItems: CartItem[] = items?.length > 0
    ? items
    : [{ ticketType: ticketType as TicketType, quantity: Number(quantity) || 1, price: TICKET_PRICES[ticketType as TicketType] / 100 }];

  if (cartItems.length === 0) {
    return NextResponse.json({ error: "No tickets selected" }, { status: 400 });
  }

  // Promo code: validated here with the server's own prices (TICKET_PRICES,
  // the same amounts Stripe is charged below), including the per-customer
  // limit now that the email is known. A bad code fails the request rather
  // than silently charging full price.
  let coupon: { code: string; discount: number } | null = null;
  if (typeof couponCode === "string" && couponCode.trim()) {
    const ticketSubtotalServer = cartItems.reduce((s, i) => s + (TICKET_PRICES[i.ticketType] || 0) / 100 * i.quantity, 0);
    const check = await validateCoupon(db as SupabaseClient, { code: couponCode, city: event.city, ticketSubtotal: ticketSubtotalServer, email });
    if (!check.ok) return NextResponse.json({ error: check.error, couponError: true }, { status: 400 });
    coupon = { code: check.coupon.code, discount: check.discount };
  }

  // Save lead to Supabase immediately
  const fullName = `${firstName} ${lastName}`.trim();
  await db.from("customer_accounts").upsert({
    email: email.toLowerCase(),
    first_name: firstName,
    last_name: lastName || null,
    phone: phone || null,
  }, { onConflict: "email", ignoreDuplicates: false });

  const appUrl = process.env.NEXT_PUBLIC_APP_URL || "https://tequila-fest-usa.vercel.app";
  const orderNumber = `TF-${Date.now().toString(36).toUpperCase()}`;
  const totalQty = cartItems.reduce((s, i) => s + i.quantity, 0);
  const totalAmount = cartItems.reduce((s, i) => s + i.price * i.quantity, 0); // tickets only, fees added below

  // Calculate service fee using per-type platform fees
  const fees = calculateFeesForCart(
    cartItems.map(i => ({ price: i.price, quantity: i.quantity, platformFee: i.platformFee ?? 3.00 }))
  );
  const serviceFeeCents = Math.round(fees.serviceFee * 100);

  // Build Stripe line items from cart + service fee
  const stripeLineItems = [
    ...cartItems.map(item => ({
      price_data: {
        currency: "usd",
        unit_amount: TICKET_PRICES[item.ticketType],
        product_data: {
          name: `${TICKET_LABELS[item.ticketType]} — ${label}`,
          description: `${event.date} · ${event.venue}, ${event.venueDetail}`,
        },
      },
      quantity: item.quantity,
    })),
    {
      price_data: {
        currency: "usd",
        unit_amount: serviceFeeCents,
        product_data: {
          name: "Service Fee",
        },
      },
      quantity: 1,
    },
  ];

  // Build ticket summary for metadata
  const ticketSummary = cartItems.map(i => `${i.quantity}x ${TICKET_LABELS[i.ticketType]}`).join(", ");
  const primaryType = cartItems.sort((a, b) => b.quantity - a.quantity)[0]?.ticketType || "earlyBird";

  // The discount goes on as a single-use Stripe coupon for exactly this
  // amount, so Stripe's amount_total (what the webhook records as the order
  // total and what the purchase tracking reports) is the discounted price.
  let stripeDiscounts: { coupon: string }[] | undefined;
  if (coupon) {
    const stripeCoupon = await stripe.coupons.create({
      amount_off: Math.round(coupon.discount * 100),
      currency: "usd",
      duration: "once",
      max_redemptions: 1,
      name: `Promo ${coupon.code}`,
      metadata: { couponCode: coupon.code, orderNumber },
    });
    stripeDiscounts = [{ coupon: stripeCoupon.id }];
  }

  const session = await stripe.checkout.sessions.create({
    payment_method_types: ["card"],
    mode: "payment",
    customer_email: email,
    // Required (not "auto") — an entered-but-unverified billing address is
    // the core evidence that wins a chargeback dispute later.
    billing_address_collection: "required",
    // Stripe won't take both; with no code applied, keep its own promo field as before.
    ...(stripeDiscounts ? { discounts: stripeDiscounts } : { allow_promotion_codes: true }),
    line_items: stripeLineItems,
    success_url: `${appUrl}/ticket-confirmation?session_id={CHECKOUT_SESSION_ID}&event=${eventSlug}`,
    cancel_url: `${appUrl}/events/${eventSlug}`,
    metadata: {
      type: "ticket_purchase",
      eventSlug,
      ticketType: primaryType,
      quantity: String(totalQty),
      ticketSummary,
      eventCity: event.city,
      customerName: fullName,
      customerEmail: email,
      customerPhone: phone || "",
      orderNumber,
      cartItems: JSON.stringify(cartItems.map(i => ({ type: i.ticketType, qty: i.quantity }))),
      serviceFee: fees.serviceFee.toFixed(2),
      platformFee: fees.platformFee.toFixed(2),
      // Affiliate commission is computed from this, so it's net of any promo.
      ticketSubtotal: Math.max(0, totalAmount - (coupon?.discount ?? 0)).toFixed(2),
      couponCode: coupon?.code ?? "",
      discountAmount: coupon ? coupon.discount.toFixed(2) : "",
      refCode: refCode || "",
      affiliateCode,
      // For the Meta Conversions API Purchase the webhook sends (match quality).
      ...metaBrowserContext(req),
    },
    payment_intent_data: {
      description: `${label} — ${ticketSummary}`,
      metadata: { eventSlug, customerEmail: email },
    },
  });

  return NextResponse.json({ url: session.url, sessionId: session.id, orderNumber, totalAmount: Math.max(0, totalAmount - (coupon?.discount ?? 0)), discount: coupon?.discount ?? 0, totalQty, email, phone });
}
