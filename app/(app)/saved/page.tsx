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
    <div className="space-y-4">
      <h1 className="text-2xl font-bold">Saved posts</h1>
      {posts.length === 0 ? (
        <div className="space-y-2 rounded-xl border border-border bg-card p-8 text-center">
          <p className="text-sm text-muted-foreground">
            You haven&apos;t saved any posts yet.
          </p>
          <Link href="/feed" className="text-sm text-brand hover:underline">
            Browse feed
          </Link>
        </div>
      ) : (
        <div className="space-y-4">
          {posts.map((post) => (
            <PostCard key={post.id} post={post} />
          ))}
        </div>
      )}
    </div>
  );
}
