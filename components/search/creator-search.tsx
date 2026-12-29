"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { Search } from "lucide-react";
import { POST_CATEGORIES } from "@/lib/validation/post";
import { Input } from "@/components/ui/input";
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
}: {
  initialCreators: CreatorResult[];
}) {
  const [query, setQuery] = useState("");
  const [category, setCategory] = useState("");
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
    <div className="space-y-4">
      <div className="relative">
        <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
        <Input
          type="search"
          placeholder="Search creators by name or @username..."
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          className="h-10 pl-9"
        />
      </div>

      <div className="flex gap-2 overflow-x-auto pb-1">
        <button
          type="button"
          onClick={() => setCategory("")}
          className={cn(
            "shrink-0 rounded-full border px-3 py-1 text-xs transition-colors",
            category === ""
              ? "border-brand bg-brand/15 text-brand"
              : "border-border text-muted-foreground hover:text-foreground",
          )}
        >
          All categories
        </button>
        {POST_CATEGORIES.map((c) => (
          <button
            key={c}
            type="button"
            onClick={() => setCategory(c)}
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

      {loading ? (
        <p className="text-sm text-muted-foreground">Searching...</p>
      ) : creators.length === 0 ? (
        <div className="rounded-xl border border-border bg-card p-8 text-center text-sm text-muted-foreground">
          No creators match your search.
        </div>
      ) : (
        <ul className="space-y-3">
          {creators.map((c) => (
            <li key={c.id}>
              <Link
                href={`/@${c.username}`}
                className="flex items-start gap-3 rounded-xl border border-border bg-card p-4 transition-colors hover:bg-muted"
              >
                <div
                  className="flex size-12 shrink-0 items-center justify-center rounded-full bg-muted bg-cover bg-center font-bold text-brand"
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
                    <p className="truncate font-semibold">{c.display_name}</p>
                    <span className="shrink-0 text-xs text-muted-foreground">
                      {c.follower_count} followers
                    </span>
                  </div>
                  <p className="text-xs text-muted-foreground">
                    @{c.username}
                    {c.category ? ` · ${c.category}` : ""}
                  </p>
                  {c.bio && (
                    <p className="mt-1 line-clamp-2 text-sm text-muted-foreground">
                      {c.bio}
                    </p>
                  )}
                </div>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
