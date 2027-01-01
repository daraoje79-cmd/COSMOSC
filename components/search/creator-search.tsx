"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { Search } from "lucide-react";
import { POST_CATEGORIES } from "@/lib/validation/post";
import { cn } from "@/lib/utils";

export type CreatorResult = {
  id: string;
  username: string;
  display_name: string;
  bio: string;
  avatar_url: string | null;
  category: string | null;
  follower_count: number;
};

export function CreatorSearch({
  initialCreators,
  initialQuery = "",
  initialCategory = "",
}: {
  initialCreators: CreatorResult[];
  initialQuery?: string;
  initialCategory?: string;
}) {
  const [query, setQuery] = useState(initialQuery);
  const [category, setCategory] = useState(initialCategory);
  const [creators, setCreators] = useState<CreatorResult[]>(initialCreators);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    const controller = new AbortController();
    const timer = setTimeout(async () => {
      setLoading(true);
      try {
        const params = new URLSearchParams();
        if (query.trim()) params.set("q", query.trim());
        if (category) params.set("category", category);

        const res = await fetch(`/api/search/creators?${params.toString()}`, {
          signal: controller.signal,
        });
        if (!res.ok) return;
        const data = await res.json();
        setCreators((data.creators ?? []) as CreatorResult[]);
      } catch (err) {
        if (err instanceof Error && err.name === "AbortError") return;
      } finally {
        setLoading(false);
      }
    }, 200);

    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [query, category]);

  return (
    <div>
      {/* Sticky X-style Explore search header */}
      <div className="sticky top-0 z-30 border-b border-border bg-background/80 px-4 py-2.5 backdrop-blur-md">
        <div className="relative">
          <Search
            aria-hidden="true"
            className="pointer-events-none absolute left-4 top-1/2 size-4 -translate-y-1/2 text-muted-foreground"
          />
          <input
            type="search"
            placeholder="Search creators by name or @username"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            className="h-10 w-full rounded-full border border-transparent bg-card pl-11 pr-4 text-sm text-foreground placeholder:text-muted-foreground outline-none transition-colors focus:border-brand focus:bg-background"
          />
        </div>
      </div>

      {/* Category pill strip */}
      <div className="flex gap-2 overflow-x-auto border-b border-border px-4 py-2.5">
        <button
          type="button"
          onClick={() => setCategory("")}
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
            onClick={() => setCategory(c)}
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

      {loading ? (
        <p className="px-4 py-10 text-center text-sm text-muted-foreground">
          Searching...
        </p>
      ) : creators.length === 0 ? (
        <div className="px-6 py-12 text-center text-sm text-muted-foreground">
          No creators match your search.
        </div>
      ) : (
        <ul className="divide-y divide-border">
          {creators.map((c) => (
            <li key={c.id}>
              <Link
                href={`/@${c.username}`}
                className="flex items-start gap-3 px-4 py-3.5 transition-colors hover:bg-white/[0.03]"
              >
                <div
                  className="flex size-11 shrink-0 items-center justify-center rounded-full bg-card bg-cover bg-center text-sm font-bold text-brand"
                  style={
                    c.avatar_url
                      ? { backgroundImage: `url(${c.avatar_url})` }
                      : undefined
                  }
                >
                  {!c.avatar_url && c.display_name.charAt(0).toUpperCase()}
                </div>
                <div className="min-w-0 flex-1">
                  <div className="flex items-center justify-between gap-2">
                    <div className="min-w-0">
                      <p className="truncate text-[15px] font-bold leading-tight">
                        {c.display_name}
                      </p>
                      <p className="truncate text-sm text-muted-foreground">
                        @{c.username}
                        {c.category ? ` · ${c.category}` : ""}
                      </p>
                    </div>
                    <span className="shrink-0 rounded-full bg-primary px-3.5 py-1 text-xs font-bold text-primary-foreground">
                      View
                    </span>
                  </div>
                  {c.bio && (
                    <p className="mt-1 line-clamp-2 text-sm text-foreground/90">
                      {c.bio}
                    </p>
                  )}
                  <p className="mt-1 text-xs text-muted-foreground">
                    {c.follower_count} followers
                  </p>
                </div>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
