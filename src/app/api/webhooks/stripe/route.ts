import { NextRequest, NextResponse } from "next/server";
import { stripe } from "@/lib/stripe";
import { resend, FROM_EMAIL, FROM_VENDORS, qrTicketHtml } from "@/lib/resend";
import { getEvent } from "@/lib/events";
import { syncTicketBuyerToMarketingLists } from "@/lib/marketingSync";
import { ensureCustomerLogin } from "@/lib/accountActions";
import { checkAndAwardReferralMilestone } from "@/lib/referralRewards";
import { TICKET_LABELS } from "@/lib/stripe";
import type Stripe from "stripe";
import crypto from "crypto";
import { handleSponsorCheckoutCompleted } from "@/lib/sponsorReservations";
import { sendMetaPurchase, type MetaBrowserContext } from "@/lib/metaConversions";

// Browser details /api/pre-checkout and /api/brand-checkout put in the session metadata.
const browserFrom = (md: Stripe.Metadata | null | undefined): MetaBrowserContext => ({
  fbp: md?.fbp || undefined, fbc: md?.fbc || undefined, clientIp: md?.clientIp || undefined, clientUa: md?.clientUa || undefined,
});

// Disable body parsing — Stripe needs raw body for signature verification
export async function POST(req: NextRequest) {
  const body = await req.text();
  const sig = req.headers.get("stripe-signature");

  if (!sig) {
    return NextResponse.json({ error: "Missing stripe-signature header" }, { status: 400 });
  }

  if (!process.env.STRIPE_WEBHOOK_SECRET) {
    return NextResponse.json({ error: "Webhook secret not configured" }, { status: 500 });
  }

  let event: Stripe.Event;
  try {
    event = stripe.webhooks.constructEvent(body, sig, process.env.STRIPE_WEBHOOK_SECRET);
  } catch (err) {
    console.error("Webhook signature verification failed:", err);
    return NextResponse.json({ error: "Invalid signature" }, { status: 400 });
  }

  try {
    switch (event.type) {
      case "checkout.session.completed": {
        const session = event.data.object as Stripe.Checkout.Session;
        if (session.metadata?.type === "brand_package") {
          await handleBrandPackagePaid(session);
        } else if (session.metadata?.type === "sponsor") {
          await handleSponsorCheckoutCompleted(session);
        } else if (session.metadata?.type === "vendor") {
          await handleVendorPaid(session);
        } else if (session.metadata?.type === "brand_invoice") {
          await handleBrandInvoicePaid(session);
        } else {
          await handleCheckoutComplete(session);
        }
        break;
      }
      case "payment_intent.payment_failed": {
        const intent = event.data.object as Stripe.PaymentIntent;
        console.log("Payment failed:", intent.id, intent.last_payment_error?.message);
        break;
      }
      case "charge.refunded": {
        const charge = event.data.object as Stripe.Charge;
        console.log("Charge refunded:", charge.id);
        await handleRefund(charge);
        break;
      }
      case "charge.dispute.created":
      case "charge.dispute.updated":
      case "charge.dispute.closed": {
        const dispute = event.data.object as Stripe.Dispute;
        console.log("Dispute event:", event.type, dispute.id, dispute.status);
        await handleDispute(dispute);
        break;
      }
    }
  } catch (err) {
    console.error("Webhook handler error:", err);
    return NextResponse.json({ error: "Webhook handler failed" }, { status: 500 });
  }

  return NextResponse.json({ received: true });
}

