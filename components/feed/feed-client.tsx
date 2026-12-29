"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { toast } from "sonner";
import type { FeedPost } from "@/lib/feed";
import { POST_CATEGORIES } from "@/lib/validation/post";
import { PostCard } from "@/components/post/post-card";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

type Props = {
  initialItems: FeedPost[];
  initialCursor: string | null;
};

export function FeedClient({ initialItems, initialCursor }: Props) {
  const [tab, setTab] = useState<"following" | "discover">("following");
  const [category, setCategory] = useState<string>("");
  const [items, setItems] = useState<FeedPost[]>(initialItems);
  const [cursor, setCursor] = useState<string | null>(initialCursor);
  const [loading, setLoading] = useState(false);
  const [switching, setSwitching] = useState(false);
  const sentinelRef = useRef<HTMLDivElement>(null);

  const fetchPage = useCallback(
    async (
      nextTab: "following" | "discover",
      nextCategory: string,
      nextCursor: string | null,
      replace: boolean,
    ) => {
      if (replace) setSwitching(true);
      else setLoading(true);

      try {
        const params = new URLSearchParams({ tab: nextTab });
        if (nextCategory) params.set("category", nextCategory);
        if (nextCursor) params.set("cursor", nextCursor);

        const res = await fetch(`/api/feed?${params.toString()}`);
        const data = await res.json().catch(() => null);
        if (!res.ok || !data) {
          throw new Error(data?.error?.message ?? "Could not load feed");
        }
        const incoming = (data.items ?? []) as FeedPost[];
        setItems((prev) => {
          if (replace) return incoming;
          const seen = new Set(prev.map((p) => p.id));
          return [...prev, ...incoming.filter((p) => !seen.has(p.id))];
        });
        setCursor((data.nextCursor as string | null) ?? null);
      } catch (err) {
        toast.error(err instanceof Error ? err.message : "Could not load feed");
      } finally {
        setLoading(false);
        setSwitching(false);
      }
    },
    [],
  );

  function selectTab(nextTab: "following" | "discover") {
    if (nextTab === tab) return;
    setTab(nextTab);
    fetchPage(nextTab, category, null, true);
  }

  function selectCategory(nextCat: string) {
    if (nextCat === category) return;
    setCategory(nextCat);
    fetchPage(tab, nextCat, null, true);
  }

  // Infinite scroll trigger
  useEffect(() => {
    const el = sentinelRef.current;
    if (!el || !cursor || loading || switching) return;

    const observer = new IntersectionObserver(
      (entries) => {
        if (entries[0]?.isIntersecting) {
          fetchPage(tab, category, cursor, false);
        }
      },
      { rootMargin: "240px" },
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, [tab, category, cursor, loading, switching, fetchPage]);

  return (
    <div className="space-y-4">
      <div className="flex items-center gap-2 border-b border-border pb-2">
        {(["following", "discover"] as const).map((t) => (
          <button
            key={t}
            type="button"
            onClick={() => selectTab(t)}
            className={cn(
              "rounded-lg px-4 py-1.5 text-sm font-medium capitalize transition-colors",
              tab === t
                ? "bg-muted text-brand"
                : "text-muted-foreground hover:text-foreground",
            )}
          >
            {t}
          </button>
        ))}
      </div>

      <div className="flex gap-2 overflow-x-auto pb-1">
        <button
          type="button"
          onClick={() => selectCategory("")}
          className={cn(
            "shrink-0 rounded-full border px-3 py-1 text-xs transition-colors",
            category === ""
              ? "border-brand bg-brand/15 text-brand"
              : "border-border text-muted-foreground hover:text-foreground",
          )}
        >
          All
        </button>
        {POST_CATEGORIES.map((c) => (
          <button
            key={c}
            type="button"
            onClick={() => selectCategory(c)}
            className={cn(
              "shrink-0 rounded-full border px-3 py-1 text-xs transition-colors",
              category === c
                ? "border-brand bg-brand/15 text-brand"
                : "border-border text-muted-foreground hover:text-foreground",
            )}
          >
            {c}
          </button>
        ))}
      </div>

      {switching ? (
        <div className="rounded-xl border border-border bg-card p-8 text-center text-sm text-muted-foreground">
          Loading posts...
        </div>
      ) : items.length === 0 ? (
        <div className="space-y-3 rounded-xl border border-border bg-card p-8 text-center">
          <p className="text-sm text-muted-foreground">
            {tab === "following"
              ? "No posts from people you follow yet."
              : "No posts found in this category yet."}
          </p>
          {tab === "following" && (
            <Button
              type="button"
              size="sm"
              variant="secondary"
              onClick={() => selectTab("discover")}
            >
              Explore Discover
            </Button>
          )}
        </div>
      ) : (
        <div className="space-y-4">
          {items.map((post) => (
            <PostCard key={post.id} post={post} />
          ))}
        </div>
      )}

      <div ref={sentinelRef} className="py-2 text-center">
        {loading && (
          <p className="text-xs text-muted-foreground">Loading more...</p>
        )}
        {!loading && cursor && (
          <Button
            type="button"
            variant="ghost"
            size="sm"
            onClick={() => fetchPage(tab, category, cursor, false)}
          >
            Load more
          </Button>
        )}
      </div>
    </div>
  );
}
