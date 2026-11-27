import { NextResponse, type NextRequest } from "next/server";
import { createOnboardingLink, ensureSellerAccount, isPayable, refreshSeller } from "@/lib/sellers";
import { hasStripe } from "@/lib/stripe";
import { hasSupabaseAdmin } from "@/lib/supabase-admin";
import { isEmail } from "@/lib/validation";

/**
 * POST /api/stripe/connect   { email }
 * Creates (or reuses) the seller's Stripe connected account and returns the URL
 * to continue: Stripe-hosted onboarding, or our status page when already done.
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
  const email = typeof body.email === "string" ? body.email.trim() : "";
  if (!isEmail(email)) {
    return NextResponse.json({ error: "Enter the email you used on your listings." }, { status: 400 });
  }

  try {
    let seller = await ensureSellerAccount(email);
    seller = await refreshSeller(seller);
    const origin = request.nextUrl.origin;

    if (isPayable(seller) && seller.details_submitted) {
      return NextResponse.json({
        status: "connected",
        url: `/sell/return?account=${encodeURIComponent(seller.stripe_account_id)}`,
      });
    }

    const url = await createOnboardingLink(seller.stripe_account_id, origin);
    return NextResponse.json({ status: "onboarding", url });
  } catch (err) {
    console.error("Stripe connect failed", err);
    const message = err instanceof Error ? err.message : "Could not start Stripe onboarding.";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
