// Registers this app's Stripe webhook endpoint in the sandbox (run once).
//
//   node --env-file=.env.local scripts/create-webhook.mjs https://YOUR-APP.vercel.app
//
// Prints the signing secret (whsec_...) once. Put it in STRIPE_WEBHOOK_SECRET
// (.env.local and Vercel), then redeploy.
import Stripe from "stripe";

const base = (process.argv[2] ?? process.env.APP_URL ?? "").replace(/\/$/, "");
if (!/^https:\/\//.test(base)) {
  console.error("Usage: node --env-file=.env.local scripts/create-webhook.mjs https://YOUR-APP.vercel.app");
  process.exit(1);
}
const url = `${base}/api/stripe/webhook`;
const stripe = new Stripe(process.env.STRIPE_SECRET_KEY);

// The sandbox is shared: never touch endpoints that aren't ours, and don't create duplicates.
const existing = await stripe.webhookEndpoints.list({ limit: 100 });
const mine = existing.data.find((e) => e.url === url);
if (mine) {
  console.log(`An endpoint for ${url} already exists (${mine.id}, status: ${mine.status}).`);
  console.log("Its signing secret can't be shown again. Delete it in a separate step if you need a new one.");
  process.exit(0);
}

// Payments are direct charges on the sellers' connected accounts, so this is a
// Connect endpoint (events come from the connected accounts).
const endpoint = await stripe.webhookEndpoints.create({
  url,
  connect: true,
  enabled_events: ["checkout.session.completed", "checkout.session.expired", "account.updated"],
  description: "supost-marketplace (Test 4)",
});

console.log("Webhook endpoint:", endpoint.id, endpoint.url);
console.log("Signing secret:", endpoint.secret);
