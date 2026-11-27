import Link from "next/link";
import { SearchX } from "lucide-react";
import { buttonVariants } from "@/components/ui/button";
import { cn } from "@/lib/utils";

export default function NotFound() {
  return (
    <div className="flex flex-1 items-center justify-center p-6">
      <div className="max-w-sm rounded-xl bg-white p-8 text-center shadow-xs">
        <span className="mx-auto flex size-14 items-center justify-center rounded-full bg-secondary">
          <SearchX className="size-7 text-muted-foreground" />
        </span>
        <h1 className="mt-4 text-xl font-bold">This listing isn&apos;t available</h1>
        <p className="mt-1 text-sm text-muted-foreground">
          It may have been removed, or the link is incorrect.
        </p>
        <Link href="/" className={cn(buttonVariants({ size: "lg" }), "mt-5 font-semibold")}>
          Back to Marketplace
        </Link>
      </div>
    </div>
  );
}
