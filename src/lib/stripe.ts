import "server-only";
import Stripe from "stripe";

let client: Stripe | null = null;

export function hasStripe() {
  return Boolean(process.env.STRIPE_SECRET_KEY);
}

/** Lazily created so a missing key fails at request time, not during `next build`. */
export function getStripe(): Stripe {
  if (client) return client;
  const key = process.env.STRIPE_SECRET_KEY;
  if (!key) throw new Error("Missing STRIPE_SECRET_KEY.");
  client = new Stripe(key, {
    appInfo: { name: "supost-marketplace", url: "https://github.com/Resaswastyani/test-SUPost-marketplace" },
  });
  return client;
}

export const CURRENCY = "usd";

/** Platform fee in percent (default 10%). */
export function platformFeePercent() {
  const raw = Number(process.env.PLATFORM_FEE_PERCENT);
  return Number.isFinite(raw) && raw >= 0 && raw < 100 ? raw : 10;
}

export function toCents(price: number) {
  return Math.round(price * 100);
}

export function applicationFee(amountCents: number) {
  return Math.round((amountCents * platformFeePercent()) / 100);
}

/** Stripe Checkout accepts USD amounts from $0.50 up to $999,999.99. */
export const MIN_CHARGE_CENTS = 50;
export const MAX_CHARGE_CENTS = 99_999_999;

export function isChargeableAmount(price: number) {
  const cents = toCents(price);
  return cents >= MIN_CHARGE_CENTS && cents <= MAX_CHARGE_CENTS;
}
