import Link from "next/link";
import { Plus, Store, Wallet } from "lucide-react";
import { buttonVariants } from "@/components/ui/button";
import { cn } from "@/lib/utils";

export function Header() {
  return (
    <header className="sticky top-0 z-40 h-14 border-b bg-white shadow-[0_1px_2px_rgba(0,0,0,0.06)]">
      <div className="flex h-full items-center justify-between gap-4 px-4">
        <Link href="/" className="flex items-center gap-2" aria-label="Marketplace home">
          <span className="flex size-10 items-center justify-center rounded-full bg-primary text-white">
            <Store className="size-5" />
          </span>
          <span className="text-xl font-bold tracking-tight sm:text-2xl">Marketplace</span>
        </Link>

        <nav className="flex items-center gap-2">
          <Link
            href="/"
            className={cn(
              buttonVariants({ variant: "ghost", size: "lg" }),
              "hidden px-3 font-semibold sm:inline-flex"
            )}
          >
            Browse all
          </Link>
          <Link
            href="/sell"
            aria-label="Get paid with Stripe"
            className={cn(buttonVariants({ variant: "ghost", size: "lg" }), "px-3 font-semibold")}
          >
            <Wallet className="size-4" />
            <span className="hidden md:inline">Get paid</span>
          </Link>
          <Link
            href="/create"
            className={cn(buttonVariants({ size: "lg" }), "px-3 font-semibold")}
          >
            <Plus className="size-4" />
            <span className="hidden sm:inline">Create new listing</span>
            <span className="sm:hidden">Sell</span>
          </Link>
        </nav>
      </div>
    </header>
  );
}
