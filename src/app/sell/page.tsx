import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { ArrowLeft, BadgeCheck, Banknote, CreditCard, ShieldCheck } from "lucide-react";
import { ConnectStripeForm } from "@/components/payments/connect-stripe-form";

export const metadata: Metadata = {
  title: "Get paid with Stripe",
};

const ERRORS: Record<string, string> = {
  "unknown-account": "We couldn't find that Stripe account. Start again with your email.",
  "refresh-failed": "Your onboarding link expired and we couldn't create a new one. Please try again.",
};

export default function SellPage({ searchParams }: PageProps<"/sell">) {
  return (
    <main className="mx-auto w-full max-w-5xl px-4 py-6 sm:py-10">
      <Link
        href="/"
        className="inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground"
      >
        <ArrowLeft className="size-4" /> Marketplace
      </Link>

      <div className="mt-4 grid gap-6 lg:grid-cols-[1fr_420px]">
        <section>
          <p className="text-sm font-semibold text-[#635bff]">For sellers</p>
          <h1 className="mt-1 text-3xl font-bold tracking-tight sm:text-4xl">
            Get paid for your listings
          </h1>
          <p className="mt-3 max-w-xl text-[15px] text-muted-foreground">
            Connect a Stripe account once, and every listing posted with your email gets a{" "}
            <strong className="text-foreground">Buy Now</strong> button. Buyers pay by card through
            Stripe Checkout and the money goes straight to your Stripe account.
          </p>

          <ul className="mt-6 space-y-4">
            <Feature icon={CreditCard} title="Buyers pay with Stripe Checkout">
              Card payments on Stripe&apos;s secure hosted page. No card details touch this site.
            </Feature>
            <Feature icon={Banknote} title="You get paid directly">
              Payments are created on your connected account. The marketplace keeps a 10% platform
              fee and the rest is yours.
            </Feature>
            <Feature icon={BadgeCheck} title="Sold items are marked automatically">
              When a payment succeeds, the listing is marked <em>Sold</em> so nobody buys it twice.
            </Feature>
            <Feature icon={ShieldCheck} title="Sandbox only">
              This demo runs in Stripe test mode. Use Stripe&apos;s test data during onboarding. No
              real money moves.
            </Feature>
          </ul>
        </section>

        <section className="h-fit rounded-2xl bg-white p-5 shadow-sm ring-1 ring-black/5 sm:p-6">
          <h2 className="text-xl font-bold">Connect with Stripe</h2>
          <p className="mt-1 mb-4 text-sm text-muted-foreground">
            You&apos;ll be sent to Stripe to set up payouts, then brought back here.
          </p>
          <Suspense fallback={null}>
            <ErrorBanner searchParams={searchParams} />
          </Suspense>
          <ConnectStripeForm />
          <div className="mt-5 rounded-lg bg-secondary/60 p-3 text-xs leading-relaxed text-muted-foreground">
            <p className="font-semibold text-foreground">Testing tips (Stripe sandbox)</p>
            <ul className="mt-1 list-disc space-y-0.5 pl-4">
              <li>Phone: use the test number Stripe suggests, code <code>000000</code></li>
              <li>Business type: Individual. For identity details, use Stripe&apos;s test values</li>
              <li>Bank account: pick a test bank (e.g. &quot;Test Institution&quot;)</li>
            </ul>
            <a
              href="https://docs.stripe.com/connect/testing"
              target="_blank"
              rel="noreferrer"
              className="mt-1 inline-block font-medium text-[#635bff] hover:underline"
            >
              Stripe Connect test data →
            </a>
          </div>
        </section>
      </div>
    </main>
  );
}

async function ErrorBanner({ searchParams }: Pick<PageProps<"/sell">, "searchParams">) {
  const { error } = await searchParams;
  const message = typeof error === "string" ? ERRORS[error] : undefined;
  if (!message) return null;
  return (
    <p className="mb-3 rounded-lg bg-red-50 px-3 py-2 text-sm text-destructive" role="alert">
      {message}
    </p>
  );
}

function Feature({
  icon: Icon,
  title,
  children,
}: {
  icon: React.ComponentType<{ className?: string }>;
  title: string;
  children: React.ReactNode;
}) {
  return (
    <li className="flex gap-3">
      <span className="flex size-10 shrink-0 items-center justify-center rounded-full bg-[#635bff]/10 text-[#635bff]">
        <Icon className="size-5" />
      </span>
      <div>
        <p className="font-semibold">{title}</p>
        <p className="text-sm text-muted-foreground">{children}</p>
      </div>
    </li>
  );
}
