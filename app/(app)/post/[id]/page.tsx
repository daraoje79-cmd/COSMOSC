import type { Metadata } from "next";
import { cache } from "react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { mediaUrl } from "@/lib/storage/urls";
import { MediaViewer, type ViewerMedia } from "@/components/post/media-viewer";
import { PostOwnerActions } from "@/components/post/post-owner-actions";
import { PostActions } from "@/components/post/post-actions";
import {
  SubscribeCreatorButton,
  UnlockPostButton,
} from "@/components/payments/pay-buttons";
import {
  CommentsSection,
  type CommentItem,
} from "@/components/post/comments-section";
import { ViewTracker } from "@/components/post/view-tracker";
import { ReportButton } from "@/components/moderation/report-button";

type Props = { params: Promise<{ id: string }> };

type PostRow = {
  id: string;
  author_id: string;
  teaser: string | null;
  visibility: "public" | "subscribers" | "paid";
  price_kobo: number | null;
  category: string | null;
  like_count: number;
  comment_count: number;
  created_at: string;
  author: {
    username: string;
    display_name: string;
    avatar_url: string | null;
    is_suspended: boolean;
  } | null;
};

type MediaRow = {
  id: string;
  kind: "image" | "video";
  bucket: string;
  storage_key: string;
  width: number | null;
  height: number | null;
};

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

const getPost = cache(async (id: string) => {
  if (!UUID.test(id)) return null;
  const supabase = await createClient();

  const { data } = await supabase
    .from("posts")
    .select(
      "id, author_id, teaser, visibility, price_kobo, category, like_count, comment_count, created_at, author:profiles!author_id(username, display_name, avatar_url, is_suspended)",
    )
    .eq("id", id)
    .eq("status", "published")
    .maybeSingle();
  const post = data as PostRow | null;
  if (!post || !post.author || post.author.is_suspended) return null;

  const {
    data: { user },
  } = await supabase.auth.getUser();
  const isOwner = user?.id === post.author_id;

  // RLS returns content, media, and comments only when the viewer has access
  const [contentRes, mediaRes, commentsRes, likeRes, saveRes] =
    await Promise.all([
      supabase
        .from("post_content")
        .select("body")
        .eq("post_id", id)
        .maybeSingle(),
      supabase
        .from("post_media")
        .select("id, kind, bucket, storage_key, width, height")
        .eq("post_id", id)
        .order("position"),
      supabase
        .from("comments")
        .select(
          "id, post_id, parent_id, body, created_at, author_id, author:profiles!author_id(username, display_name, avatar_url)",
        )
        .eq("post_id", id)
        .order("created_at", { ascending: true })
        .limit(200),
      user
        ? supabase
            .from("likes")
            .select("post_id")
            .eq("user_id", user.id)
            .eq("post_id", id)
            .maybeSingle()
        : Promise.resolve({ data: null }),
      user
        ? supabase
            .from("saves")
            .select("post_id")
            .eq("user_id", user.id)
            .eq("post_id", id)
            .maybeSingle()
        : Promise.resolve({ data: null }),
    ]);

  return {
    post,
    viewerId: user?.id ?? null,
    isOwner,
    unlocked: !!contentRes.data,
    body: (contentRes.data?.body as string | undefined) ?? "",
    media: (mediaRes.data ?? []) as MediaRow[],
    comments: (commentsRes.data ?? []) as unknown as CommentItem[],
    liked: !!likeRes.data,
    saved: !!saveRes.data,
  };
});

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { id } = await params;
  const result = await getPost(id);
  if (!result) return { title: "Not found | COSMOSC" };

  const { post, unlocked, body } = result;
  const name = post.author!.display_name;
  const snippet = (unlocked ? body : post.teaser ?? "").slice(0, 160);
  const title = `${name} on COSMOSC`;
  const description = snippet || `A post by ${name} on COSMOSC.`;

  return {
    title,
    description,
    openGraph: {
      title,
      description,
      url: `/post/${post.id}`,
      type: "article",
      images: post.author!.avatar_url ? [post.author!.avatar_url] : [],
    },
    twitter: { card: "summary", title, description },
  };
}

export default async function PostPage({ params }: Props) {
  const { id } = await params;
  const result = await getPost(id);
  if (!result) notFound();

  const { post, viewerId, isOwner, unlocked, body, media, comments, liked, saved } =
    result;
  const author = post.author!;

  const viewerMedia: ViewerMedia[] = media.map((m) => ({
    id: m.id,
    kind: m.kind,
    url: mediaUrl(m),
    width: m.width,
    height: m.height,
  }));

  const date = new Date(post.created_at).toLocaleDateString("en-NG", {
    day: "numeric",
    month: "short",
    year: "numeric",
  });

  return (
    <article className="space-y-4">
      <ViewTracker postId={post.id} />
      <header className="flex items-center justify-between gap-3">
        <div className="flex items-center gap-3">
        <div
          className="flex size-10 items-center justify-center rounded-full bg-card bg-cover bg-center font-bold text-brand"
          style={
            author.avatar_url
              ? { backgroundImage: `url(${author.avatar_url})` }
              : undefined
          }
        >
          {!author.avatar_url && author.display_name.charAt(0).toUpperCase()}
        </div>
        <div>
          <Link
            href={`/@${author.username}`}
            className="font-semibold hover:underline"
          >
            {author.display_name}
          </Link>
          <p className="text-xs text-muted-foreground">
            @{author.username} · {date}
            {post.category ? ` · ${post.category}` : ""}
          </p>
        </div>
        </div>
        {!isOwner && viewerId && <ReportButton postId={post.id} />}
      </header>

      {isOwner && (
        <PostOwnerActions
          postId={post.id}
          authorUsername={author.username}
          initialBody={body}
          initialTeaser={post.teaser ?? ""}
          initialVisibility={post.visibility}
          initialPriceKobo={post.price_kobo}
          initialCategory={post.category}
        />
      )}

      {unlocked ? (
        <>
          {body && <p className="whitespace-pre-line">{body}</p>}
          <MediaViewer media={viewerMedia} />
        </>
      ) : (
        <div className="space-y-3 rounded-xl border border-border bg-card p-6 text-center">
          {post.teaser && <p className="whitespace-pre-line">{post.teaser}</p>}
          <p className="text-sm text-muted-foreground">
            {post.visibility === "paid"
              ? `This post costs ₦${((post.price_kobo ?? 0) / 100).toLocaleString("en-NG")} to unlock.`
              : `This post is for subscribers of ${author.display_name}.`}
          </p>
          {post.visibility === "paid" && post.price_kobo ? (
            <UnlockPostButton postId={post.id} priceKobo={post.price_kobo} />
          ) : (
            <SubscribeCreatorButton
              creatorId={post.author_id}
              creatorUsername={author.username}
              priceKobo={null}
            />
          )}
        </div>
      )}

      <PostActions
        postId={post.id}
        authorName={author.display_name}
        initialLiked={liked}
        initialLikeCount={post.like_count}
        commentCount={post.comment_count}
        initialSaved={saved}
        canLike={unlocked && viewerId !== null}
      />

      <CommentsSection
        postId={post.id}
        postAuthorId={post.author_id}
        viewerId={viewerId}
        canComment={unlocked}
        initialComments={comments}
      />
    </article>
  );
}