"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { CheckCircle2, Clock, XCircle } from "lucide-react";
import { formatNaira } from "@/lib/payments/fees";
import { Button } from "@/components/ui/button";

type VerifyResponse = {
  status: "pending" | "success" | "failed" | "refunded";
  type: "tip" | "subscription" | "unlock";
  postId: string | null;
  grossKobo: number;
  creatorUsername: string | null;
};

export function PaymentReturnClient({ reference }: { reference: string }) {
  const [result, setResult] = useState<VerifyResponse | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [polls, setPolls] = useState(0);

  useEffect(() => {
    if (!reference) return;
    let cancelled = false;
    let timer: ReturnType<typeof setTimeout> | null = null;

    async function check(attempt: number) {
      try {
        const res = await fetch(
          `/api/pay/verify?reference=${encodeURIComponent(reference)}`,
          { cache: "no-store" },
        );
        const data = await res.json().catch(() => null);
        if (cancelled) return;
        if (!res.ok) {
          setError(data?.error?.message ?? "Could not verify payment");
          return;
        }
        setResult(data as VerifyResponse);
        setPolls(attempt);
        if (data.status === "pending" && attempt < 12) {
          timer = setTimeout(() => check(attempt + 1), 3000);
        }
      } catch {
        if (!cancelled) setError("Network error while checking payment status");
      }
    }

    check(1);
    return () => {
      cancelled = true;
      if (timer) clearTimeout(timer);
    };
  }, [reference]);

  if (!reference) {
    return (
      <div className="space-y-3 rounded-xl border border-border bg-card p-6 text-center">
        <p className="text-sm text-muted-foreground">Missing payment reference.</p>
        <Button asChild variant="secondary" size="sm">
          <Link href="/feed">Back to feed</Link>
        </Button>
      </div>
    );
  }

  if (error) {
    return (
      <div className="space-y-3 rounded-xl border border-border bg-card p-6 text-center">
        <XCircle className="mx-auto size-10 text-destructive" />
        <h1 className="text-lg font-semibold">Verification failed</h1>
        <p className="text-sm text-muted-foreground">{error}</p>
        <Button asChild variant="secondary" size="sm">
          <Link href="/feed">Back to feed</Link>
        </Button>
      </div>
    );
  }

  if (!result || result.status === "pending") {
    return (
      <div className="space-y-3 rounded-xl border border-border bg-card p-6 text-center">
        <Clock className="mx-auto size-10 text-warning" />
        <h1 className="text-lg font-semibold">Confirming your payment...</h1>
        <p className="text-sm text-muted-foreground">
          {polls >= 4
            ? "Bank transfers can take a minute to settle. We will unlock access automatically as soon as Paystack confirms."
            : "Checking status with Paystack."}
        </p>
        <p className="text-xs text-muted-foreground">Ref: {reference}</p>
      </div>
    );
  }

  if (result.status === "success") {
    const dest =
      result.type === "unlock" && result.postId
        ? `/post/${result.postId}`
        : result.creatorUsername
          ? `/@${result.creatorUsername}`
          : "/feed";

    return (
      <div className="space-y-4 rounded-xl border border-border bg-card p-6 text-center">
        <CheckCircle2 className="mx-auto size-10 text-success" />
        <h1 className="text-lg font-semibold">Payment confirmed</h1>
        <p className="text-sm text-muted-foreground">
          Your {formatNaira(result.grossKobo)} {result.type} succeeded.
        </p>
        <Button asChild>
          <Link href={dest}>
            {result.type === "unlock" ? "View unlocked post" : "Continue"}
          </Link>
        </Button>
      </div>
    );
  }

  return (
    <div className="space-y-4 rounded-xl border border-border bg-card p-6 text-center">
      <XCircle className="mx-auto size-10 text-destructive" />
      <h1 className="text-lg font-semibold">Payment did not complete</h1>
      <p className="text-sm text-muted-foreground">
        No charge was confirmed for reference {reference}.
      </p>
      <Button asChild variant="secondary">
        <Link href="/feed">Back to feed</Link>
      </Button>
    </div>
  );
}
