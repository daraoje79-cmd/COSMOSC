import type { createClient } from "@/lib/supabase/server";
import { mediaUrl } from "@/lib/storage/urls";
import type { ViewerMedia } from "@/components/post/media-viewer";

export const FEED_PAGE_SIZE = 20;

export type FeedPost = {
  id: string;
  author: {
    id: string;
    username: string;
    displayName: string;
    avatarUrl: string | null;
  };
  visibility: "public" | "subscribers" | "paid";
  priceKobo: number | null;
  teaser: string;
  category: string | null;
  createdAt: string;
  likeCount: number;
  commentCount: number;
  unlocked: boolean;
  body: string | null;
  media: ViewerMedia[];
  liked: boolean;
  saved: boolean;
};

type SupabaseServer = Awaited<ReturnType<typeof createClient>>;

type RawPostRow = {
  id: string;
  author_id: string;
  teaser: string | null;
  visibility: "public" | "subscribers" | "paid";
  price_kobo: number | null;
  category: string | null;
  like_count: number;
  comment_count: number;
  created_at: string;
  score?: number;
};

type AuthorRow = {
  id: string;
  username: string;
  display_name: string;
  avatar_url: string | null;
  is_suspended: boolean;
};

type MediaRow = {
  id: string;
  post_id: string;
  kind: "image" | "video";
  bucket: string;
  storage_key: string;
  width: number | null;
  height: number | null;
  position: number;
};

export function encodeCursor(payload: Record<string, string | number>): string {
  return Buffer.from(JSON.stringify(payload), "utf8").toString("base64url");
}

export function decodeCursor<T>(cursor: string | undefined): T | null {
  if (!cursor) return null;
  try {
    return JSON.parse(Buffer.from(cursor, "base64url").toString("utf8")) as T;
  } catch {
    return null;
  }
}

// Hydrates post metadata with RLS-checked body/media plus viewer like/save state.
// Gated bodies and media are never returned unless RLS grants access.
export async function hydrateFeedPosts(
  supabase: SupabaseServer,
  viewerId: string | null,
  rawRows: RawPostRow[],
): Promise<FeedPost[]> {
  if (rawRows.length === 0) return [];

  const postIds = rawRows.map((p) => p.id);
  const authorIds = Array.from(new Set(rawRows.map((p) => p.author_id)));

  const [authorsRes, contentRes, mediaRes, likesRes, savesRes] =
    await Promise.all([
      supabase
        .from("profiles")
        .select("id, username, display_name, avatar_url, is_suspended")
        .in("id", authorIds),
      supabase
        .from("post_content")
        .select("post_id, body")
        .in("post_id", postIds),
      supabase
        .from("post_media")
        .select("id, post_id, kind, bucket, storage_key, width, height, position")
        .in("post_id", postIds)
        .order("position", { ascending: true }),
      viewerId
        ? supabase
            .from("likes")
            .select("post_id")
            .eq("user_id", viewerId)
            .in("post_id", postIds)
        : Promise.resolve({ data: [] }),
      viewerId
        ? supabase
            .from("saves")
            .select("post_id")
            .eq("user_id", viewerId)
            .in("post_id", postIds)
        : Promise.resolve({ data: [] }),
    ]);

  const authors = new Map<string, AuthorRow>(
    ((authorsRes.data ?? []) as AuthorRow[]).map((a) => [a.id, a]),
  );
  const bodies = new Map<string, string>(
    ((contentRes.data ?? []) as { post_id: string; body: string }[]).map((c) => [
      c.post_id,
      c.body,
    ]),
  );

  const mediaByPost = new Map<string, ViewerMedia[]>();
  for (const m of (mediaRes.data ?? []) as MediaRow[]) {
    const list = mediaByPost.get(m.post_id) ?? [];
    list.push({
      id: m.id,
      kind: m.kind,
      url: mediaUrl(m),
      width: m.width,
      height: m.height,
    });
    mediaByPost.set(m.post_id, list);
  }

  const likedSet = new Set(
    ((likesRes.data ?? []) as { post_id: string }[]).map((r) => r.post_id),
  );
  const savedSet = new Set(
    ((savesRes.data ?? []) as { post_id: string }[]).map((r) => r.post_id),
  );

  const items: FeedPost[] = [];
  for (const p of rawRows) {
    const author = authors.get(p.author_id);
    if (!author || author.is_suspended) continue;

    const unlocked = bodies.has(p.id);
    items.push({
      id: p.id,
      author: {
        id: author.id,
        username: author.username,
        displayName: author.display_name,
        avatarUrl: author.avatar_url,
      },
      visibility: p.visibility,
      priceKobo: p.price_kobo,
      teaser: p.teaser ?? "",
      category: p.category,
      createdAt: p.created_at,
      likeCount: p.like_count,
      commentCount: p.comment_count,
      unlocked,
      body: unlocked ? (bodies.get(p.id) ?? "") : null,
      media: unlocked ? (mediaByPost.get(p.id) ?? []) : [],
      liked: likedSet.has(p.id),
      saved: savedSet.has(p.id),
    });
  }

  return items;
}

