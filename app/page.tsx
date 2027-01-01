import type { Metadata } from "next";
import Link from "next/link";
import { BrandLogo } from "@/components/brand/logo";
import { Button } from "@/components/ui/button";

export const metadata: Metadata = {
  title: "COSMOSC | Happening in Nigeria's creator economy",
  description:
    "Nigeria-first creator platform: profile, feed, tips, monthly subscriptions, and pay-per-post unlocks settled directly in Naira via Paystack.",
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
    <div className="flex min-h-screen flex-col bg-background text-foreground">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
      />

      {/* X-style asymmetric 50/50 split hero */}
      <main
        id="main-content"
        className="mx-auto flex w-full max-w-6xl flex-1 flex-col justify-center gap-10 px-6 py-12 lg:grid lg:grid-cols-12 lg:items-center lg:gap-8"
      >
        <div className="flex items-center lg:col-span-6 lg:justify-center">
          <div className="lg:hidden">
            <BrandLogo size="lg" />
          </div>
          <div className="hidden lg:block">
            <BrandLogo size="hero" />
          </div>
        </div>

        <div className="max-w-md space-y-8 lg:col-span-6">
          <div className="space-y-4">
            <h1 className="text-5xl font-extrabold tracking-tight sm:text-6xl">
              Happening now
            </h1>
            <p className="text-2xl font-bold tracking-tight text-foreground sm:text-3xl">
              Join COSMOSC today.
            </p>
            <p className="text-sm leading-relaxed text-muted-foreground">
              Profile, timeline, and direct Naira monetization in one place.
              Fans tip, subscribe monthly, or pay to open exclusive drops via
              Paystack.
            </p>
          </div>

          <div className="max-w-xs space-y-3">
            <Button asChild size="lg" variant="brand" className="w-full">
              <Link href="/signup">Create account</Link>
            </Button>

            <p className="text-[11px] leading-snug text-muted-foreground">
              By signing up, you agree to the{" "}
              <Link href="/legal/terms" className="text-brand hover:underline">
                Terms of Service
              </Link>{" "}
              and{" "}
              <Link
                href="/legal/privacy"
                className="text-brand hover:underline"
              >
                Privacy Policy
              </Link>
              , including our{" "}
              <Link
                href="/legal/content-policy"
                className="text-brand hover:underline"
              >
                Content Policy
              </Link>
              .
            </p>

            <div className="flex items-center gap-3 py-2">
              <span className="h-px flex-1 bg-border" />
              <span className="text-xs text-muted-foreground">or</span>
              <span className="h-px flex-1 bg-border" />
            </div>

            <div className="space-y-2.5">
              <p className="text-sm font-bold">Already have an account?</p>
              <Button asChild size="lg" variant="outline" className="w-full">
                <Link href="/login">Sign in</Link>
              </Button>
              <Button asChild size="lg" variant="ghost" className="w-full text-brand">
                <Link href="/search">Explore Nigerian creators</Link>
              </Button>
            </div>
          </div>
        </div>
      </main>

      <footer className="border-t border-border/60 px-6 py-5 text-xs text-muted-foreground">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-center gap-x-5 gap-y-2">
          <Link href="/search" className="hover:underline">
            Explore
          </Link>
          <Link href="/legal/terms" className="hover:underline">
            Terms of Service
          </Link>
          <Link href="/legal/privacy" className="hover:underline">
            Privacy Policy
          </Link>
          <Link href="/legal/content-policy" className="hover:underline">
            Content Policy
          </Link>
          <span>© {new Date().getFullYear()} COSMOSC</span>
        </div>
      </footer>
    </div>
  );
}
