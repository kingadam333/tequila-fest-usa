"use client";

import { useEffect } from "react";

// Kept in step with metaPurchaseEventId() in src/lib/metaConversions.ts (server-only file).
const metaPurchaseEventId = (orderNumber: string) => `purchase_${orderNumber}`;

export interface PurchaseData {
  transactionId: string;
  value: number;
  currency?: string;
  quantity?: number;
  itemName: string;
  itemCity?: string;
  email?: string;
  phone?: string;
}

// Shared by all post-payment confirmation pages (tickets, brand packages,
// vendor spots) so every purchase type feeds the same dataLayer shape GTM's
// pre-built Meta Pixel / GA4 tags expect (nested under eventModel, with
// user_data for Advanced Matching) instead of each page reinventing this.
export default function PurchaseDataLayerPush({ data }: { data: PurchaseData }) {
  useEffect(() => {
    // Once per order per browser. Reopening the confirmation page (from the
    // email, history, a refresh) used to send the purchase again: Meta counted
    // 6 purchases for 4 real orders in Nov 2026. Storage can be blocked
    // (private mode), in which case we still send — a rare duplicate beats a
    // lost sale.
    const seenKey = `tf_purchase_sent_${data.transactionId}`;
    try {
      if (localStorage.getItem(seenKey)) return;
      localStorage.setItem(seenKey, String(Date.now()));
    } catch { /* storage unavailable — send anyway */ }
    (window as any).dataLayer = (window as any).dataLayer || [];
    (window as any).dataLayer.push({
      event: "purchase",
      eventModel: {
        // Same id the server sends to Meta's Conversions API, so Meta merges
        // the browser and server copies of this purchase into one.
        event_id: metaPurchaseEventId(data.transactionId),
        transaction_id: data.transactionId,
        value: data.value,
        currency: data.currency || "USD",
        items: [{
          item_id: data.itemName,
          item_name: data.itemName,
          item_city: data.itemCity || "",
          quantity: data.quantity ?? 1,
          price: data.value,
        }],
        user_data: {
          email_address: data.email || undefined,
          phone_number: data.phone || undefined,
        },
      },
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [data.transactionId]);

  return null;
}
