"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { calculateFees, formatNaira } from "@/lib/payments/fees";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

export function UnlockPostButton({
  postId,
  priceKobo,
}: {
  postId: string;
  priceKobo: number;
}) {
  const [busy, setBusy] = useState(false);
  const fees = calculateFees(priceKobo);

  async function onUnlock() {
    if (busy) return;
    setBusy(true);
    try {
      const res = await fetch("/api/pay/unlock", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ postId }),
      });
      const data = await res.json().catch(() => null);
      if (!res.ok || !data?.authorizationUrl) {
        toast.error(data?.error?.message ?? "Could not start checkout");
        return;
      }
      window.location.href = data.authorizationUrl;
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-1.5">
      <Button type="button" size="sm" disabled={busy} onClick={onUnlock}>
        {busy ? "Opening Paystack..." : `Unlock for ${formatNaira(priceKobo)}`}
      </Button>
      <p className="text-[11px] text-muted-foreground">
        Creator receives {formatNaira(fees.netKobo)} · Platform fee{" "}
        {formatNaira(fees.platformFeeKobo)} (10%)
      </p>
    </div>
  );
}

export function SubscribeCreatorButton({
  creatorId,
  creatorUsername,
  priceKobo,
  activeStatus,
}: {
  creatorId: string;
  creatorUsername: string;
  priceKobo: number | null;
  activeStatus?: string | null;
}) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);

  async function onSubscribe() {
    if (busy) return;
    setBusy(true);
    try {
      const res = await fetch("/api/pay/subscribe", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ creatorId }),
      });
      const data = await res.json().catch(() => null);
      if (!res.ok || !data?.authorizationUrl) {
        toast.error(data?.error?.message ?? "Could not start subscription");
        return;
      }
      window.location.href = data.authorizationUrl;
    } finally {
      setBusy(false);
    }
  }

  async function onCancel() {
    if (busy) return;
    setBusy(true);
    try {
      const res = await fetch("/api/subscriptions/cancel", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ creatorId }),
      });
      const data = await res.json().catch(() => null);
      if (!res.ok) {
        toast.error(data?.error?.message ?? "Could not cancel renewal");
        return;
      }
      toast.success("Auto-renewal cancelled. You keep access until period end.");
      router.refresh();
    } finally {
      setBusy(false);
    }
  }

  if (activeStatus === "active") {
    return (
      <Button type="button" variant="secondary" size="sm" disabled={busy} onClick={onCancel}>
        {busy ? "Cancelling..." : "Subscribed (Cancel renewal)"}
      </Button>
    );
  }
  if (activeStatus === "non_renewing") {
    return (
      <span className="inline-block rounded-md bg-muted px-3 py-1.5 text-xs text-muted-foreground">
        Subscribed (ends at period close)
      </span>
    );
  }

  return (
    <Button type="button" size="sm" disabled={busy} onClick={onSubscribe}>
      {busy
        ? "Opening Paystack..."
        : priceKobo
          ? `Subscribe ${formatNaira(priceKobo)}/mo`
          : `Subscribe to @${creatorUsername}`}
    </Button>
  );
}

export function TipCreatorButton({
  creatorId,
  minTipKobo = 10000,
}: {
  creatorId: string;
  minTipKobo?: number;
}) {
  const [open, setOpen] = useState(false);
  const [amountNaira, setAmountNaira] = useState(
    String(Math.max(500, Math.round(minTipKobo / 100))),
  );
  const [busy, setBusy] = useState(false);

  const parsedNaira = Number(amountNaira);
  const validKobo =
    Number.isInteger(parsedNaira) && parsedNaira * 100 >= minTipKobo
      ? parsedNaira * 100
      : null;
  const fees = validKobo ? calculateFees(validKobo) : null;

  async function onSendTip(e: React.FormEvent) {
    e.preventDefault();
    if (!validKobo || busy) return;
    setBusy(true);
    try {
      const res = await fetch("/api/pay/tip", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ creatorId, amountKobo: validKobo }),
      });
      const data = await res.json().catch(() => null);
      if (!res.ok || !data?.authorizationUrl) {
        toast.error(data?.error?.message ?? "Could not start tip");
        return;
      }
      window.location.href = data.authorizationUrl;
    } finally {
      setBusy(false);
    }
  }

  if (!open) {
    return (
      <Button type="button" variant="outline" size="sm" onClick={() => setOpen(true)}>
        Tip
      </Button>
    );
  }

  return (
    <form
      onSubmit={onSendTip}
      className="flex flex-wrap items-center gap-2 rounded-lg border border-border bg-card p-2.5"
    >
      <Input
        type="number"
        inputMode="numeric"
        min={Math.round(minTipKobo / 100)}
        step={100}
        value={amountNaira}
        onChange={(e) => setAmountNaira(e.target.value)}
        className="h-8 w-28"
        aria-label="Tip amount in Naira"
      />
      <Button type="submit" size="sm" disabled={busy || !validKobo}>
        {busy ? "Redirecting..." : "Send tip"}
      </Button>
      <Button type="button" variant="ghost" size="sm" onClick={() => setOpen(false)}>
        Cancel
      </Button>
      {fees && (
        <p className="w-full text-[11px] text-muted-foreground">
          Creator gets {formatNaira(fees.netKobo)} · Platform fee{" "}
          {formatNaira(fees.platformFeeKobo)} (10%)
        </p>
      )}
    </form>
  );
}
