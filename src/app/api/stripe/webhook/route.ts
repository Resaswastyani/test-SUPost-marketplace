import { NextResponse, type NextRequest } from "next/server";
import type Stripe from "stripe";
import { completeOrder, expireOrder } from "@/lib/orders";
import { getSellerByAccount, syncSellerFromAccount } from "@/lib/sellers";
import { getStripe } from "@/lib/stripe";

/**
 * POST /api/stripe/webhook  (registered as a Connect endpoint)
 *
 * - checkout.session.completed → order paid + listing sold
 * - checkout.session.expired   → pending order expired
 * - account.updated            → seller onboarding flags
 *
 * The sandbox is shared with other candidates, so events for sessions or
 * accounts we don't know are acknowledged with 200 and ignored.
 */
export async function POST(request: NextRequest) {
  const secret = process.env.STRIPE_WEBHOOK_SECRET;
  if (!secret) {
    console.error("STRIPE_WEBHOOK_SECRET is not set");
    return NextResponse.json({ error: "Webhook not configured." }, { status: 500 });
  }

  const signature = request.headers.get("stripe-signature");
  if (!signature) return NextResponse.json({ error: "Missing signature." }, { status: 400 });

  const payload = await request.text();
  let event: Stripe.Event;
  try {
    event = getStripe().webhooks.constructEvent(payload, signature, secret);
  } catch (err) {
    console.warn("Webhook signature check failed", err instanceof Error ? err.message : err);
    return NextResponse.json({ error: "Invalid signature." }, { status: 400 });
  }

  try {
    switch (event.type) {
      case "checkout.session.completed":
      case "checkout.session.async_payment_succeeded": {
        const session = event.data.object;
        if (session.payment_status === "paid") {
          const order = await completeOrder(session, event.account);
          if (order) console.log(`Order ${order.id} paid; listing ${order.listing_id} marked sold`);
        }
        break;
      }
      case "checkout.session.expired": {
        await expireOrder(event.data.object.id);
        break;
      }
      case "account.updated": {
        const account = event.data.object;
        if (await getSellerByAccount(account.id)) {
          await syncSellerFromAccount(account);
          console.log(`Seller ${account.id} updated (charges_enabled=${account.charges_enabled})`);
        }
        break;
      }
      default:
        break;
    }
  } catch (err) {
    // Let Stripe retry on our own failures (database down, etc.).
    console.error(`Webhook handler failed for ${event.type}`, err);
    return NextResponse.json({ error: "Handler failed." }, { status: 500 });
  }

  return NextResponse.json({ received: true });
}
