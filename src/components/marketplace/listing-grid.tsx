import Link from "next/link";
import { PackageSearch, Plus } from "lucide-react";
import { buttonVariants } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { fetchListings } from "@/lib/listings";
import { getPayableSellerEmails, listPayableSellerEmails, normalizeEmail } from "@/lib/sellers";
import { cn } from "@/lib/utils";
import { ListingCard } from "./listing-card";

const GRID =
  "grid grid-cols-2 gap-x-2 gap-y-3 sm:grid-cols-3 md:grid-cols-4 xl:grid-cols-5 2xl:grid-cols-6";

type Props = {
  category?: string; // display name
  q?: string;
  /** Only items that can be bought online right now. */
  buyNowOnly?: boolean;
};

/** Errors propagate to the surrounding <DataErrorBoundary> (see app/page.tsx). */
export async function ListingGrid({ category, q, buyNowOnly = false }: Props) {
  let listings;
  let payable: Set<string>;
  if (buyNowOnly) {
    const emails = await listPayableSellerEmails();
    payable = new Set(emails);
    listings = emails.length
      ? await fetchListings({ category, q, sellerEmails: emails, availableOnly: true })
      : [];
  } else {
    listings = await fetchListings({ category, q });
    payable = await getPayableSellerEmails(listings.map((l) => l.seller_email));
  }

  if (listings.length === 0) {
    return (
      <EmptyState
        title={
          buyNowOnly ? "Nothing to buy online yet" : q ? `No results for “${q}”` : "No listings yet"
        }
        body={
          buyNowOnly
            ? "Listings get a Buy Now button once their seller connects a Stripe account."
            : q
              ? "Try a different keyword or browse another category."
              : "Be the first to post something in this category."
        }
      />
    );
  }

  return (
    <>
      <p className="mb-3 text-sm text-muted-foreground">
        {listings.length} {listings.length === 1 ? "listing" : "listings"}
      </p>
      <div className={GRID}>
        {listings.map((listing, i) => (
          <ListingCard
            key={listing.id}
            listing={listing}
            priority={i < 4}
            eager={i < 12}
            buyable={payable.has(normalizeEmail(listing.seller_email))}
          />
        ))}
      </div>
    </>
  );
}

function EmptyState({ title, body }: { title: string; body: string }) {
  return (
    <div className="flex flex-col items-center rounded-xl bg-white px-6 py-16 text-center shadow-xs">
      <span className="flex size-14 items-center justify-center rounded-full bg-secondary">
        <PackageSearch className="size-7 text-muted-foreground" />
      </span>
      <h3 className="mt-4 text-lg font-semibold">{title}</h3>
      <p className="mt-1 max-w-sm text-sm text-muted-foreground">{body}</p>
      <Link href="/create" className={cn(buttonVariants({ size: "lg" }), "mt-5 font-semibold")}>
        <Plus className="size-4" /> Create new listing
      </Link>
    </div>
  );
}

export function ListingGridSkeleton() {
  return (
    <>
      <Skeleton className="mb-3 h-4 w-20" />
      <div className={GRID} aria-busy="true" aria-label="Loading listings">
        {Array.from({ length: 10 }, (_, i) => (
          <div key={i} className="p-1">
            <Skeleton className="aspect-square w-full rounded-lg bg-black/10" />
            <Skeleton className="mt-2 h-4 w-16 bg-black/10" />
            <Skeleton className="mt-1.5 h-4 w-3/4 bg-black/10" />
            <Skeleton className="mt-1.5 h-3 w-1/2 bg-black/10" />
          </div>
        ))}
      </div>
    </>
  );
}
