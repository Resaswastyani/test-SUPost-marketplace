import { Suspense } from "react";
import { CategorySidebar, CategoryTabs } from "@/components/marketplace/category-nav";
import { DataErrorBoundary } from "@/components/marketplace/error-boundary";
import { ListingGrid, ListingGridSkeleton } from "@/components/marketplace/listing-grid";
import { getCategoryBySlug } from "@/lib/categories";
import { sanitizeSearch } from "@/lib/validation";

export default function HomePage({ searchParams }: PageProps<"/">) {
  return (
    <div className="flex flex-1">
      <Suspense fallback={<SidebarFallback />}>
        <Browse searchParams={searchParams} />
      </Suspense>
    </div>
  );
}

/** Reads ?category= and ?q= at request time; everything else is a static shell. */
async function Browse({ searchParams }: Pick<PageProps<"/">, "searchParams">) {
  const params = await searchParams;
  const rawSlug = typeof params.category === "string" ? params.category : undefined;
  const category = getCategoryBySlug(rawSlug);
  const q = sanitizeSearch(params.q);
  const buy = params.buy === "1";

  const base = q
    ? `Results for “${q}”${category ? ` in ${category.name}` : ""}`
    : category
      ? category.name
      : buy
        ? "Buy Now"
        : "Today's picks";
  const heading = buy && (q || category) ? `${base} · Buy Now` : base;

  return (
    <>
      <CategorySidebar activeSlug={category?.slug} q={q} buy={buy} />
      <main className="min-w-0 flex-1 px-4 py-4 lg:px-6 lg:py-6">
        <CategoryTabs activeSlug={category?.slug} q={q} buy={buy} />
        <h2 className="mt-4 mb-1 text-xl font-bold lg:mt-0">{heading}</h2>
        {buy ? (
          <p className="-mt-0.5 mb-1 text-sm text-muted-foreground">
            Items from sellers who connected Stripe. Pay by card with Stripe Checkout.
          </p>
        ) : null}
        {/* key: show the skeleton again whenever the filters change */}
        <DataErrorBoundary
          key={`${category?.slug ?? "all"}|${q}|${buy}`}
          title="Couldn't load listings"
        >
          <Suspense fallback={<ListingGridSkeleton />}>
            <ListingGrid category={category?.name} q={q || undefined} buyNowOnly={buy} />
          </Suspense>
        </DataErrorBoundary>
      </main>
    </>
  );
}

function SidebarFallback() {
  return (
    <>
      <aside className="sticky top-14 hidden h-[calc(100dvh-3.5rem)] w-[300px] shrink-0 border-r bg-white lg:block xl:w-[340px]" />
      <main className="min-w-0 flex-1 px-4 py-4 lg:px-6 lg:py-6">
        <ListingGridSkeleton />
      </main>
    </>
  );
}