async function handleCheckoutComplete(session: Stripe.Checkout.Session) {
  const { eventSlug, ticketType, quantity, eventCity, customerName: metaName, customerPhone, ticketSummary } = session.metadata || {};
  const customerEmail = session.customer_email || session.customer_details?.email || "";
  const customerName = metaName || session.customer_details?.name || "Guest";
  const firstName = customerName.split(" ")[0] || "there";
  const amountTotal = (session.amount_total || 0) / 100;
  const qty = parseInt(quantity || "1");
  const orderNumber = session.metadata?.orderNumber || `TF-${new Date().getFullYear()}-${session.id.slice(-6).toUpperCase()}`;

  // /api/pre-checkout supports a multi-type cart (e.g. 1 GA + 1 Early Bird)
  // and stores the full per-type breakdown here — `ticketType`/`quantity`
  // above are a collapsed "primary type"/total summary only, good for the
  // order-level record but NOT for generating individual ticket_instances
  // (every ticket in the order would otherwise get stamped with the same
  // primary type, which is the mixed-cart mislabeling bug at check-in).
  let cartItemsParsed: { type: string; qty: number }[] = [];
  try {
    cartItemsParsed = JSON.parse(session.metadata?.cartItems || "[]");
  } catch {
    cartItemsParsed = [];
  }
  const cartItemsForInstances = cartItemsParsed.length > 0 ? cartItemsParsed : [{ type: ticketType || "", qty }];

  console.log("✅ Payment completed:", { sessionId: session.id, customerEmail, eventSlug, ticketType, qty, amountTotal });

  // 1. Write order to Supabase
  if (process.env.NEXT_PUBLIC_SUPABASE_URL && process.env.SUPABASE_SERVICE_ROLE_KEY) {
    try {
      const { supabaseAdmin } = await import("@/lib/supabase");
      const event = eventSlug ? getEvent(eventSlug) : null;

      // Create order record
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      const db = supabaseAdmin as any;

      // Resolve the current DB event row's id for this slug — stamped onto
      // every ticket_instance below so sold counts stay tied to the exact
      // event purchased against even after a future year rollover reassigns
      // this same slug to a new event row.
      let dbEventId: string | null = null;
      if (eventSlug) {
        const { data: eventRow } = await db.from("events").select("id").eq("slug", eventSlug).maybeSingle();
        dbEventId = eventRow?.id || null;
      }

      // Pull the card verification results Stripe already ran at checkout
      // (CVC + billing-address match) — not present on the Checkout Session
      // itself, only on the underlying charge. Captured now, while it's
      // available, since this is the evidence that actually wins a
      // chargeback dispute later (proof the buyer's own card details were
      // used, not a stolen number with a guessed CVC).
      let billingAddress: Record<string, unknown> | null = null;
      let cardCvcCheck: string | null = null;
      let cardAvsCheck: string | null = null;
      const paymentIntentId = typeof session.payment_intent === "string" ? session.payment_intent : null;
      if (paymentIntentId) {
        // Retried once — a transient Stripe API hiccup here would otherwise
        // permanently leave this order with no verification data on file,
        // with no way to backfill it later (Stripe doesn't expose historical
        // check results any other way).
        for (let attempt = 1; attempt <= 2; attempt++) {
          try {
            const pi = await stripe.paymentIntents.retrieve(paymentIntentId, {
              expand: ["latest_charge.payment_method_details"],
            });
            const charge = pi.latest_charge as Stripe.Charge | null;
            billingAddress = (charge?.billing_details?.address as unknown as Record<string, unknown>) || (session.customer_details?.address as unknown as Record<string, unknown>) || null;
            const checks = charge?.payment_method_details?.card?.checks;
            // Stripe always returns a check result for a card payment —
            // "pass"/"fail" if the network checked it, "unavailable" if the
            // issuing bank doesn't support the check, "unchecked" if Stripe
            // didn't run it. All four are meaningful evidence; only an
            // actual fetch failure (caught below) should leave this null.
            cardCvcCheck = checks?.cvc_check || null;
            cardAvsCheck = checks?.address_line1_check || checks?.address_postal_code_check || null;
            break;
          } catch (chargeErr) {
            console.error(`Failed to fetch charge details for dispute evidence (attempt ${attempt}):`, chargeErr);
            if (attempt === 2) break;
            await new Promise(r => setTimeout(r, 1500));
          }
        }
      }

      const orderPayload = {
        order_number: orderNumber,
        customer_email: customerEmail,
        customer_name: customerName,
        event_slug: eventSlug || "",
        event_city: eventCity || event?.city || "",
        ticket_type: ticketType || "",
        quantity: qty,
        unit_price: amountTotal / qty,
        subtotal: amountTotal,
        // Promo applied in /api/pre-checkout; amountTotal is already net of it.
        discount_amount: Number(session.metadata?.discountAmount) || 0,
        coupon_code: session.metadata?.couponCode || null,
        total: amountTotal,
        stripe_session_id: session.id,
        stripe_payment_intent_id: paymentIntentId,
        status: "paid",
        billing_address: billingAddress,
        card_cvc_check: cardCvcCheck,
        card_avs_check: cardAvsCheck,
      };
      const { data: order, error: orderError } = await db
        .from("ticket_orders")
        .insert(orderPayload)
        .select()
        .single();

      if (orderError) {
        console.error("Supabase order insert error:", orderError);
      } else if (order) {
        // Meta Conversions API — after the insert, which is unique on
        // stripe_session_id, so a retried webhook can't send it twice.
        const addr = (billingAddress || session.customer_details?.address || null) as { city?: string; state?: string; postal_code?: string; country?: string } | null;
        await sendMetaPurchase({
          orderNumber, value: amountTotal, email: customerEmail, phone: customerPhone || session.customer_details?.phone,
          name: customerName, address: addr, contentName: `${eventCity || event?.city || ""} ${ticketSummary || ticketType || "Tickets"}`.trim(),
          quantity: qty, sourcePath: "/ticket-confirmation", browser: browserFrom(session.metadata),
        });
        // Counted only once the order row exists, so a retried webhook whose
        // insert fails can't count the same purchase twice.
        if (session.metadata?.couponCode) {
          const { error: couponErr } = await db.rpc("increment_coupon_use", { p_code: session.metadata.couponCode });
          if (couponErr) console.error("[coupons] failed to count use of", session.metadata.couponCode, couponErr.message);
        }
        // Create individual ticket instances with QR codes — one row per
        // cart item type so a mixed-type order (e.g. 1 GA + 1 Early Bird)
        // gets each ticket stamped with ITS OWN type, not the order's
        // collapsed "primary" type.
        let ticketNumber = 0;
        const tickets = cartItemsForInstances.flatMap(item =>
          Array.from({ length: item.qty }, () => {
            ticketNumber++;
            return {
              order_id: order.id,
              ticket_number: ticketNumber,
              event_slug: eventSlug || "",
              event_city: eventCity || event?.city || "",
              event_id: dbEventId,
              ticket_type: item.type || "",
              holder_name: ticketNumber === 1 ? customerName : "Guest",
              qr_code: `TKT-${order.id.slice(-8).toUpperCase()}-${String(ticketNumber).padStart(3, "0")}-${crypto.randomBytes(4).toString("hex").toUpperCase()}`,
              status: "valid" as const,
            };
          })
        );

        const { error: ticketError } = await db.from("ticket_instances").insert(tickets);
        if (ticketError) console.error("Ticket instances error:", ticketError);

        // ── Award purchase points ──────────────────────────────────
        // GA Entry: 10 pts/ticket, no raffle. All other types: 100 pts/ticket + raffle eligible.
        // Comp tickets (amountTotal === 0) never earn points.
        if (customerEmail && amountTotal > 0) {
          try {
            // Sum per cart-item type instead of treating the whole order as
            // one type — a mixed GA + Early Bird order previously earned
            // points as if every ticket were the order's single "primary" type.
            const purchasePoints = cartItemsForInstances.reduce(
              (sum, item) => sum + item.qty * (item.type === "ga" ? 10 : 100), 0
            );
            const isGA = cartItemsForInstances.every(item => item.type === "ga");

            const { data: buyer } = await db
              .from("customer_accounts")
              .select("id, loyalty_points")
              .eq("email", customerEmail.toLowerCase())
              .single();

            if (buyer) {
              await db.from("customer_accounts")
                .update({ loyalty_points: (buyer.loyalty_points || 0) + purchasePoints })
                .eq("id", buyer.id);

              await db.from("loyalty_transactions").insert({
                customer_id: buyer.id,
                action_code: "ticket_purchase",
                points: purchasePoints,
                description: `Purchased ${ticketSummary || `${qty} ${isGA ? "GA Entry" : "All Inclusive"} ticket${qty > 1 ? "s" : ""}`} to Tequila Fest ${eventCity}`,
                source_id: order.id,
                source_type: "order",
              });
              console.log(`⭐ Awarded ${purchasePoints} points to ${customerEmail}`);
            }
          } catch (pointsErr) {
            console.error("Points award error:", pointsErr);
          }
        }

        // ── Auto-create Supabase Auth account ─────────────────────
        let newAccountPassword: string | null = null;
        if (customerEmail) {
          try {
            const nameParts = customerName.split(" ");
            newAccountPassword = await ensureCustomerLogin(
              customerEmail, nameParts[0] || firstName, nameParts.slice(1).join(" "), customerPhone || ""
            );
            if (newAccountPassword) console.log(`🔑 Account login created for ${customerEmail}`);
          } catch (authErr) {
            console.error("Auth account creation error:", authErr);
          }
        }

        // ── Send single ticket email with QR codes ─────────────────
        if (customerEmail) {
          try {
            const appUrl = process.env.NEXT_PUBLIC_APP_URL || "https://www.tequilafestusa.com";
            const ticketInstances = tickets.map((t: { qr_code: string; ticket_number: number; holder_name: string; ticket_type: string }, i: number) => ({
              qrCode: t.qr_code,
              ticketNumber: t.ticket_number || i + 1,
              totalInOrder: qty,
              holderName: t.holder_name || customerName,
              ticketType: TICKET_LABELS[t.ticket_type as keyof typeof TICKET_LABELS] || t.ticket_type || "All Inclusive",
            }));
            const ticketLabel = ticketSummary || TICKET_LABELS[ticketType as keyof typeof TICKET_LABELS] || ticketType || "All Inclusive";

            const emailResult = await resend.emails.send({
              from: FROM_EMAIL,
              to: customerEmail,
              subject: `🎟️ Your Tequila Fest ${eventCity || event?.city} Tickets — ${orderNumber}`,
              html: qrTicketHtml({
                firstName,
                eventCity: eventCity || event?.city || "USA",
                eventDate: event?.date || "2026",
                eventTime: event?.time || "3:00 PM – 9:00 PM",
                eventVenue: event ? `${event.venue}, ${event.venueDetail}` : "",
                orderNumber,
                tickets: ticketInstances,
                appUrl,
                total: amountTotal,
                ticketType: ticketLabel,
                // ticketSummary already spells out per-type quantities (e.g.
                // "1x GA Entry, 1x Early Bird") — omit the separate ×qty
                // prefix so a mixed-cart order doesn't double up the count.
                quantity: ticketSummary ? undefined : qty,
                newPassword: newAccountPassword || undefined,
              }),
            });
            console.log("🎟️ Ticket email sent:", JSON.stringify(emailResult));
          } catch (emailErr: any) {
            console.error("Failed to send ticket email:", emailErr?.message || emailErr);
          }
        }

        // ── Sync buyer to the correct per-city Brevo + TextMagic list ──
        // Awaited (not fire-and-forget) — Vercel can kill the function
        // before an un-awaited request completes once this handler returns.
        const buyerCity = eventCity || event?.city || "";
        if (customerEmail && buyerCity) {
          const nameParts = customerName.split(" ");
          await syncTicketBuyerToMarketingLists({
            city: buyerCity,
            email: customerEmail,
            firstName: nameParts[0] || firstName,
            lastName: nameParts.slice(1).join(" ") || undefined,
            phone: customerPhone || null,
          }).catch(err => console.error("Marketing list sync error:", err));
        }

        // ── Award referral points ──────────────────────────────────
        const refCode = session.metadata?.refCode;
        if (refCode) {
          try {
            const { data: refCodeRow } = await db
              .from("referral_codes")
              .select("customer_id")
              .eq("code", refCode)
              .single();

            if (refCodeRow && refCodeRow.customer_id !== order.customer_id) {
              const isGA = cartItemsForInstances.every(item => item.type === "ga");
              const POINTS = isGA ? 20 : 100;
              const ENTRIES = isGA ? 0 : 1; // GA referrals: points only, no raffle entry

              // Log the referral conversion (unique on referred_order_id, so a
              // retried webhook updates rather than duplicates)
              const { error: refRowErr } = await db.from("referrals").upsert({
                referral_code: refCode,
                referrer_customer_id: refCodeRow.customer_id,
                referred_email: customerEmail,
                referred_order_id: order.id,
                status: "converted",
                points_awarded: POINTS,
                raffle_entries: ENTRIES,
              }, { onConflict: "referred_order_id" });
              if (refRowErr) throw new Error(`referral log failed: ${refRowErr.message}`);

              // Add points to referrer's account. Atomic SQL increment: this
              // used db.raw(), which supabase-js doesn't have, so it threw
              // before crediting anyone and the transaction log + VIP-upgrade
              // milestone check below never ran either.
              const { error: pointsErr } = await db.rpc("add_loyalty_points", { p_customer_id: refCodeRow.customer_id, p_points: POINTS });
              if (pointsErr) throw new Error(`referral points credit failed: ${pointsErr.message}`);

              // Log the transaction
              await db.from("loyalty_transactions").insert({
                customer_id: refCodeRow.customer_id,
                action_code: "referral_conversion",
                points: POINTS,
                description: `Referral: ${customerEmail} bought a ticket to Tequila Fest ${eventCity}`,
                source_id: order.id,
                source_type: "referral",
              });

              console.log(`🎯 Referral awarded: ${POINTS} pts to ${refCodeRow.customer_id} for code ${refCode}`);

              // 5 converted referrals for this event -> free VIP upgrade on
              // one of the referrer's own tickets. Never trusts a stored
              // counter — recomputes live from `referrals` each time.
              await checkAndAwardReferralMilestone(db, refCode, eventSlug || "", refCodeRow.customer_id).catch(err =>
                console.error("Referral milestone award error:", err)
              );
            }
          } catch (refErr) {
            console.error("Referral award error:", refErr);
          }
        }

        // ── Award affiliate commission ──────────────────────────────
        // Commission is based on ticket revenue only (ticketSubtotal),
        // never the service fee — that's platform revenue, not sales the
        // affiliate actually drove. Distinct from the customer refer-a-
        // friend program above (referral_codes/referrals, points-based) —
        // this is the paid affiliate program (affiliates/affiliate_conversions).
        const affiliateCode = session.metadata?.affiliateCode;
        if (affiliateCode) {
          try {
            const { data: affiliate } = await db
              .from("affiliates")
              .select("id, commission_rate, status")
              .eq("referral_code", affiliateCode)
              .maybeSingle();

            if (affiliate && affiliate.status === "active") {
              const saleAmount = parseFloat(session.metadata?.ticketSubtotal || "0") || amountTotal;
              // commission_rate is stored as a fraction (e.g. 0.10 for 10%,
              // not a whole percent — see the numeric(4,3) note in
              // /api/admin/affiliates), so no /100 here.
              const commissionAmount = saleAmount * (Number(affiliate.commission_rate) || 0);

              await db.from("affiliate_conversions").upsert({
                affiliate_id: affiliate.id,
                order_id: order.id,
                event_city: eventCity || event?.city || "",
                event_slug: eventSlug || "",
                ticket_type: ticketType || "",
                quantity: qty,
                sale_amount: saleAmount,
                commission_amount: commissionAmount,
              }, { onConflict: "order_id" });

              console.log(`💰 Affiliate commission: $${commissionAmount.toFixed(2)} to ${affiliateCode} for order ${orderNumber}`);
            }
          } catch (affErr) {
            console.error("Affiliate commission error:", affErr);
          }
        }

        console.log(`📋 Order ${orderNumber} saved to Supabase with ${qty} ticket(s)`);
      }
    } catch (dbErr) {
      console.error("Supabase write error:", dbErr);
    }
  }
}

