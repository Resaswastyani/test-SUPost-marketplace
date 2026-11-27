"use client";

import { useState } from "react";
import { LoaderCircle } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { isEmail } from "@/lib/validation";

/** Seller enters the email used on their listings → Stripe-hosted onboarding. */
export function ConnectStripeForm({ defaultEmail = "" }: { defaultEmail?: string }) {
  const [email, setEmail] = useState(defaultEmail);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError(null);
    if (!isEmail(email)) {
      setError("Enter the email address you used on your listings.");
      return;
    }
    setBusy(true);
    try {
      const res = await fetch("/api/stripe/connect", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data.url) throw new Error(data.error || "Could not start Stripe onboarding.");
      window.location.assign(data.url);
    } catch (err) {
      setBusy(false);
      const msg = err instanceof Error ? err.message : "Could not start Stripe onboarding.";
      setError(msg);
      toast.error(msg);
    }
  }

  return (
    <form onSubmit={onSubmit} noValidate className="space-y-3">
      <div className="space-y-1.5">
        <Label htmlFor="seller-email">Your seller email</Label>
        <Input
          id="seller-email"
          type="email"
          autoComplete="email"
          placeholder="you@email.com"
          value={email}
          onChange={(e) => {
            setEmail(e.target.value);
            setError(null);
          }}
          aria-invalid={!!error}
          className="h-11 bg-white text-[15px]"
        />
        {error ? (
          <p className="text-sm text-destructive" role="alert">
            {error}
          </p>
        ) : (
          <p className="text-xs text-muted-foreground">
            Use the same email as the &quot;Contact email&quot; on your listings.
          </p>
        )}
      </div>
      <Button
        type="submit"
        disabled={busy}
        className="h-11 w-full bg-[#635bff] text-[15px] font-semibold hover:bg-[#5249e6]"
      >
        {busy ? (
          <>
            <LoaderCircle className="size-4 animate-spin" /> Opening Stripe…
          </>
        ) : (
          "Connect with Stripe"
        )}
      </Button>
    </form>
  );
}
