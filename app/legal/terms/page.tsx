import type { Metadata } from "next";
import Link from "next/link";

export const metadata: Metadata = {
  title: "Terms of Service | COSMOSC",
  description: "Terms of Service governing use of the COSMOSC creator platform.",
};

export default function TermsPage() {
  return (
    <main className="mx-auto max-w-3xl space-y-6 px-4 py-12 text-sm leading-relaxed">
      <Link href="/" className="text-brand hover:underline">
        Back to COSMOSC
      </Link>
      <h1 className="text-3xl font-bold">Terms of Service</h1>
      <p className="rounded-lg border border-warning/40 bg-warning/10 p-3 text-xs text-warning">
        Draft legal document: review with a qualified Nigerian lawyer before commercial launch.
      </p>
      <section className="space-y-2">
        <h2 className="text-lg font-semibold">1. Platform Role and Payments</h2>
        <p className="text-muted-foreground">
          COSMOSC provides profile, publishing, and monetization tools for creators in Nigeria.
          Payments are processed directly by Paystack into creator subaccounts. COSMOSC charges a
          10% platform fee disclosed before checkout and does not hold customer funds as a bank or
          stored-value wallet.
        </p>
      </section>
      <section className="space-y-2">
        <h2 className="text-lg font-semibold">2. Creator Responsibilities</h2>
        <p className="text-muted-foreground">
          Creators retain ownership of content they publish and confirm they hold all rights to
          uploaded text, images, and video. Creators must provide accurate Nigerian bank payout
          details and comply with Nigerian tax and content laws.
        </p>
      </section>
      <section className="space-y-2">
        <h2 className="text-lg font-semibold">3. Subscriptions, Unlocks, and Refunds</h2>
        <p className="text-muted-foreground">
          Monthly subscriptions renew automatically until cancelled; cancelling stops renewal while
          keeping access until the end of the current billing period. Refunds or chargebacks revoke
          access to the associated post or subscription immediately.
        </p>
      </section>
      <section className="space-y-2">
        <h2 className="text-lg font-semibold">4. Suspension and Termination</h2>
        <p className="text-muted-foreground">
          We may hide content or suspend accounts that violate our Content Policy, engage in fraud,
          or abuse payment systems.
        </p>
      </section>
    </main>
  );
}