async function handleVendorPaid(session: Stripe.Checkout.Session) {
  if (!process.env.NEXT_PUBLIC_SUPABASE_URL || !process.env.SUPABASE_SERVICE_ROLE_KEY) return;

  const vendorApplicationId = session.metadata?.vendor_application_id;
  if (!vendorApplicationId) {
    console.error("Vendor payment webhook missing vendor_application_id metadata");
    return;
  }

  try {
    const { supabaseAdmin } = await import("@/lib/supabase");
    const { vendorConfirmationHtml } = await import("@/lib/resend");
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const db = supabaseAdmin as any;

    const { data: app } = await db.from("vendor_applications").select("*").eq("id", vendorApplicationId).single();
    if (!app) {
      console.error("Vendor payment webhook: application not found", vendorApplicationId);
      return;
    }
    if (app.paid) return; // already processed — idempotent guard against duplicate webhook delivery

    const amountTotal = (session.amount_total || 0) / 100;
    const paymentIntentId = typeof session.payment_intent === "string" ? session.payment_intent : null;
    const orderNumber = `TFV-${session.id.slice(-8).toUpperCase()}`;
    const qrCode = `TKT-${vendorApplicationId.replace(/-/g, "").slice(-8).toUpperCase()}-001-${crypto.randomBytes(4).toString("hex").toUpperCase()}`;

    const paidAt = new Date().toISOString();
    await db.from("vendor_applications").update({
      paid: true,
      paid_at: paidAt,
      order_number: orderNumber,
      qr_code: qrCode,
      stripe_payment_intent_id: paymentIntentId,
      updated_at: paidAt,
      // A completed payment is definitive proof the vendor received, opened,
      // and clicked the approval email — backfill these if Resend's webhook
      // events haven't arrived yet (or won't, e.g. sent before the tracking
      // webhook existed). Only fills gaps; never overwrites real event data.
      approval_email_delivered_at: app.approval_email_delivered_at || paidAt,
      approval_email_opened_at: app.approval_email_opened_at || paidAt,
      approval_email_clicked_at: app.approval_email_clicked_at || paidAt,
      approval_email_open_count: Math.max(app.approval_email_open_count || 0, 1),
      approval_email_click_count: Math.max(app.approval_email_click_count || 0, 1),
    }).eq("id", vendorApplicationId);

    // Past the app.paid guard, so this runs once per vendor payment.
    await sendMetaPurchase({
      orderNumber, value: amountTotal, email: app.email || session.customer_details?.email, phone: app.phone,
      name: app.name, address: session.customer_details?.address || null, contentName: `Vendor Spot — ${app.business_name}`,
      sourcePath: "/vendor-payment-success",
    });

    // Payment Links bake payment_intent_data.description in at *link creation*
    // time, so links generated before that field existed (or before an app
    // was re-approved) still produce PaymentIntents with no description. Set
    // it here instead, at actual payment time, so every vendor charge gets a
    // readable label in the Stripe dashboard regardless of when their link
    // was created.
    if (paymentIntentId) {
      const cities: string[] = app.cities?.length ? app.cities : ["Festival"];
      stripe.paymentIntents.update(paymentIntentId, {
        description: `Vendor - ${cities.join(", ")} (${app.business_name})`,
      }).catch((err: any) => console.error("Vendor PaymentIntent description update failed:", err));
    }

    const firstName = (app.name || "").split(" ")[0] || "there";

    // Auto-create an account for the vendor, same as ticket buyers, so they
    // can log in and see their vendor details — but never send a ticket email.
    let newAccountPassword: string | null = null;
    if (app.email) {
      try {
        const nameParts = (app.name || "").split(" ");
        newAccountPassword = await ensureCustomerLogin(
          app.email, nameParts[0] || firstName, nameParts.slice(1).join(" "), app.phone || ""
        );
      } catch (authErr) {
        console.error("Vendor auth account creation error:", authErr);
      }
    }

    if (app.email) {
      const appUrl = process.env.NEXT_PUBLIC_APP_URL || "https://www.tequilafestusa.com";
      await resend.emails.send({
        from: FROM_VENDORS,
        to: app.email,
        subject: `You're Confirmed! Vendor Spot Payment Received — ${orderNumber}`,
        html: vendorConfirmationHtml({
          firstName,
          businessName: app.business_name,
          cities: app.cities?.length ? app.cities : ["Festival"],
          orderNumber,
          total: amountTotal,
          qrCode,
          appUrl,
          newPassword: newAccountPassword || undefined,
        }),
      });
    }
  } catch (err) {
    console.error("handleVendorPaid error:", err);
  }
}

