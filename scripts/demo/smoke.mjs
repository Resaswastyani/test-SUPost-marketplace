// End-to-end smoke test of the four pass criteria against a deployed site.
//   BASE_URL=https://your-app.vercel.app node smoke.mjs
// Creates one real listing and sends one message (SKIP_WRITE=1 to only read). Screenshots go to .cache/smoke/.

import { chromium } from "playwright-core";
import fs from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

const here = path.dirname(fileURLToPath(import.meta.url));
const BASE = (process.env.BASE_URL ?? "http://localhost:3000").replace(/\/$/, "");
const OUT = path.join(here, ".cache", "smoke");
const PHOTO_URL =
  "https://images.unsplash.com/photo-1495474472287-4d71bcdd2085?w=1400&q=85&fm=jpg&fit=crop";

const results = [];
const check = (name, ok, detail = "") => {
  results.push({ name, ok, detail });
  console.log(`${ok ? "PASS" : "FAIL"}  ${name}${detail ? "  — " + detail : ""}`);
};

await fs.mkdir(OUT, { recursive: true });
const photo = path.join(here, ".cache", "coffee-mugs.jpg");
try {
  await fs.access(photo);
} catch {
  const res = await fetch(PHOTO_URL);
  await fs.writeFile(photo, Buffer.from(await res.arrayBuffer()));
}

const browser = await chromium.launch({ channel: process.env.BROWSER ?? "chrome", headless: true });
const page = await (await browser.newContext({ viewport: { width: 1280, height: 800 } })).newPage();
page.setDefaultTimeout(30_000);
const snap = (name) => page.screenshot({ path: path.join(OUT, `${name}.png`) });

try {
  // 1) Home shows all listings + category tabs
  await page.goto(BASE + "/");
  await page.getByRole("heading", { name: "Today's picks" }).waitFor();
  const countText = await page.getByText(/^\d+ listings?$/).first().textContent();
  check("Home lists all listings", /\d+/.test(countText ?? ""), countText ?? "");
  await snap("1-home");

  const sidebar = page.getByRole("navigation", { name: "Categories" });
  await sidebar.getByRole("link", { name: "Electronics" }).click();
  await page.getByRole("heading", { name: "Electronics", exact: true }).waitFor();
  await page.locator("main a[href^='/item/']:visible").first().waitFor();
  const cats = await page.locator("main a[href^='/item/']:visible").count();
  check("Category tab filters (Electronics)", cats > 0, `${cats} cards`);
  await snap("2-category");

  const search = page.getByRole("searchbox", { name: "Search Marketplace" });
  await search.fill("camera");
  await search.press("Enter");
  await page.getByRole("heading", { name: /Results for “camera”/ }).waitFor();
  await page.locator("main a[href^='/item/']:visible").first().waitFor();
  const found = await page.locator("main a[href^='/item/']:visible").count();
  check("Keyword search (bonus)", found > 0, `${found} results for "camera"`);

  // 2) Listing detail page
  await page.locator("main a[href^='/item/']:visible").first().click();
  await page.getByRole("heading", { level: 1 }).waitFor();
  await page.waitForFunction(() => {
    const img = document.querySelector("img.object-contain");
    return img && img.complete && img.naturalWidth > 0;
  });
  const title = await page.getByRole("heading", { level: 1 }).textContent();
  check("Listing detail shows photo + details", true, title ?? "");
  await snap("3-detail");

  if (process.env.SKIP_WRITE === "1") throw Object.assign(new Error("skip"), { skip: true });

  // 3) Message Seller saves the message
  await page.getByRole("button", { name: "Message Seller" }).click();
  check(
    "Message Seller rejects empty email",
    await page.getByText("Enter your email so the seller can reply.").isVisible()
  );
  await page.getByLabel("Your email").fill("live.smoke.buyer@example.com");
  const [msgRes] = await Promise.all([
    page.waitForResponse((r) => r.url().endsWith("/api/messages") && r.request().method() === "POST"),
    page.getByRole("button", { name: "Message Seller" }).click(),
  ]);
  const msgBody = await msgRes.json().catch(() => ({}));
  await page.getByText("Message sent!", { exact: true }).waitFor();
  check("Message Seller saves message", msgRes.status() === 201, `HTTP ${msgRes.status()}, emailSent=${msgBody.emailSent}`);
  await snap("4-message-sent");

  // 4) Create listing with photo
  await page.goto(BASE + "/create");
  await page.getByRole("link", { name: /Item for sale/ }).click();
  await page.getByRole("heading", { level: 1, name: "Item for sale" }).waitFor();
  await page.locator('input[type="file"]').setInputFiles(photo);
  await page.getByRole("img", { name: "Selected photo" }).waitFor();
  await page.getByLabel("Title *").fill("Ceramic coffee mugs (set of 2)");
  await page.locator("#category").click();
  await page.getByRole("option", { name: "Home Goods" }).click();
  await page.getByLabel("Price (USD) *").fill("12");
  await page.getByLabel("Contact email *").fill("nina.seller@example.com");
  await page.getByLabel("Description").fill("Two handmade ceramic mugs, 12 oz, dishwasher safe. Like new.");
  await snap("5-create-filled");
  const [createRes] = await Promise.all([
    page.waitForResponse((r) => r.url().endsWith("/api/listings") && r.request().method() === "POST", { timeout: 60_000 }),
    page.getByRole("button", { name: "Publish listing" }).click(),
  ]);
  await page.waitForURL(/\/item\/[0-9a-f-]{36}$/, { timeout: 60_000 });
  await page.getByRole("heading", { level: 1, name: "Ceramic coffee mugs (set of 2)" }).waitFor();
  const created = await createRes.json().catch(() => ({}));
  check(
    "Create listing with photo saves to Supabase",
    createRes.status() === 201 && /supabase\.co\/storage/.test(created.listing?.image_url ?? ""),
    `HTTP ${createRes.status()}, id=${created.listing?.id}`
  );
  await page.waitForFunction(() => {
    const img = document.querySelector("img.object-contain");
    return img && img.complete && img.naturalWidth > 0;
  }, null, { timeout: 30_000 });
  await snap("6-created");
} catch (err) {
  if (err.skip) {
    console.log("(SKIP_WRITE=1: skipped message + create)");
  } else {
  check("Unexpected error", false, err.message.split("\n")[0]);
  await snap("error").catch(() => {});
  }
} finally {
  await browser.close();
}

const failed = results.filter((r) => !r.ok).length;
console.log(`\n${results.length - failed}/${results.length} checks passed. Screenshots: ${OUT}`);
process.exit(failed ? 1 : 0);
