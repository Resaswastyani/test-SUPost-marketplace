import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { Suspense } from "react";
import { CircleAlert, CircleCheck, LoaderCircle, Receipt } from "lucide-react";
import { AutoRefresh } from "@/components/payments/auto-refresh";
import { buttonVariants } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { getOrderBySession, reconcileOrderWithStripe } from "@/lib/orders";
import { platformFeePercent } from "@/lib/stripe";
import { hasSupabaseAdmin } from "@/lib/supabase-admin";
import { cn } from "@/lib/utils";

export const metadata: Metadata = {
  title: "Order confirmation",
};

const money = (cents: number, currency: string) =>
  new Intl.NumberFormat("en-US", { style: "currency", currency: currency.toUpperCase() }).format(
    cents / 100
  );

export default function OrderSuccessPage({ searchParams }: PageProps<"/orders/success">) {
  return (
    <main className="mx-auto w-full max-w-2xl px-4 py-8 sm:py-12">
      <Suspense fallback={<ConfirmationSkeleton />}>
        <Confirmation searchParams={searchParams} />
      </Suspense>
    </main>
  );
}

async function Confirmation({ searchParams }: Pick<PageProps<"/orders/success">, "searchParams">) {
  const { session_id } = await searchParams;
  const sessionId = typeof session_id === "string" ? session_id : "";
  let order =
    sessionId.startsWith("cs_") && hasSupabaseAdmin() ? await getOrderBySession(sessionId) : null;

  // The webhook normally confirms the payment first. If it hasn't yet, verify
  // the session with Stripe ourselves so the buyer isn't left waiting.
  if (order?.status === "pending") {
    const confirmed = await reconcileOrderWithStripe(order).catch((err) => {
      console.error("Reconciling order with Stripe failed", err);
      return false;
    });
    if (confirmed) order = await getOrderBySession(sessionId);
  }

  if (!order) {
    return (
      <Card>
        <CircleAlert className="mx-auto size-12 text-destructive" />
        <h1 className="mt-3 text-2xl font-bold">We couldn&apos;t find this order</h1>
        <p className="mt-1 text-muted-foreground">
          The link may be incomplete. If you were charged, the seller will contact you by email.
        </p>
        <Link href="/" className={cn(buttonVariants({ size: "lg" }), "mt-6 font-semibold")}>
          Back to Marketplace
        </Link>
      </Card>
    );
  }

  const paid = order.status === "paid";
  const sellerGets = order.amount_total - order.application_fee_amount;
  const fee = platformFeePercent();

  return (
    <Card>
      {paid ? (
        <CircleCheck className="mx-auto size-14 text-green-600" />
      ) : (
        <LoaderCircle className="mx-auto size-14 animate-spin text-[#635bff]" />
      )}
      <h1 className="mt-3 text-2xl font-bold sm:text-3xl">
        {paid ? "Payment successful!" : "Confirming your payment…"}
      </h1>
      <p className="mt-1 text-muted-foreground">
        {paid
          ? "Thanks for your purchase. The seller has been paid and will contact you about pickup."
          : "Stripe received your payment. We're waiting for its confirmation. This takes a few seconds."}
      </p>
      {!paid ? <AutoRefresh /> : null}

      <div className="mt-6 overflow-hidden rounded-xl border text-left">
        <div className="flex items-center gap-3 border-b bg-secondary/40 p-4">
          {order.listing?.image_url ? (
            <Image
              src={order.listing.image_url}
              alt=""
              width={64}
              height={64}
              className="size-16 rounded-lg object-cover"
            />
          ) : null}
          <div className="min-w-0 flex-1">
            <p className="truncate font-semibold">{order.listing_title}</p>
            <p className="text-sm text-muted-foreground">
              {paid ? (
                <span className="inline-flex items-center gap-1 font-medium text-green-700">
                  <CircleCheck className="size-3.5" /> Paid · listing marked Sold
                </span>
              ) : (
                "Pending confirmation"
              )}
            </p>
          </div>
        </div>
        <dl className="grid grid-cols-[1fr_auto] gap-y-2 p-4 text-[15px]">
          <dt className="text-muted-foreground">Total paid</dt>
          <dd className="font-semibold">{money(order.amount_total, order.currency)}</dd>
          <dt className="text-muted-foreground">Marketplace fee ({fee}%)</dt>
          <dd>{money(order.application_fee_amount, order.currency)}</dd>
          <dt className="text-muted-foreground">Paid to seller (before Stripe fees)</dt>
          <dd>{money(sellerGets, order.currency)}</dd>
          <dt className="col-span-2 mt-2 border-t pt-3 text-xs text-muted-foreground">
            <span className="inline-flex items-center gap-1">
              <Receipt className="size-3.5" /> Order {order.id}
              {order.buyer_email ? ` · receipt sent to ${order.buyer_email}` : ""}
            </span>
          </dt>
        </dl>
      </div>

      <div className="mt-6 flex flex-wrap justify-center gap-2">
        {order.listing_id ? (
          <Link
            href={`/item/${order.listing_id}`}
            className={cn(buttonVariants({ variant: "outline", size: "lg" }), "bg-white font-semibold")}
          >
            View listing
          </Link>
        ) : null}
        <Link href="/" className={cn(buttonVariants({ size: "lg" }), "font-semibold")}>
          Keep shopping
        </Link>
      </div>
    </Card>
  );
}

function Card({ children }: { children: React.ReactNode }) {
  return (
    <section className="rounded-2xl bg-white p-6 text-center shadow-sm ring-1 ring-black/5 sm:p-8">
      {children}
    </section>
  );
}

function ConfirmationSkeleton() {
  return (
    <Card>
      <Skeleton className="mx-auto size-14 rounded-full" />
      <Skeleton className="mx-auto mt-4 h-8 w-2/3" />
      <Skeleton className="mx-auto mt-2 h-4 w-3/4" />
      <Skeleton className="mt-6 h-40 w-full" />
    </Card>
  );
}
