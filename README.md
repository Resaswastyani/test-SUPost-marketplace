# Marketplace — Test 3 + Test 4 (Stripe Connect)

A mini marketplace in the style of local "buy & sell" sites. Visitors can post an item with a photo, browse listings by category, search by keyword, open a listing's page, and message the seller. Sellers can connect Stripe, and buyers can then pay for their items with **Buy Now**. No login needed.

**Live:** https://resa-supost-marketplace.vercel.app · **Stack:** Next.js 16 (App Router, React 19, TypeScript) · Tailwind CSS v4 · shadcn/ui · Supabase (Postgres + Storage) · Stripe Connect (sandbox) · Vercel

The Test 3 version is kept at the git tag [`test-3`](../../tree/test-3).

## Test 4: Stripe Connect

| Requirement | How it works |
| --- | --- |
| **Seller onboarding** | `/sell` → the seller enters the email on their listings → `POST /api/stripe/connect` creates a connected account (Express dashboard, `controller.fees.payer=account`, `losses.payments=stripe`) and sends them to Stripe-hosted onboarding. The account ID is saved in the `sellers` table, and on return `/sell/return` shows their status. `account.updated` webhooks keep it in sync. |
| **Buy Now** | Listings whose seller has `charges_enabled` get a **Buy Now** button (and a badge in the grid, plus a "Buy Now" filter). `POST /api/checkout` re-checks the seller with Stripe and creates a Checkout Session. Listings from sellers who haven't onboarded can't be bought: the API refuses them too. |
| **Pay the seller** | A **direct charge** on the seller's connected account (`stripeAccount` header) with `payment_intent_data.application_fee_amount` = 10% (`PLATFORM_FEE_PERCENT`). The seller gets the rest. |
| **Order confirmation** | A pending row goes into `orders` at checkout. The Connect webhook `POST /api/stripe/webhook` verifies the signature, then on `checkout.session.completed` marks the order **paid** and the listing **Sold**. `/orders/success` shows the receipt: total, platform fee, and the seller's share. |

The Stripe sandbox is shared with other candidates, so the webhook acknowledges unknown sessions and accounts with `200` and ignores them. `sellers` and `orders` have RLS on with no public policies. Only the server writes them, using the service-role key.

**Try it:** open a listing with the ⚡ Buy Now badge (`/?buy=1`), pay with `4242 4242 4242 4242`, any future date, any CVC and any ZIP, and you'll land on the success page with the item marked Sold.

### Notes for the reviewer

- **Onboarded seller:** `maya.seller@example.com` (connected account `acct_1UgRsvLMqOLTgOdP`, charges and payouts enabled). Its listings **"Vintage record player" ($85)** and **"Instant camera, like new" ($70)** are available to buy. `alex.rivera@example.com` started onboarding but didn't finish, so the road bike shows no Buy Now.
- **Seller paid minus fee:** the demo purchase ("Classic novels bundle", $24.00) is charge `ch_3UgSfBLMqOLTgOdP1Q6h8EtZ` on the seller's account. Stripe's balance transaction shows application fee **$2.40** (10%) to the platform, Stripe fee $1.00, and **$20.60 net to the seller**.
- **Webhook:** the code and `scripts/create-webhook.mjs` are ready. Registering the endpoint failed because the shared sandbox has hit Stripe's limit of **16 webhook endpoints** (all taken by other candidates), and v2 Event Destinations share that limit. Other candidates' endpoints weren't touched. Until a slot frees up, `/orders/success` confirms the payment by retrieving the Checkout Session from Stripe on the server. It then runs the same idempotent completion the webhook uses, so the order is marked **paid** and the listing **Sold**. The webhook handler itself was tested with signed events: a bad signature gets 400, unknown sessions and accounts get 200 and are ignored, and a known seller is synced. [`scripts/watch-webhook.mjs`](./scripts/watch-webhook.mjs) runs every hour and finishes the setup as soon as a slot opens: it registers the endpoint, sets `STRIPE_WEBHOOK_SECRET` in Vercel and redeploys.

