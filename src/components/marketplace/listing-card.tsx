import Image from "next/image";
import Link from "next/link";
import { ImageOff, Zap } from "lucide-react";
import { formatPrice } from "@/lib/format";
import type { ListingSummary } from "@/lib/types";
import { cn } from "@/lib/utils";

export function ListingCard({
  listing,
  priority = false,
  eager = false,
  buyable = false,
}: {
  listing: ListingSummary;
  priority?: boolean;
  eager?: boolean;
  /** Seller is onboarded with Stripe, so the item can be bought online. */
  buyable?: boolean;
}) {
  const sold = listing.status === "sold";
  return (
    <Link
      href={`/item/${listing.id}`}
      className="group block rounded-lg p-1 outline-none focus-visible:ring-2 focus-visible:ring-ring"
    >
      <div className="relative aspect-square overflow-hidden rounded-lg bg-secondary">
        {listing.image_url ? (
          <Image
            src={listing.image_url}
            alt={listing.title}
            fill
            sizes="(min-width: 1536px) 18vw, (min-width: 1280px) 20vw, (min-width: 1024px) 25vw, (min-width: 640px) 33vw, 50vw"
            className={cn(
              "object-cover transition-transform duration-300 group-hover:scale-[1.03]",
              sold && "opacity-60 grayscale-[35%]"
            )}
            fetchPriority={priority ? "high" : "auto"}
            loading={priority || eager ? "eager" : "lazy"}
          />
        ) : (
          <div className="flex h-full items-center justify-center text-muted-foreground">
            <ImageOff className="size-8" />
          </div>
        )}
        {sold ? (
          <span className="absolute top-2 left-2 rounded-md bg-neutral-900/85 px-2 py-0.5 text-xs font-bold tracking-wide text-white uppercase">
            Sold
          </span>
        ) : buyable ? (
          <span className="absolute top-2 left-2 inline-flex items-center gap-1 rounded-md bg-white/95 px-2 py-0.5 text-xs font-semibold text-[#635bff] shadow-sm">
            <Zap className="size-3 fill-current" /> Buy Now
          </span>
        ) : null}
      </div>
      <div className="px-0.5 pt-2 pb-1">
        <p className={cn("text-[17px] leading-snug font-bold", sold && "text-muted-foreground line-through")}>
          {formatPrice(listing.price)}
        </p>
        <p className="line-clamp-2 text-[15px] leading-snug">{listing.title}</p>
        <p className="mt-0.5 truncate text-[13px] text-muted-foreground">
          {listing.location || "Palo Alto, CA"}
        </p>
      </div>
    </Link>
  );
}
