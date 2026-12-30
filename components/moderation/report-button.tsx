"use client";

import { useState } from "react";
import { Flag } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";

const REASONS = [
  "Spam or scam",
  "Harassment or hate",
  "Non-consensual or illegal content",
  "Copyright or impersonation",
  "Other",
];

type Props = {
  postId?: string;
  targetUserId?: string;
};

export function ReportButton({ postId, targetUserId }: Props) {
  const [open, setOpen] = useState(false);
  const [reason, setReason] = useState(REASONS[0]);
  const [details, setDetails] = useState("");
  const [submitting, setSubmitting] = useState(false);

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (submitting) return;
    setSubmitting(true);
    try {
      const res = await fetch("/api/reports", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          postId: postId ?? null,
          targetUserId: targetUserId ?? null,
          reason,
          details: details.trim(),
        }),
      });
      const data = await res.json().catch(() => null);
      if (!res.ok) {
        toast.error(data?.error?.message ?? "Could not submit report");
        return;
      }
      toast.success("Report submitted for review");
      setOpen(false);
      setDetails("");
    } finally {
      setSubmitting(false);
    }
  }

  if (!open) {
    return (
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="inline-flex items-center gap-1 text-xs text-muted-foreground hover:text-destructive"
      >
        <Flag className="size-3.5" />
        Report
      </button>
    );
  }

  return (
    <form
      onSubmit={onSubmit}
      className="space-y-3 rounded-lg border border-border bg-card p-3 text-xs"
    >
      <div className="flex items-center justify-between">
        <span className="font-semibold">Report content</span>
        <button
          type="button"
          onClick={() => setOpen(false)}
          className="text-muted-foreground hover:text-foreground"
        >
          Close
        </button>
      </div>
      <select
        value={reason}
        onChange={(e) => setReason(e.target.value)}
        className="h-8 w-full rounded-md border border-input bg-card px-2 text-xs"
      >
        {REASONS.map((r) => (
          <option key={r} value={r}>
            {r}
          </option>
        ))}
      </select>
      <textarea
        rows={2}
        maxLength={500}
        placeholder="Optional details..."
        value={details}
        onChange={(e) => setDetails(e.target.value)}
        className="w-full rounded-md border border-input bg-transparent px-2 py-1.5 text-xs"
      />
      <Button type="submit" size="xs" disabled={submitting}>
        {submitting ? "Sending..." : "Submit report"}
      </Button>
    </form>
  );
}
