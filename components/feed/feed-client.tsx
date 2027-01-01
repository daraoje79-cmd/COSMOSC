"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { toast } from "sonner";
import type { FeedPost } from "@/lib/feed";
import { POST_CATEGORIES } from "@/lib/validation/post";
import { BrandLogo } from "@/components/brand/logo";
import { PostCard } from "@/components/post/post-card";
import { QuickComposer } from "@/components/feed/quick-composer";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

type Props = {
  initialItems: FeedPost[];
  initialCursor: string | null;
  canCompose: boolean;
  displayName: string;
};

export function FeedClient({
  initialItems,
  initialCursor,
  canCompose,
  displayName,
}: Props) {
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
    <div>
      {/* Sticky X-style translucent header with underlined tabs */}
      <div className="sticky top-0 z-30 border-b border-border bg-background/80 backdrop-blur-md">
        <div className="flex items-center justify-center py-2.5 md:hidden">
          <BrandLogo size="sm" />
        </div>
        <div className="grid grid-cols-2">
          {(
            [
              { id: "following", label: "Following" },
              { id: "discover", label: "For you" },
            ] as const
          ).map((t) => {
            const active = tab === t.id;
            return (
              <button
                key={t.id}
                type="button"
                onClick={() => selectTab(t.id)}
                className="relative flex h-[52px] items-center justify-center text-[15px] transition-colors hover:bg-white/[0.06]"
              >
                <span
                  className={cn(
                    active
                      ? "font-bold text-foreground"
                      : "font-medium text-muted-foreground",
                  )}
                >
                  {t.label}
                </span>
                {active && (
                  <span className="absolute bottom-0 h-1 w-16 rounded-full bg-brand" />
                )}
              </button>
            );
          })}
        </div>
      </div>

      {/* Inline creator quick composer */}
      {canCompose && (
        <QuickComposer
          displayName={displayName}
          onPosted={() => fetchPage(tab, category, null, true)}
        />
      )}

      {/* Slim category filter strip */}
      <div className="flex gap-2 overflow-x-auto border-b border-border px-4 py-2.5">
        <button
          type="button"
          onClick={() => selectCategory("")}
          className={cn(
            "shrink-0 rounded-full px-3 py-1 text-xs font-semibold transition-colors",
            category === ""
              ? "bg-primary text-primary-foreground"
              : "bg-card text-muted-foreground hover:text-foreground",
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
              "shrink-0 rounded-full px-3 py-1 text-xs font-semibold transition-colors",
              category === c
                ? "bg-primary text-primary-foreground"
                : "bg-card text-muted-foreground hover:text-foreground",
            )}
          >
            {c}
          </button>
        ))}
      </div>

      {switching ? (
        <div className="px-4 py-12 text-center text-sm text-muted-foreground">
          Loading posts...
        </div>
      ) : items.length === 0 ? (
        <div className="space-y-3 px-6 py-12 text-center">
          <h2 className="text-xl font-extrabold">
            {tab === "following" ? "Your timeline is quiet" : "No posts yet"}
          </h2>
          <p className="text-sm text-muted-foreground">
            {tab === "following"
              ? "Follow Nigerian creators to see their latest drops here, or switch to For you."
              : "Try another category or check back soon."}
          </p>
          {tab === "following" && (
            <Button
              type="button"
              variant="brand"
              onClick={() => selectTab("discover")}
            >
              Browse For you
            </Button>
          )}
        </div>
      ) : (
        <div>
          {items.map((post) => (
            <PostCard key={post.id} post={post} />
          ))}
        </div>
      )}

      <div ref={sentinelRef} className="py-6 text-center">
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
            Show more posts
          </Button>
        )}
      </div>
    </div>
  );
}
