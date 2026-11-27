// Records the Test 4 (Stripe Connect) demo: docs/stripe-demo.mp4 + docs/screenshots/stripe/*.png
// Covers the happy path and the error cases (seller not onboarded, invalid email,
// incomplete onboarding, canceled checkout, declined card, sold item).
//
//   (start the app on localhost first: npm run build && npm start)
//   node --env-file=../../.env.local record-stripe.mjs
//
// Test cards only work against a local or test deployment. Creates one real
// listing for the onboarded seller and pays for it with 4242 4242 4242 4242.

import { chromium } from "playwright-core";
import ffmpegPath from "ffmpeg-static";
import { createClient } from "@supabase/supabase-js";
import { execFileSync } from "node:child_process";
import fs from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

const here = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(here, "../..");
const BASE = (process.env.BASE_URL ?? "http://localhost:3000").replace(/\/$/, "");
const OUT = path.join(root, "docs");
const SHOTS = path.join(OUT, "screenshots", "stripe");
const CACHE = path.join(here, ".cache");
const VIEWPORT = { width: 1280, height: 800 };

const ONBOARDED_SELLER = process.env.ONBOARDED_SELLER ?? "maya.seller@example.com";
const NEW_SELLER = process.env.NEW_SELLER ?? "alex.rivera@example.com"; // has the road bike listing
const PHOTO_URL =
  "https://images.unsplash.com/photo-1495446815901-a7297e633e8d?w=1600&q=85&fm=jpg&fit=crop";

const db = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL, process.env.SUPABASE_SERVICE_ROLE_KEY);
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

// ---------- overlay (top frame only): caption pill + visible cursor ----------
const overlayScript = () => {
  if (window.top !== window) return;
  const install = () => {
    if (!document.body || document.getElementById("__demo")) return;
    const wrap = document.createElement("div");
    wrap.id = "__demo";
    wrap.innerHTML =
      '<div id="__demo_cap" style="position:fixed;left:50%;bottom:28px;transform:translateX(-50%);z-index:2147483647;' +
      "background:rgba(17,24,39,.9);color:#fff;font:600 19px/1.3 system-ui,-apple-system,Segoe UI,sans-serif;" +
      'padding:11px 22px;border-radius:999px;box-shadow:0 10px 30px rgba(0,0,0,.3);pointer-events:none;opacity:0;transition:opacity .25s;white-space:nowrap"></div>' +
      '<div id="__demo_cur" style="position:fixed;width:26px;height:26px;margin:-13px 0 0 -13px;border-radius:50%;' +
      "background:rgba(99,91,255,.25);border:2.5px solid #635bff;z-index:2147483647;pointer-events:none;" +
      'transition:left .35s ease,top .35s ease,transform .1s;left:-100px;top:-100px"></div>';
    document.body.appendChild(wrap);
    const cap = sessionStorage.getItem("__demo_cap");
    if (cap) window.__demoCaption(cap);
  };
  window.__demoCaption = (text) => {
    sessionStorage.setItem("__demo_cap", text || "");
    install();
    const el = document.getElementById("__demo_cap");
    if (!el) return;
    el.textContent = text;
    el.style.opacity = text ? "1" : "0";
  };
  window.__demoCursor = (x, y, pressed) => {
    install();
    const c = document.getElementById("__demo_cur");
    if (!c) return;
    c.style.left = x + "px";
    c.style.top = y + "px";
    c.style.transform = pressed ? "scale(.65)" : "scale(1)";
  };
  window.__demoVisible = (on) => {
    install();
    const w = document.getElementById("__demo");
    if (w) w.style.display = on ? "" : "none";
  };
  window.addEventListener("load", () => setTimeout(install, 300));
};

// ---------- helpers ----------
async function topEval(page, fn, arg) {
  await page.waitForFunction(() => typeof window.__demoCaption === "function", null, { timeout: 15000 }).catch(() => {});
  return page.evaluate(fn, arg).catch(() => {});
}
const caption = (page, text) => topEval(page, (t) => window.__demoCaption(t), text);

let shotIndex = 0;
async function shot(page, name) {
  shotIndex += 1;
  const file = `${String(shotIndex).padStart(2, "0")}-${name}.png`;
  await topEval(page, () => window.__demoVisible(false));
  await page.screenshot({ path: path.join(SHOTS, file) });
  await topEval(page, () => window.__demoVisible(true));
  console.log("  📸", file);
}

async function moveTo(page, locator) {
  await locator.scrollIntoViewIfNeeded();
  const box = await locator.boundingBox();
  if (!box) throw new Error("Element not visible for mouse move");
  const x = box.x + box.width / 2;
  const y = box.y + box.height / 2;
  await topEval(page, ([a, b]) => window.__demoCursor(a, b, false), [x, y]);
  await page.mouse.move(x, y, { steps: 12 });
  await sleep(380);
  return { x, y };
}

