"use client";

import { useState } from "react";
import { CircleCheck, LoaderCircle, Send } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { LIMITS, isEmail } from "@/lib/validation";

type Props = {
  listingId: string;
  listingTitle: string;
};

type Status = "idle" | "sending" | "sent";
type FieldErrors = { email?: string; message?: string };

export function MessageSellerForm({ listingId, listingTitle }: Props) {
  const [buyerEmail, setBuyerEmail] = useState("");
  const [message, setMessage] = useState("Hi, is this still available?");
  const [status, setStatus] = useState<Status>("idle");
  const [error, setError] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<FieldErrors>({});

  async function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError(null);

    const found: FieldErrors = {};
    if (!buyerEmail.trim()) found.email = "Enter your email so the seller can reply.";
    else if (!isEmail(buyerEmail)) found.email = "Enter a valid email address.";
    if (!message.trim()) found.message = "Write a message to the seller.";
    setFieldErrors(found);
    if (Object.keys(found).length > 0) return;

    setStatus("sending");
    try {
      const res = await fetch("/api/messages", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          listing_id: listingId,
          buyer_email: buyerEmail,
          message,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || "Could not send your message.");
      setStatus("sent");
      toast.success("Message sent to the seller!", {
        description: data.emailSent
          ? "The seller was also notified by email."
          : "Your message was saved. The seller will reply to your email.",
      });
    } catch (err) {
      setStatus("idle");
      const msg = err instanceof Error ? err.message : "Could not send your message.";
      setError(msg);
      toast.error(msg);
    }
  }

  if (status === "sent") {
    return (
      <div className="rounded-xl border border-green-200 bg-green-50 p-4" role="status">
        <p className="flex items-center gap-2 font-semibold text-green-800">
          <CircleCheck className="size-5" /> Message sent!
        </p>
        <p className="mt-1 text-sm text-green-900/80">
          The seller of “{listingTitle}” will reply to <strong>{buyerEmail}</strong>.
        </p>
        <Button
          variant="outline"
          className="mt-3 h-9 bg-white"
          onClick={() => {
            setStatus("idle");
            setMessage("");
          }}
        >
          Send another message
        </Button>
      </div>
    );
  }

  return (
    <form
      onSubmit={onSubmit}
      noValidate
      className="space-y-3 rounded-xl border bg-white p-4 shadow-xs"
      aria-labelledby="message-seller-heading"
    >
      <h2 id="message-seller-heading" className="flex items-center gap-2 text-[17px] font-semibold">
        <span className="flex size-7 items-center justify-center rounded-full bg-primary text-white">
          <Send className="size-3.5" />
        </span>
        Send seller a message
      </h2>

      <div className="space-y-1.5">
        <Label htmlFor="buyer-email">Your email</Label>
        <Input
          id="buyer-email"
          type="email"
          required
          autoComplete="email"
          placeholder="you@email.com"
          value={buyerEmail}
          maxLength={LIMITS.email}
          onChange={(e) => {
            setBuyerEmail(e.target.value);
            setFieldErrors((f) => ({ ...f, email: undefined }));
          }}
          aria-invalid={!!fieldErrors.email}
          aria-describedby={fieldErrors.email ? "buyer-email-error" : undefined}
          className="h-10 bg-white"
        />
        {fieldErrors.email ? (
          <p id="buyer-email-error" className="text-sm text-destructive" role="alert">
            {fieldErrors.email}
          </p>
        ) : null}
      </div>

      <div className="space-y-1.5">
        <Label htmlFor="message">Message</Label>
        <Textarea
          id="message"
          required
          rows={4}
          value={message}
          maxLength={LIMITS.message}
          onChange={(e) => {
            setMessage(e.target.value);
            setFieldErrors((f) => ({ ...f, message: undefined }));
          }}
          aria-invalid={!!fieldErrors.message}
          aria-describedby={fieldErrors.message ? "message-error" : undefined}
          className="resize-none bg-white"
        />
        {fieldErrors.message ? (
          <p id="message-error" className="text-sm text-destructive" role="alert">
            {fieldErrors.message}
          </p>
        ) : null}
      </div>

      {error ? (
        <p className="text-sm text-destructive" role="alert">
          {error}
        </p>
      ) : null}

      <Button type="submit" className="h-10 w-full font-semibold" disabled={status === "sending"}>
        {status === "sending" ? (
          <>
            <LoaderCircle className="size-4 animate-spin" /> Sending…
          </>
        ) : (
          <>
            <Send className="size-4" /> Message Seller
          </>
        )}
      </Button>
    </form>
  );
}
