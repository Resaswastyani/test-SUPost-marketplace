// Records a demo video (MP4) + screenshots of every flow, including the error cases.
//
//   cd scripts/demo && npm install && npx playwright-core install ffmpeg
//   BASE_URL=http://localhost:3000 node record.mjs          # full run (creates 1 listing)
//   PUBLISH=0 node record.mjs                                # dry run, skips publishing
//
// Output: docs/demo.mp4 and docs/screenshots/*.png (relative to the repo root).
// Uses the locally installed Google Chrome (channel "chrome"); set BROWSER=msedge for Edge.

import { chromium } from "playwright-core";
import ffmpegPath from "ffmpeg-static";
import { execFileSync } from "node:child_process";
import fs from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

const here = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(here, "../..");
const BASE = (process.env.BASE_URL ?? "http://localhost:3000").replace(/\/$/, "");
const PUBLISH = process.env.PUBLISH !== "0";
const OUT = path.join(root, "docs");
const SHOTS = path.join(OUT, "screenshots");
const CACHE = path.join(here, ".cache");
const VIEWPORT = { width: 1280, height: 800 };

const PHOTO_URL =
  "https://images.unsplash.com/photo-1526170375885-4d8ecf77b99f?w=1600&q=85&fm=jpg&fit=crop";

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

// ---------- overlay: caption pill + visible cursor (only in the recording) ----------
const overlayScript = () => {
  const install = () => {
    if (!document.body || document.getElementById("__demo")) return;
    const wrap = document.createElement("div");
    wrap.id = "__demo";
    wrap.innerHTML =
      '<div id="__demo_cap" style="position:fixed;left:50%;bottom:28px;transform:translateX(-50%);z-index:2147483647;' +
      "background:rgba(17,24,39,.9);color:#fff;font:600 19px/1.3 system-ui,-apple-system,Segoe UI,sans-serif;" +
      'padding:11px 22px;border-radius:999px;box-shadow:0 10px 30px rgba(0,0,0,.3);pointer-events:none;opacity:0;transition:opacity .25s;white-space:nowrap"></div>' +
      '<div id="__demo_cur" style="position:fixed;width:26px;height:26px;margin:-13px 0 0 -13px;border-radius:50%;' +
      "background:rgba(24,119,242,.28);border:2.5px solid #1877f2;z-index:2147483647;pointer-events:none;" +
      'transition:transform .1s;left:-100px;top:-100px"></div>';
    document.body.appendChild(wrap);
    const pos = JSON.parse(sessionStorage.getItem("__demo_pos") || "null");
    const cur = document.getElementById("__demo_cur");
    if (pos) Object.assign(cur.style, { left: pos[0] + "px", top: pos[1] + "px" });
    const cap = sessionStorage.getItem("__demo_cap");
    if (cap) setCaption(cap);
  };
  const setCaption = (text) => {
    const el = document.getElementById("__demo_cap");
    if (!el) return;
    el.textContent = text;
    el.style.opacity = text ? "1" : "0";
  };
  window.__demoCaption = (text) => {
    sessionStorage.setItem("__demo_cap", text || "");
    install();
    setCaption(text);
  };
  window.__demoVisible = (on) => {
    install();
    const w = document.getElementById("__demo");
    if (w) w.style.display = on ? "" : "none";
  };
  document.addEventListener(
    "mousemove",
    (e) => {
      sessionStorage.setItem("__demo_pos", JSON.stringify([e.clientX, e.clientY]));
      const c = document.getElementById("__demo_cur");
      if (c) Object.assign(c.style, { left: e.clientX + "px", top: e.clientY + "px" });
    },
    true
  );
  document.addEventListener("mousedown", () => {
    const c = document.getElementById("__demo_cur");
    if (c) c.style.transform = "scale(.65)";
  }, true);
  document.addEventListener("mouseup", () => {
    const c = document.getElementById("__demo_cur");
    if (c) c.style.transform = "scale(1)";
  }, true);
  // Install after hydration so React never sees the extra node.
  window.addEventListener("load", () => setTimeout(install, 300));
};

// ---------- helpers ----------
async function caption(page, text) {
  await page.waitForFunction(() => typeof window.__demoCaption === "function");
  await page.evaluate((t) => window.__demoCaption(t), text);
}

