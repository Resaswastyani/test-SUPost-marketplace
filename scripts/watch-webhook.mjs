// Waits for a free webhook slot in the shared Stripe sandbox, then finishes the
// webhook setup end to end. Meant to run every hour from Windows Task Scheduler
// (see scripts/watch-webhook.vbs) until it succeeds, then it removes its task.
//
//   node --env-file=.env.local scripts/watch-webhook.mjs [--dry-run]
//
// Steps once a slot is free:
//   1. register the Connect endpoint (same as scripts/create-webhook.mjs)
//   2. save the signing secret to .env.local
//   3. add STRIPE_WEBHOOK_SECRET to Vercel (production + preview) via the CLI
//   4. redeploy production and check the endpoint answers
// Progress is kept in scripts/.webhook-state.json so a failed step is retried
// on the next run without creating a second endpoint.
import Stripe from "stripe";
import { execFileSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const here = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(here, "..");
const APP_URL = (process.env.WEBHOOK_APP_URL ?? "https://resa-supost-marketplace.vercel.app").replace(/\/$/, "");
const ENDPOINT_URL = `${APP_URL}/api/stripe/webhook`;
const TASK_NAME = "supost-webhook-watch";
const STATE_FILE = path.join(here, ".webhook-state.json");
const ENV_FILE = path.join(root, ".env.local");
const DRY_RUN = process.argv.includes("--dry-run");
const MAX_ENDPOINTS = 16;

const log = (...args) => console.log(new Date().toISOString(), ...args);
const readState = () => {
  try {
    return JSON.parse(fs.readFileSync(STATE_FILE, "utf8"));
  } catch {
    return {};
  }
};
const writeState = (state) => fs.writeFileSync(STATE_FILE, JSON.stringify(state, null, 2));

function vercel(args, timeout = 600_000) {
  // npx.cmd can't be spawned directly on recent Node versions, so go through cmd.
  return execFileSync("cmd.exe", ["/d", "/c", "npx", "vercel", ...args], {
    cwd: root,
    encoding: "utf8",
    stdio: ["ignore", "pipe", "pipe"],
    timeout,
  });
}

function removeTask() {
  if (DRY_RUN) return;
  try {
    execFileSync("schtasks.exe", ["/Delete", "/TN", TASK_NAME, "/F"], { stdio: "ignore" });
    log(`Scheduled task "${TASK_NAME}" removed.`);
  } catch {
    // not scheduled (manual run) — nothing to do
  }
}

function saveSecretLocally(secret) {
  let env = fs.readFileSync(ENV_FILE, "utf8");
  env = /^STRIPE_WEBHOOK_SECRET=.*$/m.test(env)
    ? env.replace(/^STRIPE_WEBHOOK_SECRET=.*$/m, `STRIPE_WEBHOOK_SECRET=${secret}`)
    : `${env.trimEnd()}\nSTRIPE_WEBHOOK_SECRET=${secret}\n`;
  fs.writeFileSync(ENV_FILE, env);
}

async function main() {
  const stripe = new Stripe(process.env.STRIPE_SECRET_KEY);
  const state = readState();

  // 1) Register the endpoint once a slot is free.
  if (!state.endpointId) {
    const { data } = await stripe.webhookEndpoints.list({ limit: 100 });
    const existing = data.find((e) => e.url === ENDPOINT_URL);
    if (existing) {
      log(`An endpoint for ${ENDPOINT_URL} already exists (${existing.id}) but its secret isn't stored here.`);
      log("Its secret can't be read back. Delete it in Stripe and run this again, or set STRIPE_WEBHOOK_SECRET by hand.");
      removeTask();
      return;
    }
    if (data.length >= MAX_ENDPOINTS) {
      log(`Sandbox still full (${data.length}/${MAX_ENDPOINTS}). Will try again next run.`);
      return;
    }
    if (DRY_RUN) {
      log(`A slot is free (${data.length}/${MAX_ENDPOINTS}). Dry run: not registering.`);
      return;
    }
    let endpoint;
    try {
      endpoint = await stripe.webhookEndpoints.create({
        url: ENDPOINT_URL,
        connect: true,
        enabled_events: ["checkout.session.completed", "checkout.session.expired", "account.updated"],
        description: "supost-marketplace (Test 4)",
      });
    } catch (err) {
      log("Registering failed (someone may have taken the slot):", err.message);
      return;
    }
    saveSecretLocally(endpoint.secret);
    writeState({ endpointId: endpoint.id, registeredAt: new Date().toISOString() });
    log(`Registered ${endpoint.id}; signing secret saved to .env.local.`);
  }

  // 2) Push the secret to Vercel and redeploy (retried on later runs if it fails).
  const current = readState();
  if (!current.vercelDone) {
    const secret = fs.readFileSync(ENV_FILE, "utf8").match(/^STRIPE_WEBHOOK_SECRET=(whsec_\S+)$/m)?.[1];
    if (!secret) throw new Error("STRIPE_WEBHOOK_SECRET missing from .env.local");
    for (const target of ["production", "preview"]) {
      vercel(["env", "add", "STRIPE_WEBHOOK_SECRET", "--environment", target, "--value", secret, "--sensitive", "--yes", "--force"]);
      log(`STRIPE_WEBHOOK_SECRET added to Vercel (${target}).`);
    }
    vercel(["redeploy", APP_URL.replace(/^https?:\/\//, ""), "--environment", "production"]);
    log("Production redeployed.");
    writeState({ ...current, vercelDone: true, deployedAt: new Date().toISOString() });
  }

  // 3) The endpoint should now reject unsigned requests (400) instead of saying it isn't configured.
  const res = await fetch(ENDPOINT_URL, { method: "POST", body: "{}" });
  const body = await res.text();
  log(`Webhook check: HTTP ${res.status} ${body}`);
  if (res.status === 400) {
    log("✅ Stripe webhook is live.");
    removeTask();
  } else {
    log("Endpoint not ready yet; will check again next run.");
  }
}

main().catch((err) => {
  log("Error:", err.message);
  process.exitCode = 1;
});
