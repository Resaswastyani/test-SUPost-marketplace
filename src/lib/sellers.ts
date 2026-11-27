import "server-only";
import type Stripe from "stripe";
import { getStripe } from "./stripe";
import { getSupabaseAdmin, hasSupabaseAdmin } from "./supabase-admin";
import type { Seller } from "./types";

export function normalizeEmail(email: string) {
  return email.trim().toLowerCase();
}

/** A seller can be paid once Stripe has enabled charges on their account. */
export function isPayable(seller: Pick<Seller, "charges_enabled"> | null | undefined) {
  return Boolean(seller?.charges_enabled);
}

export async function getSellerByEmail(email: string): Promise<Seller | null> {
  if (!hasSupabaseAdmin()) return null;
  const { data, error } = await getSupabaseAdmin()
    .from("sellers")
    .select("*")
    .eq("email", normalizeEmail(email))
    .maybeSingle();
  if (error) throw new Error(`Failed to load seller: ${error.message}`);
  return data;
}

export async function getSellerByAccount(accountId: string): Promise<Seller | null> {
  if (!hasSupabaseAdmin()) return null;
  const { data, error } = await getSupabaseAdmin()
    .from("sellers")
    .select("*")
    .eq("stripe_account_id", accountId)
    .maybeSingle();
  if (error) throw new Error(`Failed to load seller: ${error.message}`);
  return data;
}

/** Emails (lower-case) of sellers who can currently accept payments. */
export async function getPayableSellerEmails(emails: string[]): Promise<Set<string>> {
  const unique = [...new Set(emails.map(normalizeEmail))];
  if (unique.length === 0 || !hasSupabaseAdmin()) return new Set();
  const { data, error } = await getSupabaseAdmin()
    .from("sellers")
    .select("email")
    .in("email", unique)
    .eq("charges_enabled", true);
  if (error) {
    console.error("Failed to load payable sellers", error);
    return new Set();
  }
  return new Set((data ?? []).map((s) => s.email as string));
}

/** Every seller who can currently accept payments. */
export async function listPayableSellerEmails(): Promise<string[]> {
  if (!hasSupabaseAdmin()) return [];
  const { data, error } = await getSupabaseAdmin()
    .from("sellers")
    .select("email")
    .eq("charges_enabled", true)
    .limit(500);
  if (error) {
    console.error("Failed to load payable sellers", error);
    return [];
  }
  return (data ?? []).map((s) => s.email as string);
}

/** Copies the onboarding flags from a Stripe account onto our sellers row. */
export async function syncSellerFromAccount(account: Stripe.Account): Promise<Seller | null> {
  const { data, error } = await getSupabaseAdmin()
    .from("sellers")
    .update({
      charges_enabled: account.charges_enabled ?? false,
      payouts_enabled: account.payouts_enabled ?? false,
      details_submitted: account.details_submitted ?? false,
    })
    .eq("stripe_account_id", account.id)
    .select("*")
    .maybeSingle();
  if (error) throw new Error(`Failed to update seller: ${error.message}`);
  return data;
}

/** Re-reads the account from Stripe and stores the latest flags. */
export async function refreshSeller(seller: Seller): Promise<Seller> {
  const account = await getStripe().accounts.retrieve(seller.stripe_account_id);
  return (await syncSellerFromAccount(account)) ?? seller;
}

/**
 * Finds or creates the seller's Stripe connected account (Express dashboard,
 * direct charges: the seller pays Stripe's fees, Stripe covers losses).
 */
export async function ensureSellerAccount(email: string): Promise<Seller> {
  const normalized = normalizeEmail(email);
  const existing = await getSellerByEmail(normalized);
  if (existing) return existing;

  const account = await getStripe().accounts.create({
    email: normalized,
    country: "US",
    controller: {
      fees: { payer: "account" },
      losses: { payments: "stripe" },
      stripe_dashboard: { type: "express" },
    },
    capabilities: {
      card_payments: { requested: true },
      transfers: { requested: true },
    },
    business_profile: {
      product_description: "Second-hand items sold on the Marketplace demo app",
    },
    metadata: { seller_email: normalized, app: "supost-marketplace" },
  });

  const { data, error } = await getSupabaseAdmin()
    .from("sellers")
    .insert({
      email: normalized,
      stripe_account_id: account.id,
      charges_enabled: account.charges_enabled ?? false,
      payouts_enabled: account.payouts_enabled ?? false,
      details_submitted: account.details_submitted ?? false,
    })
    .select("*")
    .single();

  if (error) {
    // Lost a race with another request for the same email: use the stored row.
    const again = await getSellerByEmail(normalized);
    if (again) return again;
    throw new Error(`Failed to save seller: ${error.message}`);
  }
  return data;
}

export async function createOnboardingLink(accountId: string, origin: string) {
  const link = await getStripe().accountLinks.create({
    account: accountId,
    type: "account_onboarding",
    refresh_url: `${origin}/api/stripe/connect/refresh?account=${encodeURIComponent(accountId)}`,
    return_url: `${origin}/sell/return?account=${encodeURIComponent(accountId)}`,
  });
  return link.url;
}