### Screenshots (Test 4)

All are in [`docs/screenshots/stripe`](./docs/screenshots/stripe). The demo video (2:50) is `docs/stripe-demo.mp4`, recorded with [`scripts/demo/record-stripe.mjs`](./scripts/demo/record-stripe.mjs).

| Step | Works | Rejects bad input or state |
| --- | --- | --- |
| Seller onboarding | [Connect page](docs/screenshots/stripe/03-connect-with-stripe-page.png) · [Stripe-hosted onboarding](docs/screenshots/stripe/05-stripe-hosted-onboarding.png) · [Seller connected](docs/screenshots/stripe/07-seller-onboarded.png) · [`sellers` table](docs/screenshots/stripe/16-supabase-sellers-table.jpg) | [Invalid email](docs/screenshots/stripe/04-error-connect-invalid-email.png) · [Onboarding not finished](docs/screenshots/stripe/06-error-onboarding-incomplete.png) |
| Buy Now | [Buy Now listings](docs/screenshots/stripe/01-buy-now-listings.png) · [Listing with Buy Now](docs/screenshots/stripe/08-listing-with-buy-now.png) · [Stripe Checkout](docs/screenshots/stripe/09-stripe-checkout.png) | [Seller not onboarded → no Buy Now](docs/screenshots/stripe/02-error-seller-not-onboarded.png) · [Checkout canceled](docs/screenshots/stripe/10-error-checkout-canceled.png) · [Card declined](docs/screenshots/stripe/11-error-card-declined.png) |
| Order confirmation | [Success page](docs/screenshots/stripe/12-payment-success.png) · [`orders` table](docs/screenshots/stripe/15-supabase-orders-table.jpg) · [Listing Sold](docs/screenshots/stripe/13-listing-sold.png) · [Sold badge in grid](docs/screenshots/stripe/14-grid-sold-badge.png) | — |

**Set up:** add the env vars from [`.env.example`](./.env.example), then run the Test 4 part of [`supabase-schema.sql`](./supabase-schema.sql). Register the webhook once with `node --env-file=.env.local scripts/create-webhook.mjs https://YOUR-APP.vercel.app` and put the printed `whsec_…` in `STRIPE_WEBHOOK_SECRET`.

## Features (Test 3)

