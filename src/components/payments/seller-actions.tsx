"use client";

import { useState } from "react";
import { ExternalLink, LoaderCircle } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

async function postForUrl(endpoint: string, body: unknown) {
  const res = await fetch(endpoint, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok || !data.url) throw new Error(data.error || "Something went wrong.");
  return data.url as string;
}

/** Sends the seller back to Stripe to finish onboarding. */
export function ContinueOnboardingButton({ email }: { email: string }) {
  const [busy, setBusy] = useState(false);
  return (
    <Button
      className="h-10 bg-[#635bff] px-4 font-semibold hover:bg-[#5249e6]"
      disabled={busy}
      onClick={async () => {
        setBusy(true);
        try {
          window.location.assign(await postForUrl("/api/stripe/connect", { email }));
        } catch (err) {
          setBusy(false);
          toast.error(err instanceof Error ? err.message : "Could not open Stripe.");
        }
      }}
    >
      {busy ? <LoaderCircle className="size-4 animate-spin" /> : null}
      Continue onboarding with Stripe
    </Button>
  );
}

/** Opens the seller's Stripe Express dashboard in a new tab. */
export function StripeDashboardButton({ account, className }: { account: string; className?: string }) {
  const [busy, setBusy] = useState(false);
  return (
    <Button
      variant="outline"
      className={cn("h-10 bg-white px-4 font-semibold", className)}
      disabled={busy}
      onClick={async () => {
        setBusy(true);
        // Open the tab synchronously so pop-up blockers allow it.
        const tab = window.open("about:blank", "_blank");
        try {
          const url = await postForUrl("/api/stripe/dashboard", { account });
          if (tab) tab.location.href = url;
          else window.location.assign(url);
        } catch (err) {
          tab?.close();
          toast.error(err instanceof Error ? err.message : "Could not open the Stripe dashboard.");
        } finally {
          setBusy(false);
        }
      }}
    >
      {busy ? <LoaderCircle className="size-4 animate-spin" /> : <ExternalLink className="size-4" />}
      Open Stripe dashboard
    </Button>
  );
}