async function handleDispute(dispute: Stripe.Dispute) {
  if (!process.env.NEXT_PUBLIC_SUPABASE_URL || !process.env.SUPABASE_SERVICE_ROLE_KEY) return;
  try {
    const { supabaseAdmin } = await import("@/lib/supabase");
    const { syncDisputeToDb } = await import("@/lib/chargebacks");
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const db = supabaseAdmin as any;
    await syncDisputeToDb(db, dispute);
  } catch (err) {
    console.error("Dispute handling error:", err);
  }
}

async function handleRefund(charge: Stripe.Charge) {
  if (!process.env.NEXT_PUBLIC_SUPABASE_URL || !process.env.SUPABASE_SERVICE_ROLE_KEY) return;
  try {
    const { supabaseAdmin } = await import("@/lib/supabase");
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const db = supabaseAdmin as any;
    const paymentIntentId = typeof charge.payment_intent === "string" ? charge.payment_intent : charge.payment_intent?.id;
    if (paymentIntentId) {
      await db.from("ticket_orders").update({ status: "refunded", updated_at: new Date().toISOString() }).eq("stripe_payment_intent_id", paymentIntentId);
      const { data: ord } = await db.from("ticket_orders").select("id").eq("stripe_payment_intent_id", paymentIntentId).single();
      if (ord?.id) await db.from("ticket_instances").update({ status: "refunded" }).eq("order_id", ord.id);
    }
  } catch (err) {
    console.error("Refund update error:", err);
  }
}

