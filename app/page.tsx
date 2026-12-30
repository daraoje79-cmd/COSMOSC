import type { Metadata } from "next";
import Link from "next/link";
import { ArrowRight, Banknote, Lock, ShieldCheck, Users } from "lucide-react";
import { Button } from "@/components/ui/button";

export const metadata: Metadata = {
  title: "COSMOSC | Get paid directly by your followers in Naira",
  description:
    "Nigeria-first creator platform: profile, feed, tips, monthly subscriptions, and pay-per-post unlocks settled directly via Paystack.",
  alternates: { canonical: "/" },
};

const jsonLd = {
  "@context": "https://schema.org",
  "@type": "Organization",
  name: "COSMOSC",
  url: process.env.NEXT_PUBLIC_APP_URL ?? "https://cosmosc.vercel.app",
  description:
    "Creator economy platform for Nigeria: profile, feed, and direct Naira monetization via Paystack.",
};

export default function HomePage() {
  return (
    <div className="min-h-screen bg-background text-foreground">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
      />

      <header className="mx-auto flex max-w-5xl items-center justify-between px-4 py-5">
        <Link href="/" className="text-xl font-bold tracking-tight text-brand">
          COSMOSC
        </Link>
        <nav aria-label="Primary" className="flex items-center gap-3 text-sm">
          <Link
            href="/search"
            className="text-muted-foreground transition-colors hover:text-foreground"
          >
            Find creators
          </Link>
          <Link
            href="/login"
            className="text-muted-foreground transition-colors hover:text-foreground"
          >
            Log in
          </Link>
          <Button asChild size="sm">
            <Link href="/signup">Start creating</Link>
          </Button>
        </nav>
      </header>

      <main className="mx-auto max-w-5xl px-4 pb-20 pt-10 md:pt-16">
        <section className="max-w-2xl space-y-6">
          <p className="inline-block rounded-full border border-border bg-card px-3 py-1 text-xs font-medium text-brand">
            Built for Nigerian creators and their fans
          </p>
          <h1 className="text-4xl font-bold tracking-tight sm:text-5xl">
            Publish your work. Get paid directly in Naira.
          </h1>
          <p className="text-base leading-relaxed text-muted-foreground sm:text-lg">
            COSMOSC combines your public profile, subscriber feed, and direct
            Paystack payouts in one mobile-first place. Fans tip, subscribe
            monthly, or pay to open single posts in under a minute.
          </p>
          <div className="flex flex-wrap gap-3">
            <Button asChild size="lg">
              <Link href="/signup">
                Create your page
                <ArrowRight className="ml-1 size-4" />
              </Link>
            </Button>
            <Button asChild size="lg" variant="secondary">
              <Link href="/search">Browse creators</Link>
            </Button>
          </div>
        </section>

        <section
          aria-label="How COSMOSC works"
          className="mt-16 grid gap-4 sm:grid-cols-2"
        >
          <div className="space-y-2 rounded-xl border border-border bg-card p-6">
            <Banknote className="size-5 text-brand" />
            <h2 className="text-base font-semibold">Direct Naira payouts</h2>
            <p className="text-sm text-muted-foreground">
              Connect your Nigerian bank account once through Paystack
              subaccounts. Earnings settle straight to your bank with a clear
              10% platform fee shown upfront.
            </p>
          </div>

          <div className="space-y-2 rounded-xl border border-border bg-card p-6">
            <Lock className="size-5 text-brand" />
            <h2 className="text-base font-semibold">Protected gated posts</h2>
            <p className="text-sm text-muted-foreground">
              Publish public updates, subscriber-only drops, or pay-per-post
              releases. Private text, photos, and video stay behind server-side
              entitlement checks.
            </p>
          </div>

          <div className="space-y-2 rounded-xl border border-border bg-card p-6">
            <Users className="size-5 text-brand" />
            <h2 className="text-base font-semibold">Profile and feed in one</h2>
            <p className="text-sm text-muted-foreground">
              Share your single cosmosc link (`/@username`), grow followers,
              host 1-level comment threads, and track views and revenue from one
              dashboard.
            </p>
          </div>

          <div className="space-y-2 rounded-xl border border-border bg-card p-6">
            <ShieldCheck className="size-5 text-brand" />
            <h2 className="text-base font-semibold">Verified server-side</h2>
            <p className="text-sm text-muted-foreground">
              Every payment is verified with Paystack webhooks and recorded in
              an immutable ledger you can export to CSV at any time.
            </p>
          </div>
        </section>
      </main>

      <footer className="border-t border-border py-8 text-xs text-muted-foreground">
        <div className="mx-auto flex max-w-5xl flex-wrap items-center justify-between gap-4 px-4">
          <p>© {new Date().getFullYear()} COSMOSC. All rights reserved.</p>
          <div className="flex flex-wrap gap-4">
            <Link href="/legal/terms" className="hover:text-foreground">
              Terms of Service
            </Link>
            <Link href="/legal/privacy" className="hover:text-foreground">
              Privacy Policy
            </Link>
            <Link href="/legal/content-policy" className="hover:text-foreground">
              Content Policy
            </Link>
          </div>
        </div>
      </footer>
    </div>
  );
}
