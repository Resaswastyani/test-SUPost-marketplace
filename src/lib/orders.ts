import "server-only";
import type Stripe from "stripe";
import { getStripe } from "./stripe";
import { getSupabaseAdmin } from "./supabase-admin";
import type { Order } from "./types";

export type OrderWithListing = Order & {
  listing: { id: string; title: string; image_url: string | null; status: string } | null;
};

export async function getOrderBySession(sessionId: string): Promise<OrderWithListing | null> {
  const { data, error } = await getSupabaseAdmin()
    .from("orders")
    .select("*, listing:listings(id, title, image_url, status)")
    .eq("checkout_session_id", sessionId)
    .maybeSingle();
  if (error) throw new Error(`Failed to load order: ${error.message}`);
  return data as OrderWithListing | null;
}

/**
 * Called from the webhook when Checkout reports a paid session.
 * Marks the order paid and the listing sold. Safe to run more than once.
 * Returns null for sessions that aren't ours (the sandbox is shared).
 */
export async function completeOrder(
  session: Stripe.Checkout.Session,
  accountId: string | undefined
): Promise<Order | null> {
  const db = getSupabaseAdmin();
  const { data: order, error } = await db
    .from("orders")
    .select("*")
    .eq("checkout_session_id", session.id)
    .maybeSingle();
  if (error) throw new Error(`Failed to load order: ${error.message}`);
  if (!order) return null; // another app's session
  if (accountId && order.stripe_account_id !== accountId) {
    console.warn("Webhook account mismatch for order", order.id);
    return null;
  }

  if (order.status !== "paid") {
    const paymentIntent =
      typeof session.payment_intent === "string" ? session.payment_intent : session.payment_intent?.id;
    const { error: updateError } = await db
      .from("orders")
      .update({
        status: "paid",
        paid_at: new Date().toISOString(),
        payment_intent_id: paymentIntent ?? null,
        buyer_email: session.customer_details?.email ?? session.customer_email ?? null,
        amount_total: session.amount_total ?? order.amount_total,
      })
      .eq("id", order.id);
    if (updateError) throw new Error(`Failed to update order: ${updateError.message}`);
  }

  if (order.listing_id) {
    const { error: listingError } = await db
      .from("listings")
      .update({ status: "sold", sold_at: new Date().toISOString() })
      .eq("id", order.listing_id)
      .neq("status", "sold");
    if (listingError) throw new Error(`Failed to mark listing sold: ${listingError.message}`);
  }

  return { ...order, status: "paid" };
}

/**
 * Fallback for when the webhook hasn't arrived (or couldn't be registered):
 * ask Stripe directly whether the Checkout Session was paid, and if so run
 * the same idempotent completion as the webhook. Only trusts Stripe's answer.
 */
export async function reconcileOrderWithStripe(order: Order): Promise<boolean> {
  if (order.status !== "pending") return false;
  const session = await getStripe().checkout.sessions.retrieve(
    order.checkout_session_id,
    {},
    { stripeAccount: order.stripe_account_id }
  );
  if (session.payment_status !== "paid") return false;
  await completeOrder(session, order.stripe_account_id);
  return true;
}

/** Checkout session expired without payment. */
export async function expireOrder(sessionId: string) {
  const { error } = await getSupabaseAdmin()
    .from("orders")
    .update({ status: "expired" })
    .eq("checkout_session_id", sessionId)
    .eq("status", "pending");
  if (error) throw new Error(`Failed to expire order: ${error.message}`);
}
