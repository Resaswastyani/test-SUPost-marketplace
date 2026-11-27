# Marketplace — Test 3

A mini marketplace in the style of local "buy & sell" sites. Visitors can post an item with a photo, browse listings by category, search by keyword, open a listing's page, and message the seller. No login needed.

**Stack:** Next.js 16 (App Router, React 19, TypeScript) · Tailwind CSS v4 · shadcn/ui · Supabase (Postgres + Storage) · Vercel

## Features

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
