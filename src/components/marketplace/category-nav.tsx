import Link from "next/link";
import { LayoutGrid, Plus } from "lucide-react";
import { CATEGORIES } from "@/lib/categories";
import { browseUrl } from "@/lib/urls";
import { cn } from "@/lib/utils";
import { buttonVariants } from "@/components/ui/button";
import { CATEGORY_ICONS } from "./category-icons";
import { SearchBox } from "./search-box";

type Props = {
  activeSlug?: string;
  q?: string;
};

/** Desktop sidebar: search, create button and the category list. */
export function CategorySidebar({ activeSlug, q }: Props) {
  return (
    <aside className="sticky top-14 hidden h-[calc(100dvh-3.5rem)] w-[300px] shrink-0 overflow-y-auto border-r bg-white px-3 py-4 lg:block xl:w-[340px]">
      <h1 className="px-2 text-2xl font-bold">Marketplace</h1>
      <SearchBox defaultValue={q} category={activeSlug} className="mt-3 px-1" />

      <nav className="mt-3 space-y-0.5" aria-label="Browse">
        <SidebarLink href={browseUrl({ q })} active={!activeSlug} icon={<LayoutGrid className="size-5" />}>
          Browse all
        </SidebarLink>
      </nav>

      <Link
        href="/create"
        className={cn(buttonVariants({ size: "lg" }), "mt-3 h-10 w-full font-semibold")}
      >
        <Plus className="size-4" /> Create new listing
      </Link>

      <div className="my-4 border-t" />

      <h2 className="px-2 pb-1 text-[17px] font-semibold">Categories</h2>
      <nav className="space-y-0.5" aria-label="Categories">
        {CATEGORIES.map((c) => {
          const Icon = CATEGORY_ICONS[c.slug];
          return (
            <SidebarLink
              key={c.slug}
              href={browseUrl({ category: c.slug, q })}
              active={activeSlug === c.slug}
              icon={Icon ? <Icon className="size-5" /> : null}
            >
              {c.name}
            </SidebarLink>
          );
        })}
      </nav>
    </aside>
  );
}

function SidebarLink({
  href,
  active,
  icon,
  children,
}: {
  href: string;
  active: boolean;
  icon: React.ReactNode;
  children: React.ReactNode;
}) {
  return (
    <Link
      href={href}
      aria-current={active ? "page" : undefined}
      className={cn(
        "flex items-center gap-3 rounded-lg px-2 py-1.5 text-[15px] font-medium transition-colors hover:bg-secondary/70",
        active && "bg-accent text-primary hover:bg-accent"
      )}
    >
      <span
        className={cn(
          "flex size-9 items-center justify-center rounded-full bg-secondary text-foreground",
          active && "bg-primary text-white"
        )}
      >
        {icon}
      </span>
      {children}
    </Link>
  );
}

/** Mobile / tablet: search + horizontally scrollable category tabs. */
export function CategoryTabs({ activeSlug, q }: Props) {
  return (
    <div className="space-y-3 lg:hidden">
      <SearchBox defaultValue={q} category={activeSlug} />
      <nav
        aria-label="Categories"
        className="scrollbar-none -mx-4 flex gap-2 overflow-x-auto px-4 pb-1"
      >
        <Tab href={browseUrl({ q })} active={!activeSlug}>
          All
        </Tab>
        {CATEGORIES.map((c) => (
          <Tab key={c.slug} href={browseUrl({ category: c.slug, q })} active={activeSlug === c.slug}>
            {c.name}
          </Tab>
        ))}
      </nav>
    </div>
  );
}

function Tab({
  href,
  active,
  children,
}: {
  href: string;
  active: boolean;
  children: React.ReactNode;
}) {
  return (
    <Link
      href={href}
      aria-current={active ? "page" : undefined}
      className={cn(
        "shrink-0 rounded-full bg-white px-3.5 py-1.5 text-sm font-semibold whitespace-nowrap shadow-xs ring-1 ring-black/5 transition-colors hover:bg-secondary",
        active && "bg-primary text-white ring-primary hover:bg-primary/90"
      )}
    >
      {children}
    </Link>
  );
}
