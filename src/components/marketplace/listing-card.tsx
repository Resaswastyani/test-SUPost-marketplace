import Image from "next/image";
import Link from "next/link";
import { ImageOff } from "lucide-react";
import { formatPrice } from "@/lib/format";
import type { ListingSummary } from "@/lib/types";

export function ListingCard({
  listing,
  priority = false,
  eager = false,
}: {
  listing: ListingSummary;
  priority?: boolean;
  eager?: boolean;
}) {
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
            className="object-cover transition-transform duration-300 group-hover:scale-[1.03]"
            fetchPriority={priority ? "high" : "auto"}
            loading={priority || eager ? "eager" : "lazy"}
          />
        ) : (
          <div className="flex h-full items-center justify-center text-muted-foreground">
            <ImageOff className="size-8" />
          </div>
        )}
      </div>
      <div className="px-0.5 pt-2 pb-1">
        <p className="text-[17px] leading-snug font-bold">{formatPrice(listing.price)}</p>
        <p className="line-clamp-2 text-[15px] leading-snug">{listing.title}</p>
        <p className="mt-0.5 truncate text-[13px] text-muted-foreground">
          {listing.location || "Palo Alto, CA"}
        </p>
      </div>
    </Link>
  );
}
