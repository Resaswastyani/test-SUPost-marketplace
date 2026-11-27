import { NextResponse, type NextRequest } from "next/server";
import { fetchListing } from "@/lib/listings";
import { getSellerByEmail, isPayable, refreshSeller } from "@/lib/sellers";
import {
  CURRENCY,
  applicationFee,
  getStripe,
  hasStripe,
  isChargeableAmount,
  platformFeePercent,
  toCents,
} from "@/lib/stripe";
import { getSupabaseAdmin, hasSupabaseAdmin } from "@/lib/supabase-admin";
import { isUuid } from "@/lib/validation";

/**
 * POST /api/checkout   { listing_id }
 * Creates a Stripe Checkout Session as a *direct charge* on the seller's
 * connected account, with the platform fee taken as an application fee.
 * A pending order is stored; the webhook marks it paid and the listing sold.
 */
export async function POST(request: NextRequest) {
  if (!hasStripe() || !hasSupabaseAdmin()) {
    return NextResponse.json({ error: "Payments are not configured on this server." }, { status: 503 });
  }

  let body: Record<string, unknown>;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON body." }, { status: 400 });
  }
  const listingId = body.listing_id;
  if (!isUuid(listingId)) {
    return NextResponse.json({ error: "Invalid listing." }, { status: 400 });
  }

  try {
    const listing = await fetchListing(listingId);
    if (!listing) return NextResponse.json({ error: "Listing not found." }, { status: 404 });
    if (listing.status === "sold") {
      return NextResponse.json({ error: "Sorry, this item has already been sold." }, { status: 409 });
    }
    if (!isChargeableAmount(listing.price)) {
      return NextResponse.json(
        { error: "This item can't be bought online (price must be between $0.50 and $999,999.99)." },
        { status: 400 }
      );
    }

    // Only sellers who finished Stripe onboarding can be paid. Re-check with Stripe.
    let seller = await getSellerByEmail(listing.seller_email);
    if (seller) seller = await refreshSeller(seller);
    if (!seller || !isPayable(seller)) {
      return NextResponse.json(
        { error: "This seller hasn't set up payments yet, so the item can't be bought online." },
        { status: 403 }
      );
    }

    const amount = toCents(listing.price);
    const fee = applicationFee(amount);
    const origin = request.nextUrl.origin;
    const orderId = crypto.randomUUID();

    const session = await getStripe().checkout.sessions.create(
      {
        mode: "payment",
        line_items: [
          {
            quantity: 1,
            price_data: {
              currency: CURRENCY,
              unit_amount: amount,
              product_data: {
                name: listing.title,
                description: listing.description?.slice(0, 300) || undefined,
                images: listing.image_url ? [listing.image_url] : undefined,
              },
            },
          },
        ],
        payment_intent_data: {
          application_fee_amount: fee,
          description: `Marketplace: ${listing.title}`,
          metadata: { order_id: orderId, listing_id: listing.id },
        },
        metadata: { order_id: orderId, listing_id: listing.id, app: "supost-marketplace" },
        client_reference_id: orderId,
        success_url: `${origin}/orders/success?session_id={CHECKOUT_SESSION_ID}`,
        cancel_url: `${origin}/item/${listing.id}?checkout=canceled`,
        expires_at: Math.floor(Date.now() / 1000) + 30 * 60,
      },
      { stripeAccount: seller.stripe_account_id }
    );

    const { error } = await getSupabaseAdmin().from("orders").insert({
      id: orderId,
      listing_id: listing.id,
      listing_title: listing.title,
      seller_email: seller.email,
      stripe_account_id: seller.stripe_account_id,
      checkout_session_id: session.id,
      currency: CURRENCY,
      amount_total: amount,
      application_fee_amount: fee,
      status: "pending",
    });
    if (error) {
      console.error("Saving order failed", error);
      await getStripe()
        .checkout.sessions.expire(session.id, {}, { stripeAccount: seller.stripe_account_id })
        .catch(() => {});
      return NextResponse.json({ error: "Could not start checkout. Please try again." }, { status: 500 });
    }

    return NextResponse.json({ url: session.url, fee_percent: platformFeePercent() });
  } catch (err) {
    console.error("Checkout failed", err);
    return NextResponse.json({ error: "Could not start checkout. Please try again." }, { status: 500 });
  }
}
