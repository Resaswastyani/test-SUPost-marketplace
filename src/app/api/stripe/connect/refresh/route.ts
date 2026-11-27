import { NextResponse, type NextRequest } from "next/server";
import { createOnboardingLink, getSellerByAccount } from "@/lib/sellers";

/**
 * GET /api/stripe/connect/refresh?account=acct_...
 * Stripe sends the seller here when an onboarding link expired or was reused.
 * We mint a fresh link for the same account and redirect back to Stripe.
 */
export async function GET(request: NextRequest) {
  const accountId = request.nextUrl.searchParams.get("account") ?? "";
  const origin = request.nextUrl.origin;

  try {
    const seller = accountId.startsWith("acct_") ? await getSellerByAccount(accountId) : null;
    if (!seller) return NextResponse.redirect(`${origin}/sell?error=unknown-account`);
    const url = await createOnboardingLink(seller.stripe_account_id, origin);
    return NextResponse.redirect(url);
  } catch (err) {
    console.error("Refreshing onboarding link failed", err);
    return NextResponse.redirect(`${origin}/sell?error=refresh-failed`);
  }
}
