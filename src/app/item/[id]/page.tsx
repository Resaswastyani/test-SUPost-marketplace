import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { ArrowLeft, Clock, MapPin, Tag } from "lucide-react";
import { DataErrorBoundary } from "@/components/marketplace/error-boundary";
import { MessageSellerForm } from "@/components/marketplace/message-seller-form";
import { Badge } from "@/components/ui/badge";
import { Separator } from "@/components/ui/separator";
import { Skeleton } from "@/components/ui/skeleton";
import { getCategoryByName } from "@/lib/categories";
import { formatPrice, initials, timeAgoFromNow } from "@/lib/format";
import { fetchListing } from "@/lib/listings";
import { browseUrl } from "@/lib/urls";

export async function generateMetadata({
  params,
}: PageProps<"/item/[id]">): Promise<Metadata> {
  const { id } = await params;
  const listing = await fetchListing(id).catch(() => null);
  if (!listing) return { title: "Listing not found" };
  return {
    title: listing.title,
    description: `${formatPrice(listing.price)} · ${listing.category} · ${listing.location ?? ""}`,
    openGraph: listing.image_url ? { images: [listing.image_url] } : undefined,
  };
}

export default function ItemPage({ params }: PageProps<"/item/[id]">) {
  return (
    <DataErrorBoundary title="Couldn't load this listing">
      <Suspense fallback={<ItemSkeleton />}>
        <ItemDetail params={params} />
      </Suspense>
    </DataErrorBoundary>
  );
}

async function ItemDetail({ params }: Pick<PageProps<"/item/[id]">, "params">) {
  const { id } = await params;
  const listing = await fetchListing(id);
  if (!listing) notFound();

  const category = getCategoryByName(listing.category);
  const listedAgo = timeAgoFromNow(listing.created_at);

  return (
    <div className="flex flex-1 flex-col lg:h-[calc(100dvh-3.5rem)] lg:flex-row">
      {/* Photo */}
      <section className="relative flex min-h-[320px] flex-1 items-center justify-center overflow-hidden bg-neutral-900 sm:min-h-[440px]">
        {listing.image_url ? (
          <>
            {/* blurred backdrop, like the photo viewer on social marketplaces */}
            <Image
              src={listing.image_url}
              alt=""
              fill
              sizes="10vw"
              aria-hidden
              className="scale-110 object-cover opacity-40 blur-2xl"
            />
            <Image
              src={listing.image_url}
              alt={listing.title}
              fill
              preload
              sizes="(min-width: 1024px) 65vw, 100vw"
              className="object-contain"
            />
          </>
        ) : (
          <p className="text-neutral-400">No photo</p>
        )}
        <Link
          href="/"
          className="absolute top-4 left-4 flex size-10 items-center justify-center rounded-full bg-black/50 text-white backdrop-blur transition hover:bg-black/70"
          aria-label="Back to Marketplace"
        >
          <ArrowLeft className="size-5" />
        </Link>
      </section>

      {/* Details */}
      <aside className="w-full shrink-0 overflow-y-auto bg-white lg:w-[400px] xl:w-[440px]">
        <div className="space-y-4 p-5">
          <div>
            <h1 className="text-2xl leading-tight font-bold break-words">{listing.title}</h1>
            <p className="mt-1 text-xl font-semibold">{formatPrice(listing.price)}</p>
            <p className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-muted-foreground">
              <span className="inline-flex items-center gap-1">
                <Clock className="size-4" /> Listed {listedAgo}
              </span>
              <span className="inline-flex items-center gap-1">
                <MapPin className="size-4" /> {listing.location || "Palo Alto, CA"}
              </span>
            </p>
            <Link href={browseUrl({ category: category?.slug })} className="mt-3 inline-block">
              <Badge variant="secondary" className="h-6 gap-1 px-2.5 text-[13px]">
                <Tag className="size-3.5" /> {listing.category}
              </Badge>
            </Link>
          </div>

          <Separator />

          <div>
            <h2 className="text-[17px] font-semibold">Details</h2>
            <dl className="mt-2 grid grid-cols-[110px_1fr] gap-y-1.5 text-[15px]">
              <dt className="text-muted-foreground">Category</dt>
              <dd>{listing.category}</dd>
              <dt className="text-muted-foreground">Location</dt>
              <dd>{listing.location || "Palo Alto, CA"}</dd>
              <dt className="text-muted-foreground">Posted</dt>
              <dd>
                {new Date(listing.created_at).toLocaleDateString("en-US", {
                  month: "long",
                  day: "numeric",
                  year: "numeric",
                })}
              </dd>
            </dl>
            <p className="mt-3 text-[15px] leading-relaxed whitespace-pre-line break-words">
              {listing.description || (
                <span className="text-muted-foreground">No description provided.</span>
              )}
            </p>
          </div>

          <Separator />

          <div>
            <h2 className="text-[17px] font-semibold">Seller information</h2>
            <div className="mt-2 flex items-center gap-3">
              <span className="flex size-10 shrink-0 items-center justify-center rounded-full bg-primary text-lg font-semibold text-white">
                {initials(listing.seller_email)}
              </span>
              <a
                href={`mailto:${listing.seller_email}`}
                className="min-w-0 truncate text-[15px] font-medium text-primary hover:underline"
              >
                {listing.seller_email}
              </a>
            </div>
          </div>

          <MessageSellerForm listingId={listing.id} listingTitle={listing.title} />
        </div>
      </aside>
    </div>
  );
}

function ItemSkeleton() {
  return (
    <div className="flex flex-1 flex-col lg:h-[calc(100dvh-3.5rem)] lg:flex-row">
      <div className="min-h-[320px] flex-1 animate-pulse bg-neutral-800 sm:min-h-[440px]" />
      <div className="w-full space-y-3 bg-white p-5 lg:w-[400px] xl:w-[440px]">
        <Skeleton className="h-7 w-3/4" />
        <Skeleton className="h-6 w-24" />
        <Skeleton className="h-4 w-1/2" />
        <Skeleton className="mt-6 h-24 w-full" />
        <Skeleton className="mt-6 h-40 w-full" />
      </div>
    </div>
  );
}
