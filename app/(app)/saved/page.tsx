import Link from "next/link";
import { requireUser } from "@/lib/auth/guards";
import { createClient } from "@/lib/supabase/server";
import { hydrateFeedPosts } from "@/lib/feed";
import { PostCard } from "@/components/post/post-card";

type SavedPostRow = {
  id: string;
  author_id: string;
  teaser: string | null;
  visibility: "public" | "subscribers" | "paid";
  price_kobo: number | null;
  category: string | null;
  like_count: number;
  comment_count: number;
  created_at: string;
};

export default async function SavedPage() {
  const { profile } = await requireUser();
  const supabase = await createClient();

  const { data: saveRows } = await supabase
    .from("saves")
    .select("post_id")
    .eq("user_id", profile.id)
    .order("created_at", { ascending: false })
    .limit(50);

  const postIds = ((saveRows ?? []) as { post_id: string }[]).map(
    (s) => s.post_id,
  );

  let rawPosts: SavedPostRow[] = [];
  if (postIds.length > 0) {
    const { data: postRows } = await supabase
      .from("posts")
      .select(
        "id, author_id, teaser, visibility, price_kobo, category, like_count, comment_count, created_at",
      )
      .eq("status", "published")
      .in("id", postIds);

    const byId = new Map(
      ((postRows ?? []) as SavedPostRow[]).map((p) => [p.id, p]),
    );
    rawPosts = postIds
      .map((id) => byId.get(id))
      .filter((p): p is SavedPostRow => !!p);
  }

  const posts = await hydrateFeedPosts(supabase, profile.id, rawPosts);

  return (
    <div>
      <header className="sticky top-0 z-30 border-b border-border bg-background/80 px-4 py-2.5 backdrop-blur-md">
        <h1 className="text-lg font-extrabold leading-tight">Bookmarks</h1>
        <p className="text-xs text-muted-foreground">@{profile.username}</p>
      </header>

      {posts.length === 0 ? (
        <div className="space-y-2 px-6 py-12 text-center">
          <h2 className="text-xl font-extrabold">Save posts for later</h2>
          <p className="text-sm text-muted-foreground">
            Bookmark posts to easily find them again.
          </p>
          <Link
            href="/feed"
            className="inline-block pt-1 text-sm text-brand hover:underline"
          >
            Browse Home
          </Link>
        </div>
      ) : (
        <div>
          {posts.map((post) => (
            <PostCard key={post.id} post={post} />
          ))}
        </div>
      )}
    </div>
  );
}
