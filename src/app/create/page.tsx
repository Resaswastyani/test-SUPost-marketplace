import type { Metadata } from "next";
import Link from "next/link";
import { ArrowLeft, Car, House, Layers, Tag, type LucideIcon } from "lucide-react";
import { LISTING_TYPES, type ListingTypeKey } from "@/lib/listing-types";
import { cn } from "@/lib/utils";

export const metadata: Metadata = {
  title: "Choose listing type",
};

const ICONS: Record<ListingTypeKey, LucideIcon> = {
  item: Tag,
  multiple: Layers,
  vehicle: Car,
  home: House,
};

export default function ChooseListingTypePage() {
  return (
    <main className="mx-auto w-full max-w-5xl px-4 py-6 sm:py-10">
      <Link
        href="/"
        className="inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground"
      >
        <ArrowLeft className="size-4" /> Marketplace
      </Link>
      <h1 className="mt-2 text-center text-2xl font-bold sm:text-3xl">Choose listing type</h1>
      <p className="mt-1 text-center text-sm text-muted-foreground">
        What would you like to post today?
      </p>

      <div className="mt-6 grid grid-cols-2 gap-3 sm:mt-8 sm:gap-4 lg:grid-cols-4">
        {LISTING_TYPES.map((type) => {
          const Icon = ICONS[type.key];
          const body = (
            <>
              {!type.href ? (
                <span className="absolute top-2.5 right-2.5 rounded-full bg-secondary px-2 py-0.5 text-[11px] font-semibold text-muted-foreground">
                  Coming soon
                </span>
              ) : null}
              <span
                className={cn(
                  "flex size-16 items-center justify-center rounded-full sm:size-20",
                  type.href ? "bg-accent text-primary" : "bg-secondary text-muted-foreground"
                )}
              >
                <Icon className="size-7 sm:size-9" />
              </span>
              <span className="mt-4 text-[15px] font-bold sm:text-lg">{type.title}</span>
              <span className="mt-1 text-xs text-muted-foreground sm:text-sm">
                {type.description}
              </span>
            </>
          );

          const cardClass =
            "relative flex h-full flex-col items-center rounded-xl bg-white px-4 pt-10 pb-6 text-center shadow-xs ring-1 ring-black/5 sm:py-10";

          return type.href ? (
            <Link
              key={type.key}
              href={type.href}
              className={cn(
                cardClass,
                "transition hover:-translate-y-0.5 hover:shadow-md hover:ring-primary/40 focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
              )}
            >
              {body}
            </Link>
          ) : (
            <div key={type.key} className={cn(cardClass, "opacity-70")} aria-disabled="true">
              {body}
            </div>
          );
        })}
      </div>
    </main>
  );
}
