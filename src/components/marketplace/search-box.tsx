import Form from "next/form";
import { Search } from "lucide-react";
import { cn } from "@/lib/utils";

type Props = {
  defaultValue?: string;
  category?: string; // slug, kept when searching
  buy?: boolean; // keep the Buy Now filter
  className?: string;
};

/** GET form → /?q=…&category=… (client-side navigation via next/form). */
export function SearchBox({ defaultValue, category, buy, className }: Props) {
  return (
    <Form action="/" className={cn("relative", className)} role="search">
      <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" />
      <input
        // re-mount when the URL changes so the input reflects the current query
        key={defaultValue ?? ""}
        type="search"
        name="q"
        defaultValue={defaultValue}
        placeholder="Search Marketplace"
        aria-label="Search Marketplace"
        maxLength={80}
        className="h-10 w-full rounded-full bg-secondary pr-4 pl-9 text-[15px] outline-none placeholder:text-muted-foreground focus-visible:ring-2 focus-visible:ring-ring/60"
      />
      {buy ? <input type="hidden" name="buy" value="1" /> : null}
      {category ? <input type="hidden" name="category" value={category} /> : null}
    </Form>
  );
}