let shotIndex = 0;
async function shot(page, name, { fullPage = false } = {}) {
  shotIndex += 1;
  const file = `${String(shotIndex).padStart(2, "0")}-${name}.png`;
  await page.evaluate(() => window.__demoVisible?.(false)).catch(() => {});
  await page.screenshot({ path: path.join(SHOTS, file), fullPage });
  await page.evaluate(() => window.__demoVisible?.(true)).catch(() => {});
  console.log("  📸", file);
}

async function moveTo(page, locator) {
  await locator.scrollIntoViewIfNeeded();
  const box = await locator.boundingBox();
  if (!box) throw new Error("Element not visible for mouse move");
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2, { steps: 18 });
  await sleep(150);
}

async function click(page, locator) {
  await moveTo(page, locator);
  await locator.click();
}

async function type(page, locator, text, delay = 45) {
  await click(page, locator);
  await locator.fill("");
  await locator.pressSequentially(text, { delay });
}

async function waitIdle(page) {
  await page.waitForLoadState("networkidle").catch(() => {});
  // wait until every image inside the viewport has finished loading
  await page
    .waitForFunction(
      () =>
        Array.from(document.images)
          .filter((img) => {
            if (img.offsetParent === null) return false; // hidden (e.g. previous route)
            const r = img.getBoundingClientRect();
            return r.bottom > 0 && r.top < window.innerHeight && r.width > 0;
          })
          .every((img) => img.complete && img.naturalWidth > 0),
      null,
      { timeout: 20_000 }
    )
    .catch(() => {});
  await sleep(400);
}

