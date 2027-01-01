"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ImagePlus, Lock } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";

type Props = {
  displayName: string;
  onPosted?: () => void;
};

// X-style inline quick composer at the top of the Home timeline for creators.
// Links to /compose for media uploads, paid pricing, and drafts.
export function QuickComposer({ displayName, onPosted }: Props) {
  const router = useRouter();
  const [body, setBody] = useState("");
  const [posting, setPosting] = useState(false);

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    const trimmed = body.trim();
    if (!trimmed || posting) return;

    setPosting(true);
    try {
      const res = await fetch("/api/posts", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          body: trimmed,
          teaser: "",
          visibility: "public",
          priceKobo: null,
          category: null,
          media: [],
        }),
      });
      const data = await res.json().catch(() => null);
      if (!res.ok) {
        toast.error(data?.error?.message ?? "Could not publish post");
        return;
      }
      setBody("");
      toast.success("Post published");
      onPosted?.();
      router.refresh();
    } finally {
      setPosting(false);
    }
  }

  return (
    <form
      onSubmit={onSubmit}
      className="flex gap-3 border-b border-border px-4 py-3"
    >
      <div className="mt-1 flex size-10 shrink-0 items-center justify-center rounded-full bg-card text-sm font-bold text-brand">
        {displayName.charAt(0).toUpperCase()}
      </div>
      <div className="min-w-0 flex-1 space-y-3">
        <textarea
          rows={2}
          maxLength={2000}
          placeholder="What is happening?"
          value={body}
          onChange={(e) => setBody(e.target.value)}
          disabled={posting}
          className="w-full resize-none bg-transparent py-2 text-lg text-foreground placeholder:text-muted-foreground outline-none"
        />
        <div className="flex items-center justify-between border-t border-border pt-2.5">
          <div className="flex items-center gap-1">
            <Link
              href="/compose"
              title="Add photos or video"
              className="inline-flex size-9 items-center justify-center rounded-full text-brand transition-colors hover:bg-brand/10"
            >
              <ImagePlus className="size-5" />
            </Link>
            <Link
              href="/compose"
              title="Create subscriber or paid post"
              className="inline-flex items-center gap-1 rounded-full px-3 py-1.5 text-xs font-semibold text-brand transition-colors hover:bg-brand/10"
            >
              <Lock className="size-3.5" />
              Gated post
            </Link>
          </div>
          <Button
            type="submit"
            variant="brand"
            size="sm"
            disabled={posting || !body.trim()}
          >
            {posting ? "Posting..." : "Post"}
          </Button>
        </div>
      </div>
    </form>
  );
}
