"use client";

import { useState } from "react";
import { LoaderCircle, Lock, Zap } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";

/** Starts Stripe Checkout for this listing (server creates the session). */
export function BuyNowButton({ listingId, priceLabel }: { listingId: string; priceLabel: string }) {
  const [busy, setBusy] = useState(false);

  async function buy() {
    setBusy(true);
    try {
      const res = await fetch("/api/checkout", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ listing_id: listingId }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data.url) throw new Error(data.error || "Could not start checkout.");
      window.location.assign(data.url);
    } catch (err) {
      setBusy(false);
      toast.error(err instanceof Error ? err.message : "Could not start checkout.");
    }
  }

  return (
    <div>
      <Button
        onClick={buy}
        disabled={busy}
        className="h-11 w-full bg-[#635bff] text-[15px] font-semibold hover:bg-[#5249e6]"
      >
        {busy ? (
          <>
            <LoaderCircle className="size-4 animate-spin" /> Opening secure checkout…
          </>
        ) : (
          <>
            <Zap className="size-4 fill-current" /> Buy Now · {priceLabel}
          </>
        )}
      </Button>
      <p className="mt-2 flex items-center justify-center gap-1 text-xs text-muted-foreground">
        <Lock className="size-3" /> Secure payment with Stripe Checkout
      </p>
    </div>
  );
}