// ─── Brand Package paid (from /api/brand-checkout) ───────────────────────────
// Admin-issued brand invoice paid through its Stripe Payment Link. Conditional
// on the invoice not already being paid/cancelled, so a retried webhook is a no-op.
async function handleBrandInvoicePaid(session: Stripe.Checkout.Session) {
  const invoiceNumber = session.metadata?.invoice_number;
  if (!invoiceNumber) {
    console.error("[brand-invoice] paid session missing invoice_number:", session.id);
    return;
  }
  const { supabaseAdmin } = await import("@/lib/supabase");
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const db = supabaseAdmin as any;
  const now = new Date().toISOString();
  const { data, error } = await db
    .from("brand_invoices")
    .update({ status: "paid", paid_at: now, stripe_session_id: session.id, updated_at: now })
    .eq("invoice_number", invoiceNumber)
    .in("status", ["draft", "sent"])
    .select("id");
  if (error) throw new Error(`[brand-invoice] failed to mark ${invoiceNumber} paid: ${error.message}`);
  if (!data?.length) console.warn(`[brand-invoice] ${invoiceNumber} paid via ${session.id} but was not draft/sent (already paid or cancelled?)`);
}

async function handleBrandPackagePaid(session: Stripe.Checkout.Session) {
  const md = session.metadata || {};
  const orderNumber = md.orderNumber || `TFB-${session.id.slice(-6).toUpperCase()}`;
  const brandName = md.brandName || "";
  const contactName = md.contactName || session.customer_details?.name || "";
  const contactEmail = session.customer_email || session.customer_details?.email || "";
  const contactPhone = md.contactPhone || "";
  const tier = md.tier || "";
  const cityLabels = md.cityLabels || "";
  const amount = (session.amount_total || 0) / 100;
  const paymentIntentId = typeof session.payment_intent === "string" ? session.payment_intent : "";

  // Mark paid (idempotent — pending row was inserted at session creation)
  // Also link or create a brand_contacts row by email so the order shows up
  // under the matching contact in admin → Brands.
  if (process.env.NEXT_PUBLIC_SUPABASE_URL && process.env.SUPABASE_SERVICE_ROLE_KEY) {
    try {
      const { supabaseAdmin } = await import("@/lib/supabase");
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      const db = supabaseAdmin as any;

      // ── Find or create brand_contacts entry by email ──
      let brandContactId: string | null = null;
      const emailLc = contactEmail.trim().toLowerCase();
      if (emailLc) {
        const { data: matched } = await db
          .from("brand_contacts")
          .select("id, brands, contact_phone")
          .ilike("contact_email", emailLc)
          .maybeSingle();
        if (matched) {
          brandContactId = matched.id;
          // Append the purchased brand to brands[] if not already present, and
          // backfill phone if the row didn't have one.
          const existingBrands: { name: string; price_per_bottle?: string }[] = Array.isArray(matched.brands) ? matched.brands : [];
          const hasBrand = !!existingBrands.find((b) => (b?.name || "").trim().toLowerCase() === brandName.trim().toLowerCase());
          const updates: Record<string, unknown> = {};
          if (!hasBrand && brandName.trim()) {
            updates.brands = [...existingBrands, { name: brandName.trim(), price_per_bottle: "" }];
          }
          if (!matched.contact_phone && contactPhone) {
            updates.contact_phone = contactPhone;
          }
          if (Object.keys(updates).length) {
            await db.from("brand_contacts").update(updates).eq("id", matched.id);
          }
        } else {
          const { data: created } = await db
            .from("brand_contacts")
            .insert({
              contact_name: contactName,
              contact_email: emailLc,
              contact_phone: contactPhone || null,
              contact_type: "self_distributed",
              brands: brandName.trim() ? [{ name: brandName.trim(), price_per_bottle: "" }] : [],
              notes: `Auto-created from brand package checkout (${orderNumber}).`,
            })
            .select("id")
            .single();
          brandContactId = created?.id || null;
        }
      }

      const { data: existing } = await db
        .from("brand_package_orders")
        .select("id, status")
        .eq("stripe_session_id", session.id)
        .single();
      if (existing) {
        if (existing.status !== "paid") {
          await db.from("brand_package_orders").update({
            status: "paid",
            stripe_payment_intent_id: paymentIntentId || null,
            paid_at: new Date().toISOString(),
            ...(brandContactId ? { brand_contact_id: brandContactId } : {}),
          }).eq("id", existing.id);
        } else {
          return; // already processed
        }
      } else {
        // Webhook arrived before insert (shouldn't happen, but safe)
        await db.from("brand_package_orders").insert({
          order_number: orderNumber,
          brand_name: brandName,
          contact_name: contactName,
          contact_email: contactEmail,
          contact_phone: contactPhone || null,
          tier,
          cities: (md.cities || "").split(",").filter(Boolean),
          amount,
          stripe_session_id: session.id,
          stripe_payment_intent_id: paymentIntentId || null,
          status: "paid",
          paid_at: new Date().toISOString(),
          brand_contact_id: brandContactId,
        });
      }
      // Only reached the first time this order is marked paid.
      await sendMetaPurchase({
        orderNumber, value: amount, email: contactEmail, phone: contactPhone, name: contactName,
        address: session.customer_details?.address || null, contentName: `${tier} Brand Package — ${brandName}`,
        sourcePath: "/brand-packages/success", browser: browserFrom(session.metadata),
      });
    } catch (err) {
      console.error("brand_package_orders write failed:", err);
    }
  }

  // Confirmation to the brand + notification to Adam
  try {
    const { resend, FROM_BRANDS } = await import("@/lib/resend");
    const confirmText =
`Hi ${contactName.split(" ")[0] || "there"},

Thanks for booking with Tequila Fest USA — we're excited to have ${brandName} on board.

Order: ${orderNumber}
Package: ${tier} Brand Package
Cities: ${cityLabels}
Total: $${amount.toFixed(2)}

Our team will be in touch this week with your onboarding details — booth requirements, signage cutoffs, and case-commitment specifics.

Questions? Just reply to this email.

— Adam Bossin
Tequila Fest USA`;
    await resend.emails.send({
      from: FROM_BRANDS,
      to: contactEmail,
      subject: `Booking confirmed — ${tier} Brand Package · ${brandName}`,
      text: confirmText,
    });

    await resend.emails.send({
      from: FROM_BRANDS,
      to: "adam@tequilafestusa.com",
      subject: `[NEW BRAND ORDER] ${brandName} — ${tier} · $${amount.toFixed(2)}`,
      text:
`New brand package order paid.

Order: ${orderNumber}
Brand: ${brandName}
Contact: ${contactName} <${contactEmail}>${contactPhone ? ` · ${contactPhone}` : ""}
Package: ${tier}
Cities: ${cityLabels}
Amount: $${amount.toFixed(2)}

Admin: https://www.tequilafestusa.com/admin`,
    });
  } catch (err) {
    console.error("brand confirmation email failed:", err);
  }
}
