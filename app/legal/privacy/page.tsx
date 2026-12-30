import type { Metadata } from "next";
import Link from "next/link";

export const metadata: Metadata = {
  title: "Privacy Policy | COSMOSC",
  description: "How COSMOSC collects, stores, and protects personal data under Nigerian law (NDPA/NDPR).",
};

export default function PrivacyPage() {
  return (
    <main className="mx-auto max-w-3xl space-y-6 px-4 py-12 text-sm leading-relaxed">
      <Link href="/" className="text-brand hover:underline">
        Back to COSMOSC
      </Link>
      <h1 className="text-3xl font-bold">Privacy Policy</h1>
      <p className="rounded-lg border border-warning/40 bg-warning/10 p-3 text-xs text-warning">
        Draft legal document: review with a qualified Nigerian data-protection lawyer before launch.
      </p>
      <section className="space-y-2">
        <h2 className="text-lg font-semibold">1. Data We Collect</h2>
        <p className="text-muted-foreground">
          We collect your email address, username, display name, profile bio, uploaded media, and
          transaction metadata needed to deliver access and receipts. For creator payouts, we store
          only your Paystack subaccount code, bank code, account name, and last 4 account digits.
        </p>
      </section>
      <section className="space-y-2">
        <h2 className="text-lg font-semibold">2. Third-Party Processors</h2>
        <p className="text-muted-foreground">
          We rely on Supabase (database, auth, storage), Paystack (Naira payment processing), Resend
          (transactional receipts), Vercel (hosting), and Upstash (rate limiting).
        </p>
      </section>
      <section className="space-y-2">
        <h2 className="text-lg font-semibold">3. Your Rights (NDPA / NDPR)</h2>
        <p className="text-muted-foreground">
          You may request access to, correction of, or deletion of your personal data. Transaction
          ledger records may be retained as required by Nigerian financial and tax regulations.
        </p>
      </section>
    </main>
  );
}