async function click(page, locator) {
  const { x, y } = await moveTo(page, locator);
  await topEval(page, ([a, b]) => window.__demoCursor(a, b, true), [x, y]);
  await locator.click();
  await topEval(page, ([a, b]) => window.__demoCursor(a, b, false), [x, y]).catch(() => {});
}

async function type(page, locator, text, delay = 45) {
  await click(page, locator);
  await locator.fill("");
  await locator.pressSequentially(text, { delay });
}

async function waitIdle(page) {
  await page.waitForLoadState("networkidle", { timeout: 15000 }).catch(() => {});
  await page
    .waitForFunction(
      () =>
        Array.from(document.images)
          .filter((img) => {
            if (img.offsetParent === null) return false;
            const r = img.getBoundingClientRect();
            return r.bottom > 0 && r.top < window.innerHeight && r.width > 0;
          })
          .every((img) => img.complete && img.naturalWidth > 0),
      null,
      { timeout: 20000 }
    )
    .catch(() => {});
  await sleep(400);
}

/** Stripe Checkout renders its card form inside an Elements iframe. */
async function paymentFrame(page) {
  for (let i = 0; i < 120; i++) {
    for (const f of page.frames()) {
      if (/elements-inner-(habanero|payment)/.test(f.url())) {
        if (await f.locator("#payment-numberInput").count()) return f;
      }
    }
    await sleep(500);
  }
  throw new Error("Stripe payment form did not appear");
}

async function captchaVisible(page) {
  for (const f of page.frames()) {
    if (f.url().includes("hcaptcha.com/captcha") && (await f.locator(".challenge-container, .task-image").count())) return true;
  }
  return false;
}

async function payWithCard(page, card) {
  const pay = await paymentFrame(page);
  await type(page, pay.locator("#payment-numberInput"), card, 55);
  if (!(await pay.locator("#payment-expiryInput").inputValue())) {
    await type(page, pay.locator("#payment-expiryInput"), "1234", 90);
    await type(page, pay.locator("#payment-cvcInput"), "123", 90);
    await type(page, pay.locator("#payment-nameInput"), "Jordan Buyer", 40);
  }
  await click(page, pay.locator('[data-testid="payment-form-submit-button"]'));
}

