"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";

export type AdminReportRow = {
  id: string;
  reason: string;
  details: string;
  status: string;
  post_id: string | null;
  target_user_id: string | null;
  created_at: string;
};

export function AdminReportsClient({ reports }: { reports: AdminReportRow[] }) {
  const router = useRouter();
  const [busyId, setBusyId] = useState<string | null>(null);

  async function resolve(id: string, action: "hide" | "dismiss") {
    setBusyId(id);
    try {
      const res = await fetch(`/api/admin/reports/${id}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action }),
      });
      const data = await res.json().catch(() => null);
      if (!res.ok) {
        toast.error(data?.error?.message ?? "Action failed");
        return;
      }
      toast.success(action === "hide" ? "Post hidden" : "Report dismissed");
      router.refresh();
    } finally {
      setBusyId(null);
    }
  }

  if (reports.length === 0) {
    return (
      <div className="rounded-xl border border-border bg-card p-8 text-center text-sm text-muted-foreground">
        No reports in the queue.
      </div>
    );
  }

  return (
    <ul className="space-y-3">
      {reports.map((r) => (
        <li
          key={r.id}
          className="space-y-2 rounded-xl border border-border bg-card p-4 text-xs"
        >
          <div className="flex items-center justify-between">
            <span className="font-semibold">{r.reason}</span>
            <span className="capitalize text-muted-foreground">{r.status}</span>
          </div>
          {r.details && <p className="text-muted-foreground">{r.details}</p>}
          {r.post_id && (
            <Link
              href={`/post/${r.post_id}`}
              className="inline-block text-brand hover:underline"
            >
              Inspect post
            </Link>
          )}
          {r.status === "open" && (
            <div className="flex gap-2 pt-1">
              {r.post_id && (
                <Button
                  type="button"
                  size="xs"
                  variant="destructive"
                  disabled={busyId === r.id}
                  onClick={() => resolve(r.id, "hide")}
                >
                  Hide post
                </Button>
              )}
              <Button
                type="button"
                size="xs"
                variant="secondary"
                disabled={busyId === r.id}
                onClick={() => resolve(r.id, "dismiss")}
              >
                Dismiss
              </Button>
            </div>
          )}
        </li>
      ))}
    </ul>
  );
}
