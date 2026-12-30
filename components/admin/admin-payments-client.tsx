"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { formatNaira } from "@/lib/payments/fees";
import { Button } from "@/components/ui/button";

export type AdminTxRow = {
  id: string;
  reference: string;
  type: string;
  status: string;
  gross_kobo: number;
  platform_fee_kobo: number;
  net_kobo: number;
  created_at: string;
};

export type WebhookErrorRow = {
  id: string;
  event_key: string;
  event_type: string;
  error_message: string | null;
  created_at: string;
};

export function AdminPaymentsClient({
  transactions,
  webhookErrors,
}: {
  transactions: AdminTxRow[];
  webhookErrors: WebhookErrorRow[];
}) {
  const router = useRouter();
  const [busyRef, setBusyRef] = useState<string | null>(null);

  async function onRefund(reference: string) {
    setBusyRef(reference);
    try {
      const res = await fetch("/api/admin/refunds", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ reference }),
      });
      const data = await res.json().catch(() => null);
      if (!res.ok) {
        toast.error(data?.error?.message ?? "Refund failed");
        return;
      }
      toast.success("Transaction refunded and access revoked");
      router.refresh();
    } finally {
      setBusyRef(null);
    }
  }

  return (
    <div className="space-y-6">
      <section className="overflow-x-auto rounded-xl border border-border bg-card p-4">
        <h2 className="mb-3 text-sm font-semibold">Recent transactions</h2>
        {transactions.length === 0 ? (
          <p className="text-xs text-muted-foreground">No transactions yet.</p>
        ) : (
          <table className="w-full text-left text-xs">
            <thead className="border-b border-border text-muted-foreground">
              <tr>
                <th className="py-2 pr-3">Ref</th>
                <th className="py-2 pr-3">Type</th>
                <th className="py-2 pr-3">Status</th>
                <th className="py-2 pr-3">Gross</th>
                <th className="py-2 pr-3">Fee</th>
                <th className="py-2">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {transactions.map((t) => (
                <tr key={t.id}>
                  <td className="py-2 pr-3 font-mono">{t.reference.slice(0, 14)}</td>
                  <td className="py-2 pr-3 capitalize">{t.type}</td>
                  <td className="py-2 pr-3 capitalize">{t.status}</td>
                  <td className="py-2 pr-3">{formatNaira(t.gross_kobo)}</td>
                  <td className="py-2 pr-3">{formatNaira(t.platform_fee_kobo)}</td>
                  <td className="py-2">
                    {t.status === "success" && (
                      <Button
                        type="button"
                        size="xs"
                        variant="destructive"
                        disabled={busyRef === t.reference}
                        onClick={() => onRefund(t.reference)}
                      >
                        Refund
                      </Button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </section>

      <section className="space-y-2 rounded-xl border border-border bg-card p-4">
        <h2 className="text-sm font-semibold">Webhook errors</h2>
        {webhookErrors.length === 0 ? (
          <p className="text-xs text-muted-foreground">No failed webhooks.</p>
        ) : (
          <ul className="space-y-2 text-xs">
            {webhookErrors.map((w) => (
              <li key={w.id} className="rounded border border-destructive/30 p-2">
                <p className="font-mono">{w.event_key}</p>
                <p className="text-destructive">{w.error_message}</p>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
