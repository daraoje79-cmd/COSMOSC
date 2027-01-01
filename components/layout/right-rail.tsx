import Link from "next/link";
import { createClient } from "@/lib/supabase/server";
import { RightRailSearch } from "@/components/layout/right-rail-search";
import { Button } from "@/components/ui/button";

const TRENDING_CATEGORIES = [
  { name: "Music", meta: "Afrobeats & Studio Drops" },
  { name: "Comedy", meta: "Skits & Behind the Scenes" },
  { name: "Fashion", meta: "Designers & Lookbooks" },
  { name: "Podcasts", meta: "Founder & Culture Talks" },
  { name: "Sports", meta: "Match Breakdowns" },
];

type SuggestedCreator = {
  id: string;
  username: string;
  display_name: string;
  avatar_url: string | null;
  category: string | null;
};

export async function RightRail({ viewerId }: { viewerId: string | null }) {
  const supabase = await createClient();
  let query = supabase
    .from("profiles")
    .select("id, username, display_name, avatar_url, category")
    .eq("role", "creator")
    .eq("is_suspended", false)
    .order("follower_count", { ascending: false })
    .limit(4);

  if (viewerId) {
    query = query.neq("id", viewerId);
  }

  const { data } = await query;
  const creators = (data ?? []) as SuggestedCreator[];

  return (
    <aside className="sticky top-0 hidden h-screen w-[350px] shrink-0 overflow-y-auto py-3 pl-7 lg:block">
      <div className="space-y-4">
        <RightRailSearch />

        {!viewerId && (
          <section className="space-y-3 rounded-2xl border border-border p-4">
            <h2 className="text-lg font-extrabold">New to COSMOSC?</h2>
            <p className="text-xs leading-relaxed text-muted-foreground">
              Sign up to follow Nigerian creators, unlock exclusive drops, and
              support your favourites directly in Naira.
            </p>
            <div className="flex flex-col gap-2">
              <Button asChild className="w-full">
                <Link href="/signup">Create account</Link>
              </Button>
              <Button asChild variant="outline" className="w-full">
                <Link href="/login">Log in</Link>
              </Button>
            </div>
          </section>
        )}

        <section className="overflow-hidden rounded-2xl border border-border">
          <h2 className="px-4 pb-2 pt-3 text-lg font-extrabold">
            Explore categories
          </h2>
          <ul>
            {TRENDING_CATEGORIES.map((cat) => (
              <li key={cat.name}>
                <Link
                  href={`/search?category=${encodeURIComponent(cat.name)}`}
                  className="block px-4 py-3 transition-colors hover:bg-white/[0.03]"
                >
                  <p className="text-xs text-muted-foreground">{cat.meta}</p>
                  <p className="text-sm font-bold text-foreground">{cat.name}</p>
                </Link>
              </li>
            ))}
          </ul>
          <Link
            href="/search"
            className="block px-4 py-3 text-sm text-brand transition-colors hover:bg-white/[0.03]"
          >
            Show more
          </Link>
        </section>

        {creators.length > 0 && (
          <section className="overflow-hidden rounded-2xl border border-border">
            <h2 className="px-4 pb-2 pt-3 text-lg font-extrabold">
              Who to follow
            </h2>
            <ul>
              {creators.map((c) => (
                <li key={c.id}>
                  <Link
                    href={`/@${c.username}`}
                    className="flex items-center justify-between gap-3 px-4 py-3 transition-colors hover:bg-white/[0.03]"
                  >
                    <div className="flex min-w-0 items-center gap-3">
                      <div
                        className="flex size-10 shrink-0 items-center justify-center rounded-full bg-card bg-cover bg-center text-sm font-bold text-brand"
                        style={
                          c.avatar_url
                            ? { backgroundImage: `url(${c.avatar_url})` }
                            : undefined
                        }
                      >
                        {!c.avatar_url &&
                          c.display_name.charAt(0).toUpperCase()}
                      </div>
                      <div className="min-w-0">
                        <p className="truncate text-sm font-bold leading-tight text-foreground">
                          {c.display_name}
                        </p>
                        <p className="truncate text-xs text-muted-foreground">
                          @{c.username}
                        </p>
                      </div>
                    </div>
                    <span className="shrink-0 rounded-full bg-primary px-3.5 py-1.5 text-xs font-bold text-primary-foreground">
                      View
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
            <Link
              href="/search"
              className="block px-4 py-3 text-sm text-brand transition-colors hover:bg-white/[0.03]"
            >
              Show more
            </Link>
          </section>
        )}

        <footer className="flex flex-wrap gap-x-3 gap-y-1 px-4 pb-6 text-xs text-muted-foreground">
          <Link href="/legal/terms" className="hover:underline">
            Terms of Service
          </Link>
          <Link href="/legal/privacy" className="hover:underline">
            Privacy Policy
          </Link>
          <Link href="/legal/content-policy" className="hover:underline">
            Content Policy
          </Link>
          <span>© {new Date().getFullYear()} COSMOSC</span>
        </footer>
      </div>
    </aside>
  );
}