// ---------- main ----------
async function main() {
  await fs.mkdir(SHOTS, { recursive: true });
  await fs.mkdir(CACHE, { recursive: true });
  for (const f of await fs.readdir(SHOTS)) if (f.endsWith(".png")) await fs.unlink(path.join(SHOTS, f));

  const photo = path.join(CACHE, "novels.jpg");
  try {
    await fs.access(photo);
  } catch {
    const res = await fetch(PHOTO_URL);
    if (!res.ok) throw new Error(`Photo download failed: ${res.status}`);
    await fs.writeFile(photo, Buffer.from(await res.arrayBuffer()));
  }

  const { data: bike } = await db
    .from("listings")
    .select("id")
    .eq("seller_email", NEW_SELLER)
    .limit(1)
    .single();
  if (!bike) throw new Error(`No listing for ${NEW_SELLER}`);

  const videoDir = path.join(CACHE, "video-stripe");
  await fs.rm(videoDir, { recursive: true, force: true });

  const browser = await chromium.launch({
    channel: process.env.BROWSER ?? "chrome",
    headless: process.env.HEADLESS === "1",
    args: [`--window-size=${VIEWPORT.width + 16},${VIEWPORT.height + 140}`],
  });
  const context = await browser.newContext({
    viewport: VIEWPORT,
    locale: "en-US",
    recordVideo: { dir: videoDir, size: VIEWPORT },
  });
  const t0 = Date.now();
  await context.addInitScript(overlayScript);
  const page = await context.newPage();
  page.setDefaultTimeout(45_000);

  try {
    // 1) Buy Now filter
    console.log("Scene 1: Buy Now listings");
    await page.goto(BASE + "/?buy=1");
    await page.getByRole("heading", { name: "Buy Now", exact: true }).waitFor();
    await waitIdle(page);
    const tStart = Date.now();
    await caption(page, "Test 4 · Stripe Connect — items from onboarded sellers show ⚡ Buy Now");
    await sleep(2600);
    await shot(page, "buy-now-listings");

    // 2) Seller not onboarded → not purchasable
    console.log("Scene 2: seller not onboarded");
    await page.goto(`${BASE}/item/${bike.id}`);
    await page.getByRole("heading", { level: 1 }).waitFor();
    await waitIdle(page);
    await caption(page, "✗ Seller hasn't connected Stripe → no Buy Now, item can't be bought");
    await moveTo(page, page.getByText("Online payment isn't available yet"));
    await sleep(2200);
    await shot(page, "error-seller-not-onboarded");

    // 3) Connect with Stripe page + invalid email
    console.log("Scene 3: connect page");
    await click(page, page.getByRole("link", { name: /Connect with Stripe/ }));
    await page.getByRole("heading", { name: "Get paid for your listings" }).waitFor();
    await caption(page, "Seller onboarding: enter the email used on your listings");
    await sleep(1600);
    await shot(page, "connect-with-stripe-page");
    const sellerEmail = page.getByLabel("Your seller email");
    const connect = page.getByRole("button", { name: "Connect with Stripe" });
    await type(page, sellerEmail, "alex@", 90);
    await click(page, connect);
    await page.getByText("Enter the email address you used on your listings.").waitFor();
    await caption(page, "✗ Invalid email is rejected");
    await sleep(1600);
    await shot(page, "error-connect-invalid-email");

    // 4) New seller → Stripe-hosted onboarding (not completed here)
    console.log("Scene 4: Stripe-hosted onboarding");
    await type(page, sellerEmail, NEW_SELLER, 40);
    await caption(page, "Connect with Stripe → Stripe-hosted onboarding (Express account)");
    await click(page, connect);
    await page.waitForURL(/connect\.stripe\.com/, { timeout: 60_000, waitUntil: "domcontentloaded" });
    await page.waitForLoadState("domcontentloaded");
    await sleep(5000);
    await caption(page, "Stripe collects identity + bank details (test data in the sandbox)");
    await sleep(2500);
    await shot(page, "stripe-hosted-onboarding");

    // 5) Leaving early → onboarding incomplete
    console.log("Scene 5: onboarding incomplete");
    const back = page.getByRole("link", { name: /Return to/i }).first();
    if (await back.count()) await click(page, back).catch(() => {});
    const returned = await page
      .waitForURL(/\/sell\/return/, { timeout: 20_000 })
      .then(() => true)
      .catch(() => false);
    if (!returned) {
      const { data: s } = await db.from("sellers").select("stripe_account_id").eq("email", NEW_SELLER).single();
      await page.goto(`${BASE}/sell/return?account=${s.stripe_account_id}`);
    }
    await page.getByRole("heading", { name: /Onboarding isn't finished yet/ }).waitFor();
    await waitIdle(page);
    await caption(page, "✗ Onboarding not finished → seller can't accept payments yet");
    await sleep(2400);
    await shot(page, "error-onboarding-incomplete");

    // 6) Onboarded seller
    console.log("Scene 6: onboarded seller");
    await page.goto(BASE + "/sell");
    await type(page, page.getByLabel("Your seller email"), ONBOARDED_SELLER, 35);
    await click(page, page.getByRole("button", { name: "Connect with Stripe" }));
    await page.getByRole("heading", { name: "You're ready to get paid" }).waitFor({ timeout: 60_000, waitUntil: "domcontentloaded" });
    await waitIdle(page);
    await caption(page, "✓ Onboarded seller: Stripe account saved in Supabase, Buy Now enabled");
    await sleep(2600);
    await shot(page, "seller-onboarded");

    // 7) New listing from the onboarded seller gets Buy Now right away
    console.log("Scene 7: new listing");
    await page.goto(BASE + "/create/item");
    await page.getByRole("heading", { level: 1, name: "Item for sale" }).waitFor();
    await caption(page, "The seller posts an item with the same email…");
    await page.locator('input[type="file"]').setInputFiles(photo);
    await page.getByRole("img", { name: "Selected photo" }).waitFor();
    await type(page, page.getByLabel("Title *"), "Classic novels bundle (12 books)", 35);
    await click(page, page.locator("#category"));
    await click(page, page.getByRole("option", { name: "Hobbies" }));
    await type(page, page.getByLabel("Price (USD) *"), "24", 80);
    await type(page, page.getByLabel("Contact email *"), ONBOARDED_SELLER, 25);
    await type(page, page.getByLabel("Description"), "Twelve paperback classics in good condition.", 15);
    await click(page, page.getByRole("button", { name: "Publish listing" }));
    await page.waitForURL(/\/item\/[0-9a-f-]{36}$/, { timeout: 60_000, waitUntil: "domcontentloaded" });
    await page.getByRole("heading", { level: 1, name: "Classic novels bundle (12 books)" }).waitFor();
    const itemUrl = page.url();
    await waitIdle(page);
    await caption(page, "…and the listing shows Buy Now immediately");
    await moveTo(page, page.getByRole("button", { name: /Buy Now/ }));
    await sleep(2200);
    await shot(page, "listing-with-buy-now");

    // 8) Checkout → cancel
    console.log("Scene 8: checkout + cancel");
    await caption(page, "Buy Now opens Stripe Checkout on the seller's account (direct charge)");
    await click(page, page.getByRole("button", { name: /Buy Now/ }));
    await page.waitForURL(/checkout\.stripe\.com/, { timeout: 60_000, waitUntil: "domcontentloaded" });
    await paymentFrame(page);
    const usd = page.frames().find((f) => f.url().includes("currency-selector"));
    if (usd) await click(page, usd.locator("#currency-usd")).catch(() => {});
    await sleep(2500);
    await shot(page, "stripe-checkout");
    await caption(page, "✗ Buyer cancels checkout → back to the listing, not charged");
    const backLink = page.locator('a[href*="checkout=canceled"]').first();
    await click(page, (await backLink.count()) ? backLink : page.getByRole("link", { name: /back/i }).first());
    await page.waitForURL(/checkout=canceled/, { timeout: 60_000, waitUntil: "domcontentloaded" });
    await page.getByText("Checkout was canceled").waitFor();
    await sleep(2200);
    await shot(page, "error-checkout-canceled");

    // 9) Declined card
    console.log("Scene 9: declined card");
    await click(page, page.getByRole("button", { name: /Buy Now/ }));
    await page.waitForURL(/checkout\.stripe\.com/, { timeout: 60_000, waitUntil: "domcontentloaded" });
    await paymentFrame(page);
    const usd2 = page.frames().find((f) => f.url().includes("currency-selector"));
    if (usd2) await click(page, usd2.locator("#currency-usd")).catch(() => {});
    const pay = await paymentFrame(page);
    await caption(page, "✗ Declined test card 4000 0000 0000 0002");
    await type(page, pay.locator("#linkAuthentication-emailInput"), "jordan.buyer@example.com", 30);
    await payWithCard(page, "4000000000000002");
    let declined = false;
    for (let i = 0; i < 60 && !declined; i++) {
      for (const f of page.frames()) {
        if (await f.getByText(/declined/i).count().catch(() => 0)) declined = true;
      }
      if (!declined) {
        if (await captchaVisible(page)) throw new Error("hCaptcha challenge shown — stopping (needs a human).");
        await sleep(500);
      }
    }
    await sleep(1800);
    await shot(page, "error-card-declined");

    // 10) Successful payment
    console.log("Scene 10: successful payment");
    await caption(page, "✓ Test card 4242 4242 4242 4242 → payment succeeds");
    const payAgain = await paymentFrame(page);
    await type(page, payAgain.locator("#payment-numberInput"), "4242424242424242", 55);
    await click(page, payAgain.locator('[data-testid="payment-form-submit-button"]'));
    await page.waitForURL(/\/orders\/success/, { timeout: 120_000, waitUntil: "domcontentloaded" }).catch(async (err) => {
      if (await captchaVisible(page)) throw new Error("hCaptcha challenge shown — stopping (needs a human).");
      throw err;
    });
    await page.getByRole("heading", { name: /Payment successful/ }).waitFor({ timeout: 60_000, waitUntil: "domcontentloaded" });
    await waitIdle(page);
    await caption(page, "Success page: order saved, seller paid minus the 10% platform fee");
    await sleep(3200);
    await shot(page, "payment-success");

    // 11) Listing is Sold
    console.log("Scene 11: sold");
    await click(page, page.getByRole("link", { name: "View listing" }));
    await page.getByText("This item has been sold.").waitFor();
    await waitIdle(page);
    await caption(page, "The listing is now marked Sold — Buy Now is gone");
    await sleep(2400);
    await shot(page, "listing-sold");

    await page.goto(BASE + "/?category=hobbies");
    await page.getByRole("heading", { name: "Hobbies", exact: true }).waitFor();
    await waitIdle(page);
    await caption(page, "Sold items are labelled in the grid");
    await sleep(2400);
    await shot(page, "grid-sold-badge");

    await caption(page, "");
    await sleep(500);
    console.log("Recorded item:", itemUrl);

    const video = page.video();
    await context.close();
    const webm = await video.path();
    await browser.close();

    const skip = Math.max(0, (tStart - t0) / 1000 - 0.3).toFixed(2);
    const mp4 = path.join(OUT, "stripe-demo.mp4");
    console.log(`Encoding MP4 (trimming first ${skip}s)…`);
    execFileSync(
      ffmpegPath,
      ["-y", "-loglevel", "error", "-ss", skip, "-i", webm, "-c:v", "libx264", "-preset", "slow", "-crf", "20",
        "-pix_fmt", "yuv420p", "-r", "30", "-movflags", "+faststart", mp4],
      { stdio: ["ignore", "ignore", "inherit"] }
    );
    console.log("✅ Done:", mp4);
  } catch (err) {
    await page.screenshot({ path: path.join(CACHE, "stripe-error.png") }).catch(() => {});
    await context.close().catch(() => {});
    await browser.close().catch(() => {});
    throw err;
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