// ---------- main ----------
async function main() {
  await fs.mkdir(SHOTS, { recursive: true });
  await fs.mkdir(CACHE, { recursive: true });
  for (const f of await fs.readdir(SHOTS)) if (f.endsWith(".png")) await fs.unlink(path.join(SHOTS, f));

  // Assets for the upload steps
  const photo = path.join(CACHE, "instant-camera.jpg");
  try {
    await fs.access(photo);
  } catch {
    const res = await fetch(PHOTO_URL);
    if (!res.ok) throw new Error(`Photo download failed: ${res.status}`);
    await fs.writeFile(photo, Buffer.from(await res.arrayBuffer()));
  }
  const notAnImage = path.join(CACHE, "notes.txt");
  await fs.writeFile(notAnImage, "This is not an image.");

  const videoDir = path.join(CACHE, "video");
  await fs.rm(videoDir, { recursive: true, force: true });

  const browser = await chromium.launch({ channel: process.env.BROWSER ?? "chrome", headless: true });

  // ===================== Desktop recording =====================
  const context = await browser.newContext({
    viewport: VIEWPORT,
    recordVideo: { dir: videoDir, size: VIEWPORT },
  });
  const t0 = Date.now();
  await context.addInitScript(overlayScript);
  const page = await context.newPage();
  page.setDefaultTimeout(30_000);

  console.log("Scene 1: home");
  await page.goto(BASE + "/");
  await page.getByRole("heading", { name: "Today's picks" }).waitFor();
  await waitIdle(page);
  const tStart = Date.now();
  await caption(page, "Marketplace — browse all listings (newest first)");
  await sleep(2200);
  await shot(page, "home-all-listings");
  await page.mouse.move(700, 450, { steps: 15 });
  await page.mouse.wheel(0, 700);
  await sleep(1400);
  await page.mouse.wheel(0, -700);
  await sleep(900);

  console.log("Scene 2: category tabs");
  await caption(page, "Category tabs filter the listings");
  const sidebar = page.getByRole("navigation", { name: "Categories" });
  await click(page, sidebar.getByRole("link", { name: "Electronics" }));
  await page.getByRole("heading", { name: "Electronics", exact: true }).waitFor();
  await waitIdle(page);
  await sleep(1500);
  await shot(page, "category-electronics");
  await click(page, sidebar.getByRole("link", { name: "Property Rentals" }));
  await page.getByRole("heading", { name: "Property Rentals", exact: true }).waitFor();
  await waitIdle(page);
  await sleep(1300);
  await shot(page, "category-property-rentals");
  await click(page, sidebar.getByRole("link", { name: "Vehicles" }));
  await page.getByRole("heading", { name: "Vehicles", exact: true }).waitFor();
  await waitIdle(page);
  await sleep(1100);

  console.log("Scene 3: search");
  await click(page, page.getByRole("navigation", { name: "Browse" }).getByRole("link", { name: "Browse all" }));
  await page.getByRole("heading", { name: "Today's picks" }).waitFor();
  await caption(page, "Bonus: keyword search");
  const search = page.getByRole("searchbox", { name: "Search Marketplace" });
  await type(page, search, "bike", 90);
  await search.press("Enter");
  await page.getByRole("heading", { name: /Results for “bike”/ }).waitFor();
  await waitIdle(page);
  await sleep(1600);
  await shot(page, "search-bike");
  await caption(page, "Search with no matches shows an empty state");
  await type(page, search, "unicorn", 90);
  await search.press("Enter");
  await page.getByRole("heading", { name: /No results for/ }).waitFor();
  await sleep(1800);
  await shot(page, "search-no-results");

  console.log("Scene 4: listing detail");
  await click(page, page.getByRole("banner").getByRole("link", { name: "Marketplace home" }));
  await page.getByRole("heading", { name: "Today's picks" }).waitFor();
  await waitIdle(page);
  await caption(page, "Each listing has its own page");
  await click(page, page.getByRole("link", { name: /Mirrorless camera/ }).first());
  await page.getByRole("heading", { level: 1, name: /Mirrorless camera/ }).waitFor();
  await waitIdle(page);
  await sleep(2200);
  await shot(page, "listing-detail");

  console.log("Scene 5: message seller");
  const email = page.getByLabel("Your email");
  const message = page.getByLabel("Message", { exact: true });
  const send = page.getByRole("button", { name: "Message Seller" });
  await caption(page, "Message Seller — empty fields are rejected");
  await click(page, message);
  await message.fill("");
  await click(page, send);
  await page.getByText("Enter your email so the seller can reply.").waitFor();
  await sleep(1500);
  await send.scrollIntoViewIfNeeded();
  await shot(page, "message-empty-fields-error");
  await caption(page, "…and so is an invalid email address");
  await type(page, message, "Hi! Is the camera still available? Can I pick it up this weekend?", 25);
  await type(page, email, "buyer@mail", 70);
  await click(page, send);
  await page.getByText("Enter a valid email address.").waitFor();
  await sleep(1500);
  await send.scrollIntoViewIfNeeded();
  await shot(page, "message-invalid-email-error");
  await caption(page, "Valid message → saved in Supabase");
  await type(page, email, "alex.buyer@example.com", 50);
  await click(page, send);
  await page.getByText("Message sent!", { exact: true }).waitFor();
  await sleep(700);
  await page.getByText("Message sent!", { exact: true }).scrollIntoViewIfNeeded();
  await shot(page, "message-sent-success");
  await sleep(1800);

  console.log("Scene 6: create listing");
  await caption(page, "Create a new listing");
  await click(page, page.getByRole("banner").getByRole("link", { name: /Create new listing|Sell/ }));
  await page.getByRole("heading", { name: "Choose listing type" }).waitFor();
  await sleep(1600);
  await shot(page, "choose-listing-type");
  await click(page, page.getByRole("link", { name: /Item for sale/ }));
  await page.getByRole("heading", { level: 1, name: "Item for sale" }).waitFor();
  await sleep(900);

  await caption(page, "Publishing an empty form shows what's required");
  const publish = page.getByRole("button", { name: "Publish listing" });
  await click(page, publish);
  await page.getByText("Add a photo of your item.").waitFor();
  await publish.locator("xpath=ancestor::form").evaluate((f) => f.scrollTo({ top: 0 }));
  await sleep(1600);
  await shot(page, "create-required-fields-error");

  await caption(page, "Only image files are accepted");
  await page.locator('input[type="file"]').setInputFiles(notAnImage);
  await page.getByText("Please choose a JPEG, PNG, WebP or GIF image.").waitFor();
  await sleep(1500);
  await shot(page, "create-invalid-file-type-error");

  await caption(page, "Add a photo and fill in the details — the preview updates live");
  await page.locator('input[type="file"]').setInputFiles(photo);
  await page.getByRole("img", { name: "Selected photo" }).waitFor();
  await sleep(800);
  await type(page, page.getByLabel("Title *"), "Instant camera, like new", 55);
  await click(page, page.locator("#category"));
  await click(page, page.getByRole("option", { name: "Electronics" }));
  await sleep(400);
  await type(page, page.getByLabel("Price (USD) *"), "-5", 120);
  await type(page, page.getByLabel("Contact email *"), "maya@", 90);
  await caption(page, "Negative price and invalid email are caught");
  await click(page, publish);
  await page.getByText("Enter a price (0 for free).").waitFor();
  await sleep(1600);
  await shot(page, "create-invalid-price-and-email-error");

  await caption(page, "Fix the fields — the preview updates live");
  await type(page, page.getByLabel("Price (USD) *"), "70", 120);
  await type(page, page.getByLabel("Contact email *"), "maya.seller@example.com", 45);
  await type(
    page,
    page.getByLabel("Description"),
    "Instant film camera, used twice. Comes with strap and one unopened pack of film. Pickup near campus.",
    18
  );
  await sleep(1200);
  await shot(page, "create-form-filled-with-preview");

  if (PUBLISH) {
    await caption(page, "Publish → photo goes to Supabase Storage, listing to the database");
    await click(page, publish);
    await page.waitForURL(/\/item\/[0-9a-f-]{36}$/, { timeout: 60_000 });
    await page.getByRole("heading", { level: 1, name: "Instant camera, like new" }).waitFor();
    await waitIdle(page);
    await sleep(500);
    await shot(page, "create-success-listing-page");
    await sleep(2200);

    await caption(page, "The new listing shows up first on the home page");
    await click(page, page.getByRole("banner").getByRole("link", { name: "Marketplace home" }));
    await page.getByRole("heading", { name: "Today's picks" }).waitFor();
    await waitIdle(page);
    await sleep(2200);
    await shot(page, "home-with-new-listing");
  } else {
    console.log("  (PUBLISH=0: skipped publishing)");
  }

  console.log("Scene 7: not found");
  await caption(page, "A wrong listing link shows a friendly not-found page");
  await page.goto(BASE + "/item/00000000-0000-0000-0000-000000000000");
  await page.getByRole("heading", { name: /isn't available/ }).waitFor();
  await sleep(500);
  await caption(page, "A wrong listing link shows a friendly not-found page");
  await sleep(2000);
  await shot(page, "listing-not-found");

  await caption(page, "");
  await sleep(600);
  const video = page.video();
  await context.close();
  const webm = await video.path();

  // ===================== Mobile screenshots (not recorded) =====================
  console.log("Mobile screenshots");
  const mobile = await browser.newContext({
    viewport: { width: 390, height: 844 },
    deviceScaleFactor: 2,
    isMobile: true,
    hasTouch: true,
  });
  const m = await mobile.newPage();
  await m.goto(BASE + "/?category=electronics");
  await m.getByRole("heading", { name: "Electronics", exact: true }).waitFor();
  await waitIdle(m);
  await m.screenshot({ path: path.join(SHOTS, `${String(++shotIndex).padStart(2, "0")}-mobile-category-tabs.png`) });
  await m.goto(BASE + "/");
  await m.getByRole("link", { name: /Vintage road bike/ }).first().click();
  await m.getByRole("heading", { level: 1, name: /Vintage road bike/ }).waitFor();
  await waitIdle(m);
  await m.screenshot({ path: path.join(SHOTS, `${String(++shotIndex).padStart(2, "0")}-mobile-listing-detail.png`) });
  await m.goto(BASE + "/create");
  await m.getByRole("heading", { name: "Choose listing type" }).waitFor();
  await m.screenshot({ path: path.join(SHOTS, `${String(++shotIndex).padStart(2, "0")}-mobile-choose-listing-type.png`) });
  await mobile.close();
  await browser.close();

  // ===================== Convert to MP4 =====================
  const skip = Math.max(0, (tStart - t0) / 1000 - 0.3).toFixed(2);
  const mp4 = path.join(OUT, "demo.mp4");
  console.log(`Encoding MP4 (trimming first ${skip}s)…`);
  execFileSync(
    ffmpegPath,
    [
      "-y", "-loglevel", "error", "-ss", skip, "-i", webm,
      "-c:v", "libx264", "-preset", "slow", "-crf", "20",
      "-pix_fmt", "yuv420p", "-r", "30", "-movflags", "+faststart",
      mp4,
    ],
    { stdio: ["ignore", "ignore", "inherit"] }
  );
  console.log("✅ Done:", mp4);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
