import type { Metadata } from "next";
import Link from "next/link";

export const metadata: Metadata = {
  title: "Content Policy | COSMOSC",
  description: "Acceptable use and content moderation rules on COSMOSC.",
};

export default function ContentPolicyPage() {
  return (
    <main className="mx-auto max-w-3xl space-y-6 px-4 py-12 text-sm leading-relaxed">
      <Link href="/" className="text-brand hover:underline">
        Back to COSMOSC
      </Link>
      <h1 className="text-3xl font-bold">Content Policy</h1>
      <p className="rounded-lg border border-warning/40 bg-warning/10 p-3 text-xs text-warning">
        Draft legal document: review with a qualified lawyer before launch.
      </p>
      <ul className="list-disc space-y-2 pl-5 text-muted-foreground">
        <li>No illegal content, non-consensual imagery, or exploitation of minors.</li>
        <li>No fraud, phishing, impersonation, or deceptive payment claims.</li>
        <li>No hate speech, targeted harassment, or credible threats of violence.</li>
        <li>Respect copyright and intellectual property rights of other creators.</li>
      </ul>
      <p className="text-muted-foreground">
        Users can report any post or profile directly from the page. Confirmed violations result in
        content removal and account suspension.
      </p>
    </main>
  );
}
