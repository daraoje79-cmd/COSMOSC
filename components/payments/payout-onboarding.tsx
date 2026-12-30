"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { CheckCircle2, AlertCircle } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

type Bank = { name: string; code: string };

type Props = {
  initial: {
    payoutVerified: boolean;
    bankCode: string | null;
    accountLast4: string | null;
    accountName: string | null;
    subscriptionPriceKobo: number | null;
    tipsEnabled: boolean;
    minTipKobo: number;
  };
};

export function PayoutOnboardingClient({ initial }: Props) {
  const router = useRouter();
  const [banks, setBanks] = useState<Bank[]>([]);
  const [configured, setConfigured] = useState<boolean | null>(null);
  const [bankCode, setBankCode] = useState(initial.bankCode ?? "");
  const [accountNumber, setAccountNumber] = useState("");
  const [verifying, setVerifying] = useState(false);

  const [subPriceNaira, setSubPriceNaira] = useState(
    initial.subscriptionPriceKobo
      ? String(Math.round(initial.subscriptionPriceKobo / 100))
      : "",
  );
  const [tipsEnabled, setTipsEnabled] = useState(initial.tipsEnabled);
  const [minTipNaira, setMinTipNaira] = useState(
    String(Math.round((initial.minTipKobo || 10000) / 100)),
  );
  const [savingPricing, setSavingPricing] = useState(false);

  useEffect(() => {
    fetch("/api/creators/banks")
      .then((r) => r.json())
      .then((data) => {
        setConfigured(Boolean(data.configured));
        setBanks((data.banks ?? []) as Bank[]);
      })
      .catch(() => setConfigured(false));
  }, []);

  async function onVerifyBank(e: React.FormEvent) {
    e.preventDefault();
    if (verifying) return;
    setVerifying(true);
    try {
      const res = await fetch("/api/creators/onboarding/bank", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ bankCode, accountNumber }),
      });
      const data = await res.json().catch(() => null);
      if (!res.ok) {
        toast.error(data?.error?.message ?? "Could not verify bank account");
        return;
      }
      toast.success(`Payout account verified: ${data.accountName}`);
      setAccountNumber("");
      router.refresh();
    } finally {
      setVerifying(false);
    }
  }

  async function onSavePricing(e: React.FormEvent) {
    e.preventDefault();
    if (savingPricing) return;

    let subscriptionPriceKobo: number | null = null;
    if (subPriceNaira.trim() !== "") {
      const n = Number(subPriceNaira);
      if (!Number.isInteger(n) || n < 100) {
        toast.error("Subscription price must be at least ₦100");
        return;
      }
      subscriptionPriceKobo = n * 100;
    }

    const minTip = Number(minTipNaira);
    if (!Number.isInteger(minTip) || minTip < 100) {
      toast.error("Minimum tip must be at least ₦100");
      return;
    }

    setSavingPricing(true);
    try {
      const res = await fetch("/api/creators/pricing", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          subscriptionPriceKobo,
          tipsEnabled,
          minTipKobo: minTip * 100,
        }),
      });
      const data = await res.json().catch(() => null);
      if (!res.ok) {
        toast.error(data?.error?.message ?? "Could not save pricing");
        return;
      }
      toast.success("Pricing saved");
      router.refresh();
    } finally {
      setSavingPricing(false);
    }
  }

  return (
    <div className="space-y-6">
      <section className="space-y-4 rounded-xl border border-border bg-card p-6">
        <div className="flex items-center justify-between gap-2">
          <h2 className="text-base font-semibold">Bank payout account</h2>
          {initial.payoutVerified ? (
            <span className="inline-flex items-center gap-1 rounded-full bg-success/15 px-2.5 py-0.5 text-xs font-medium text-success">
              <CheckCircle2 className="size-3.5" />
              Verified
            </span>
          ) : (
            <span className="inline-flex items-center gap-1 rounded-full bg-warning/15 px-2.5 py-0.5 text-xs font-medium text-warning">
              <AlertCircle className="size-3.5" />
              Not verified
            </span>
          )}
        </div>

        {initial.payoutVerified && initial.accountName && (
          <div className="rounded-lg border border-border bg-muted/40 p-3 text-sm">
            <p className="font-medium">{initial.accountName}</p>
            <p className="text-xs text-muted-foreground">
              Account ending in ****{initial.accountLast4} · Direct settlement via Paystack subaccount
            </p>
          </div>
        )}

        {configured === false && (
          <div className="rounded-lg border border-warning/40 bg-warning/10 p-3 text-xs text-warning">
            Paystack API keys are not configured in this environment yet. Once{" "}
            <code>PAYSTACK_SECRET_KEY</code> is set, Nigerian banks will load here automatically.
          </div>
        )}

        <form onSubmit={onVerifyBank} className="space-y-4">
          <div className="space-y-2">
            <Label htmlFor="bankCode">Nigerian bank</Label>
            <select
              id="bankCode"
              value={bankCode}
              onChange={(e) => setBankCode(e.target.value)}
              disabled={verifying || !configured}
              className="h-9 w-full rounded-md border border-input bg-card px-3 text-sm"
            >
              <option value="">Select your bank</option>
              {banks.map((b) => (
                <option key={b.code} value={b.code}>
                  {b.name}
                </option>
              ))}
            </select>
          </div>

          <div className="space-y-2">
            <Label htmlFor="accountNumber">10-digit NUBAN account number</Label>
            <Input
              id="accountNumber"
              inputMode="numeric"
              maxLength={10}
              placeholder="0123456789"
              value={accountNumber}
              onChange={(e) => setAccountNumber(e.target.value.replace(/\D/g, ""))}
              disabled={verifying || !configured}
            />
            <p className="text-xs text-muted-foreground">
              We store only your Paystack subaccount code, bank code, account name, and last 4 digits.
            </p>
          </div>

          <Button
            type="submit"
            disabled={verifying || !configured || !bankCode || accountNumber.length !== 10}
          >
            {verifying ? "Verifying with Paystack..." : "Verify & connect bank"}
          </Button>
        </form>
      </section>

      <section className="space-y-4 rounded-xl border border-border bg-card p-6">
        <h2 className="text-base font-semibold">Monetization pricing</h2>
        <form onSubmit={onSavePricing} className="space-y-4">
          <div className="space-y-2">
            <Label htmlFor="subPrice">Monthly subscription price (₦, leave blank to disable)</Label>
            <Input
              id="subPrice"
              type="number"
              inputMode="numeric"
              min={100}
              step={1}
              placeholder="2000"
              value={subPriceNaira}
              onChange={(e) => setSubPriceNaira(e.target.value)}
              disabled={savingPricing}
            />
          </div>

          <div className="flex items-center gap-2">
            <input
              id="tipsEnabled"
              type="checkbox"
              checked={tipsEnabled}
              onChange={(e) => setTipsEnabled(e.target.checked)}
              className="size-4 accent-brand"
            />
            <Label htmlFor="tipsEnabled">Allow fans to send tips</Label>
          </div>

          <div className="space-y-2">
            <Label htmlFor="minTip">Minimum tip amount (₦, min 100)</Label>
            <Input
              id="minTip"
              type="number"
              inputMode="numeric"
              min={100}
              step={1}
              value={minTipNaira}
              onChange={(e) => setMinTipNaira(e.target.value)}
              disabled={savingPricing}
            />
          </div>

          <Button type="submit" disabled={savingPricing}>
            {savingPricing ? "Saving..." : "Save pricing"}
          </Button>
        </form>
      </section>
    </div>
  );
}
