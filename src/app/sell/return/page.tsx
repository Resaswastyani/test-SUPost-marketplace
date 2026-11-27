import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { ArrowLeft, CircleAlert, CircleCheck, Clock, Plus } from "lucide-react";
import { ListingCard } from "@/components/marketplace/listing-card";
import { ContinueOnboardingButton, StripeDashboardButton } from "@/components/payments/seller-actions";
import { buttonVariants } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { fetchListingsBySeller } from "@/lib/listings";
import { getSellerByAccount, isPayable, refreshSeller } from "@/lib/sellers";
import { platformFeePercent } from "@/lib/stripe";
import { cn } from "@/lib/utils";

export const metadata: Metadata = {
  title: "Seller payments",
};

export default function SellerReturnPage({ searchParams }: PageProps<"/sell/return">) {
  return (
    <main className="mx-auto w-full max-w-5xl px-4 py-6 sm:py-10">
      <Link
        href="/sell"
        className="inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground"
      >
        <ArrowLeft className="size-4" /> Get paid with Stripe
      </Link>
      <Suspense fallback={<StatusSkeleton />}>
        <SellerStatus searchParams={searchParams} />
      </Suspense>
    </main>
  );
}

async function SellerStatus({ searchParams }: Pick<PageProps<"/sell/return">, "searchParams">) {
  const { account } = await searchParams;
  const accountId = typeof account === "string" ? account : "";
  let seller = accountId.startsWith("acct_") ? await getSellerByAccount(accountId) : null;

  if (!seller) {
    return (
      <StatusCard tone="error" title="We couldn't find that seller account">
        <p>Start again from the Connect with Stripe page with the email on your listings.</p>
        <Link href="/sell" className={cn(buttonVariants({ size: "lg" }), "mt-4 font-semibold")}>
          Connect with Stripe
        </Link>
      </StatusCard>
    );
  }

  // Stripe may finish verification a moment after the redirect; read the latest state.
  seller = await refreshSeller(seller);
  const listings = await fetchListingsBySeller(seller.email);
  const payable = isPayable(seller);

  return (
    <>
      {payable ? (
        <StatusCard tone="success" title="You're ready to get paid">
          <p>
            Stripe account <code className="text-foreground">{seller.stripe_account_id}</code> is
            connected to <strong className="text-foreground">{seller.email}</strong>. Buyers can now
            pay for your listings with Buy Now. The marketplace keeps a {platformFeePercent()}%
            fee and the rest goes to your Stripe balance
            {seller.payouts_enabled ? " and is paid out to your bank." : "."}
          </p>
          <div className="mt-4 flex flex-wrap gap-2">
            <StripeDashboardButton account={seller.stripe_account_id} />
            <Link href="/create" className={cn(buttonVariants({ size: "lg" }), "h-10 px-4 font-semibold")}>
              <Plus className="size-4" /> Create a listing
            </Link>
          </div>
        </StatusCard>
      ) : seller.details_submitted ? (
        <StatusCard tone="pending" title="Stripe is reviewing your details">
          <p>
            Your onboarding is submitted. Stripe usually enables payments within a minute in the
            sandbox. Refresh this page shortly. If Stripe needs more information, continue below.
          </p>
          <div className="mt-4">
            <ContinueOnboardingButton email={seller.email} />
          </div>
        </StatusCard>
      ) : (
        <StatusCard tone="error" title="Onboarding isn't finished yet">
          <p>
            Stripe still needs a few details before <strong className="text-foreground">{seller.email}</strong>{" "}
            can accept payments. Your listings won&apos;t show Buy Now until this is done.
          </p>
          <div className="mt-4">
            <ContinueOnboardingButton email={seller.email} />
          </div>
        </StatusCard>
      )}

      <section className="mt-8">
        <h2 className="text-lg font-bold">
          Your listings{" "}
          <span className="text-sm font-normal text-muted-foreground">({listings.length})</span>
        </h2>
        {listings.length === 0 ? (
          <p className="mt-2 text-sm text-muted-foreground">
            No listings use this email yet.{" "}
            <Link href="/create" className="font-medium text-primary hover:underline">
              Create one
            </Link>{" "}
            with <strong>{seller.email}</strong> as the contact email and it will get a Buy Now button.
          </p>
        ) : (
          <div className="mt-3 grid grid-cols-2 gap-x-2 gap-y-3 sm:grid-cols-3 md:grid-cols-4">
            {listings.map((listing) => (
              <ListingCard key={listing.id} listing={listing} buyable={payable} />
            ))}
          </div>
        )}
      </section>
    </>
  );
}

function StatusCard({
  tone,
  title,
  children,
}: {
  tone: "success" | "pending" | "error";
  title: string;
  children: React.ReactNode;
}) {
  const styles = {
    success: { ring: "ring-green-200", icon: <CircleCheck className="size-6 text-green-600" /> },
    pending: { ring: "ring-amber-200", icon: <Clock className="size-6 text-amber-600" /> },
    error: { ring: "ring-red-200", icon: <CircleAlert className="size-6 text-destructive" /> },
  }[tone];
  return (
    <section className={cn("mt-4 rounded-2xl bg-white p-5 shadow-sm ring-1 sm:p-6", styles.ring)}>
      <div className="flex items-start gap-3">
        <span className="mt-0.5">{styles.icon}</span>
        <div className="min-w-0 flex-1 text-[15px] text-muted-foreground">
          <h1 className="text-xl font-bold text-foreground sm:text-2xl">{title}</h1>
          <div className="mt-2">{children}</div>
        </div>
      </div>
    </section>
  );
}

function StatusSkeleton() {
  return (
    <div className="mt-4 space-y-3 rounded-2xl bg-white p-6 shadow-sm ring-1 ring-black/5">
      <Skeleton className="h-7 w-1/2" />
      <Skeleton className="h-4 w-full" />
      <Skeleton className="h-4 w-3/4" />
      <Skeleton className="mt-4 h-10 w-48" />
    </div>
  );
}