| Requirement | Where |
| --- | --- |
| **Create listing**: photo upload + title, description, price, email, category (and location), saved in Supabase | `/create` (choose listing type) → `/create/item`, `/create/vehicle` or `/create/home`. The photo goes to the `listing-images` Storage bucket and the row goes to `listings` via `POST /api/listings` |
| **Browse**: every listing in a responsive grid, with category tabs to filter | `/` and `/?category=electronics` (sidebar on desktop, scrollable tabs on mobile) |
| **Listing detail**: photo plus full details | `/item/[id]` |
| **Message Seller**: saves the buyer's message in Supabase | form on `/item/[id]` → `POST /api/messages` → `messages` table |
| Bonus: **keyword search** | search box → `/?q=bike` (matches title, description, category, location; works together with a category) |
| Bonus: **email the seller** | sent through [Resend](https://resend.com) when `RESEND_API_KEY` is set; the message is saved either way |

Other details:
- A live preview updates as you fill in the create form. Photos can be dropped onto the form, and large ones are shrunk in the browser (max 1600px, WebP) before upload.
- Inputs are checked in the browser and again on the server: email format, price, a known category, and a photo URL that must point to this project's bucket. On a message, the server looks up the seller's email from the listing, so the browser can't change who receives it.
- The page shell renders first and data streams in behind loading skeletons. Search and empty states are handled, as is a not-found page for a bad listing link.

## Screenshots

All of these are in [`docs/screenshots`](./docs/screenshots). They cover each flow, including what happens on bad input.

| Flow | Works | Rejects bad input |
| --- | --- | --- |
| Browse & categories | [Home](docs/screenshots/01-home-all-listings.png) · [Electronics](docs/screenshots/02-category-electronics.png) · [Property Rentals](docs/screenshots/03-category-property-rentals.png) | — |
| Search (bonus) | [Results for "bike"](docs/screenshots/04-search-bike.png) | [No results](docs/screenshots/05-search-no-results.png) |
| Listing detail | [Detail page](docs/screenshots/06-listing-detail.png) | [Unknown listing → not found](docs/screenshots/17-listing-not-found.png) |
| Message Seller | [Message sent](docs/screenshots/09-message-sent-success.png) | [Empty fields](docs/screenshots/07-message-empty-fields-error.png) · [Invalid email](docs/screenshots/08-message-invalid-email-error.png) |
| Create listing | [Choose type](docs/screenshots/10-choose-listing-type.png) · [Filled form + preview](docs/screenshots/14-create-form-filled-with-preview.png) · [Published](docs/screenshots/15-create-success-listing-page.png) · [Shows on home](docs/screenshots/16-home-with-new-listing.png) | [Required fields](docs/screenshots/11-create-required-fields-error.png) · [Not an image](docs/screenshots/12-create-invalid-file-type-error.png) · [Negative price + bad email](docs/screenshots/13-create-invalid-price-and-email-error.png) |
| Mobile | [Category tabs](docs/screenshots/18-mobile-category-tabs.png) · [Detail](docs/screenshots/19-mobile-listing-detail.png) · [Choose type](docs/screenshots/20-mobile-choose-listing-type.png) | — |

![Home](docs/screenshots/01-home-all-listings.png)

### Re-recording the demo

[`scripts/demo/record.mjs`](./scripts/demo/record.mjs) drives the app with Playwright in your installed Chrome. It records `docs/demo.mp4` (H.264) and saves the screenshots above. A full run publishes one real listing.

```bash
cd scripts/demo
npm install
npx playwright-core install ffmpeg
BASE_URL=http://localhost:3000 node record.mjs   # PUBLISH=0 for a dry run
```

To check the four pass criteria on a deployed site, run `BASE_URL=https://resa-supost-marketplace.vercel.app node smoke.mjs`. The full run creates one listing and sends one message; add `SKIP_WRITE=1` to only read.

## API

```
GET  /api/listings?category=<slug|name>&q=<keyword>&limit=<n>   browse / search
POST /api/listings        { title, description, price, category, seller_email, image_url, location }
GET  /api/listings/:id    one listing
POST /api/messages        { listing_id, buyer_email, message }  → { ok, emailSent }
```

## Run locally

1. Create a Supabase project and run [`supabase-schema.sql`](./supabase-schema.sql) in its SQL editor. This creates the tables, RLS policies and the public `listing-images` bucket.
2. Copy the env file and fill in your project URL and anon (or publishable) key:
   ```bash
   cp .env.example .env.local
   ```
3. Install and start:
   ```bash
   npm install
   npm run dev
   ```
   Open http://localhost:3000.

## Deploy to Vercel

1. Import this GitHub repo in Vercel. The framework is detected as Next.js.
2. Add these environment variables (Production + Preview):
   - `NEXT_PUBLIC_SUPABASE_URL`
   - `NEXT_PUBLIC_SUPABASE_ANON_KEY`
   - optional: `RESEND_API_KEY`, `RESEND_FROM`
3. Deploy.

## Project structure

```
src/
├── app/
│   ├── page.tsx                 # home: sidebar/tabs + listing grid (search & category via URL)
│   ├── create/page.tsx          # choose listing type
│   ├── create/{item,vehicle,home}/page.tsx  # create listing form (category preset per type)
│   ├── item/[id]/page.tsx       # listing detail + message seller
│   └── api/                     # listings, listings/[id], messages
├── components/
│   ├── layout/header.tsx
│   ├── marketplace/             # grid, card, category nav, search, forms
│   └── ui/                      # shadcn/ui components
└── lib/                         # supabase client, data access, validation, formatting, email
```
