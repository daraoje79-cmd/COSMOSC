"use client";

import Link from "next/link";
import { Lock } from "lucide-react";
import type { FeedPost } from "@/lib/feed";
import { MediaViewer } from "@/components/post/media-viewer";
import { PostActions } from "@/components/post/post-actions";
import {
  SubscribeCreatorButton,
  UnlockPostButton,
} from "@/components/payments/pay-buttons";

export function PostCard({ post }: { post: FeedPost }) {
  const date = new Date(post.createdAt).toLocaleDateString("en-NG", {
    day: "numeric",
    month: "short",
    year: "numeric",
  });

  const priceNaira = post.priceKobo
    ? `₦${(post.priceKobo / 100).toLocaleString("en-NG")}`
    : null;

  return (
    <article className="space-y-3 rounded-xl border border-border bg-card p-4">
      <header className="flex items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <Link
            href={`/@${post.author.username}`}
            className="flex size-10 shrink-0 items-center justify-center rounded-full bg-muted bg-cover bg-center font-bold text-brand"
            style={
              post.author.avatarUrl
                ? { backgroundImage: `url(${post.author.avatarUrl})` }
                : undefined
            }
          >
            {!post.author.avatarUrl &&
              post.author.displayName.charAt(0).toUpperCase()}
          </Link>
          <div className="min-w-0">
            <Link
              href={`/@${post.author.username}`}
              className="block truncate font-semibold hover:underline"
            >
              {post.author.displayName}
            </Link>
            <p className="text-xs text-muted-foreground">
              @{post.author.username} · {date}
              {post.category ? ` · ${post.category}` : ""}
            </p>
          </div>
        </div>
        <Link
          href={`/post/${post.id}`}
          className="text-xs text-muted-foreground hover:text-foreground"
        >
          Open
        </Link>
      </header>

      {post.unlocked ? (
        <div className="space-y-3">
          {post.body && (
            <Link href={`/post/${post.id}`} className="block">
              <p className="whitespace-pre-line text-sm leading-relaxed">
                {post.body}
              </p>
            </Link>
          )}
          <MediaViewer media={post.media} />
        </div>
      ) : (
        <div className="space-y-3 rounded-lg border border-border bg-muted/40 p-5 text-center">
          <div className="mx-auto flex size-10 items-center justify-center rounded-full bg-muted text-brand">
            <Lock className="size-5" />
          </div>
          {post.teaser && (
            <p className="whitespace-pre-line text-sm">{post.teaser}</p>
          )}
          <p className="text-xs text-muted-foreground">
            {post.visibility === "paid"
              ? `Unlock this post for ${priceNaira ?? "₦100"}`
              : `Subscribers-only post by ${post.author.displayName}`}
          </p>
          {post.visibility === "paid" && post.priceKobo ? (
            <UnlockPostButton postId={post.id} priceKobo={post.priceKobo} />
          ) : (
            <SubscribeCreatorButton
              creatorId={post.author.id}
              creatorUsername={post.author.username}
              priceKobo={null}
            />
          )}
        </div>
      )}

      <PostActions
        postId={post.id}
        authorName={post.author.displayName}
        initialLiked={post.liked}
        initialLikeCount={post.likeCount}
        commentCount={post.commentCount}
        initialSaved={post.saved}
        canLike={post.unlocked}
      />
    </article>
  );
}
