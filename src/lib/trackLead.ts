// Client-side: tells Google Tag Manager that someone signed up to take part
// (brand, vendor, sponsor, affiliate, press, or a brand inquiry).
//
// GTM turns this one `generate_lead` event into a GA4 key event, a Meta
// "Lead" and a secondary Google Ads conversion. Same nested `eventModel`
// shape as the purchase/begin_checkout pushes — GTM's variables read
// eventModel.*, so a flat push would arrive with every value undefined.
// Call it only after the server accepted the submission, so a rejected or
// duplicate form never counts as a lead.
export type LeadType =
  | "brand_checkout"
  | "brand_inquiry"
  | "vendor_application"
  | "sponsor_request"
  | "affiliate_application"
  | "press_request";

export function trackLead(lead: {
  type: LeadType;
  value?: number; // expected dollars, when the form has a price on it
  cities?: string[];
  email?: string;
  phone?: string;
}) {
  if (typeof window === "undefined") return;
  const w = window as unknown as { dataLayer?: unknown[] };
  w.dataLayer = w.dataLayer || [];
  w.dataLayer.push({
    event: "generate_lead",
    eventModel: {
      lead_type: lead.type,
      value: lead.value ?? 0,
      currency: "USD",
      festival_city: (lead.cities || []).join(","),
      // Cleared explicitly: GTM merges pushes, so an earlier purchase's
      // id or items on the same page would otherwise ride along.
      event_id: undefined,
      transaction_id: undefined,
      items: undefined,
      user_data: {
        email_address: lead.email || undefined,
        phone_number: lead.phone || undefined,
      },
    },
  });
}