export async function getFeedPage(
  supabase: SupabaseServer,
  viewerId: string,
  options: { tab: "following" | "discover"; cursor?: string; category?: string },
): Promise<{ items: FeedPost[]; nextCursor: string | null }> {
  const { data: blockRows } = await supabase
    .from("blocks")
    .select("blocked_id")
    .eq("blocker_id", viewerId);
  const blockedIds = ((blockRows ?? []) as { blocked_id: string }[]).map(
    (b) => b.blocked_id,
  );

  if (options.tab === "following") {
    const { data: followRows } = await supabase
      .from("follows")
      .select("following_id")
      .eq("follower_id", viewerId);

    const followingIds = ((followRows ?? []) as { following_id: string }[])
      .map((f) => f.following_id)
      .filter((id) => !blockedIds.includes(id));

    // Include the viewer's own posts so creators immediately see what they publish
    const authorIds = Array.from(new Set([viewerId, ...followingIds]));

    let query = supabase
      .from("posts")
      .select(
        "id, author_id, teaser, visibility, price_kobo, category, like_count, comment_count, created_at",
      )
      .eq("status", "published")
      .in("author_id", authorIds)
      .order("created_at", { ascending: false })
      .order("id", { ascending: false })
      .limit(FEED_PAGE_SIZE + 1);

    if (options.category) {
      query = query.eq("category", options.category);
    }

    const c = decodeCursor<{ createdAt: string; id: string }>(options.cursor);
    if (c?.createdAt && c?.id) {
      query = query.or(
        `created_at.lt.${c.createdAt},and(created_at.eq.${c.createdAt},id.lt.${c.id})`,
      );
    }

    const { data } = await query;
    const rows = (data ?? []) as RawPostRow[];
    const hasMore = rows.length > FEED_PAGE_SIZE;
    const slice = hasMore ? rows.slice(0, FEED_PAGE_SIZE) : rows;
    const items = await hydrateFeedPosts(supabase, viewerId, slice);
    const last = slice[slice.length - 1];
    const nextCursor =
      hasMore && last
        ? encodeCursor({ createdAt: last.created_at, id: last.id })
        : null;

    return { items, nextCursor };
  }

  // Discover feed via materialized view posts_ranked (already excludes suspended authors)
  let query = supabase
    .from("posts_ranked")
    .select(
      "id, author_id, teaser, visibility, price_kobo, category, like_count, comment_count, created_at, score",
    )
    .order("score", { ascending: false })
    .order("id", { ascending: false })
    .limit(FEED_PAGE_SIZE + 1);

  if (options.category) {
    query = query.eq("category", options.category);
  }
  if (blockedIds.length > 0) {
    query = query.not("author_id", "in", `(${blockedIds.join(",")})`);
  }

  const c = decodeCursor<{ score: number; id: string }>(options.cursor);
  if (typeof c?.score === "number" && c?.id) {
    query = query.or(
      `score.lt.${c.score},and(score.eq.${c.score},id.lt.${c.id})`,
    );
  }

  const { data } = await query;
  const rows = (data ?? []) as RawPostRow[];
  const hasMore = rows.length > FEED_PAGE_SIZE;
  const slice = hasMore ? rows.slice(0, FEED_PAGE_SIZE) : rows;
  const items = await hydrateFeedPosts(supabase, viewerId, slice);
  const last = slice[slice.length - 1];
  const nextCursor =
    hasMore && last && typeof last.score === "number"
      ? encodeCursor({ score: last.score, id: last.id })
      : null;

  return { items, nextCursor };
}
