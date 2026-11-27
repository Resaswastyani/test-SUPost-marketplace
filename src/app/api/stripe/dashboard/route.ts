import { NextResponse, type NextRequest } from "next/server";
import { getSellerByAccount } from "@/lib/sellers";
import { getStripe } from "@/lib/stripe";

/**
 * POST /api/stripe/dashboard   { account }
 * Returns a one-time login link to the seller's Stripe Express dashboard,
 * where they can see payments, the platform fee and payouts.
 * Stripe still asks the seller to verify their phone before showing anything.
 */
export async function POST(request: NextRequest) {
  let body: Record<string, unknown>;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON body." }, { status: 400 });
  }
  const accountId = typeof body.account === "string" ? body.account : "";
  try {
    const seller = accountId.startsWith("acct_") ? await getSellerByAccount(accountId) : null;
    if (!seller) return NextResponse.json({ error: "Unknown seller account." }, { status: 404 });
    const link = await getStripe().accounts.createLoginLink(seller.stripe_account_id);
    return NextResponse.json({ url: link.url });
  } catch (err) {
    console.error("Login link failed", err);
    return NextResponse.json({ error: "Could not open the Stripe dashboard." }, { status: 500 });
  }
}
