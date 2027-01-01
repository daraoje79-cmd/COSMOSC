"use client";

import Link from "next/link";
import { Lock } from "lucide-react";
import type { FeedPost } from "@/lib/feed";
import { formatNaira } from "@/lib/payments/fees";
import { MediaViewer } from "@/components/post/media-viewer";
import { PostActions } from "@/components/post/post-actions";
import {
  SubscribeCreatorButton,
  UnlockPostButton,
} from "@/components/payments/pay-buttons";

function formatShortTime(iso: string): string {
  const diffSec = Math.max(0, Math.floor((Date.now() - Date.parse(iso)) / 1000));
  if (diffSec < 60) return `${diffSec}s`;
  const diffMin = Math.floor(diffSec / 60);
  if (diffMin < 60) return `${diffMin}m`;
  const diffHr = Math.floor(diffMin / 60);
  if (diffHr < 24) return `${diffHr}h`;
  return new Date(iso).toLocaleDateString("en-NG", {
    day: "numeric",
    month: "short",
  });
}

export function PostCard({ post }: { post: FeedPost }) {
  const shortTime = formatShortTime(post.createdAt);

  return (
    <article className="flex gap-3 border-b border-border px-4 py-3 transition-colors hover:bg-white/[0.025]">
      <Link
        href={`/@${post.author.username}`}
        aria-label={post.author.displayName}
        className="mt-0.5 flex size-10 shrink-0 items-center justify-center rounded-full bg-card bg-cover bg-center text-sm font-bold text-brand"
        style={
          post.author.avatarUrl
            ? { backgroundImage: `url(${post.author.avatarUrl})` }
            : undefined
        }
      >
        {!post.author.avatarUrl &&
          post.author.displayName.charAt(0).toUpperCase()}
      </Link>

      <div className="min-w-0 flex-1">
        <header className="flex flex-wrap items-center gap-x-1.5 text-[15px] leading-snug">
          <Link
            href={`/@${post.author.username}`}
            className="truncate font-bold text-foreground hover:underline"
          >
            {post.author.displayName}
          </Link>
          <Link
            href={`/@${post.author.username}`}
            className="truncate text-sm text-muted-foreground"
          >
            @{post.author.username}
          </Link>
          <span className="text-sm text-muted-foreground">·</span>
          <Link
            href={`/post/${post.id}`}
            className="text-sm text-muted-foreground hover:underline"
          >
            {shortTime}
          </Link>
          {post.category && (
            <span className="ml-auto rounded-full border border-border px-2 py-0.5 text-[11px] text-muted-foreground">
              {post.category}
            </span>
          )}
        </header>

        {post.unlocked ? (
          <div className="mt-1 space-y-2.5">
            {post.body && (
              <Link href={`/post/${post.id}`} className="block">
                <p className="whitespace-pre-line break-words text-[15px] leading-[1.45] text-foreground">
                  {post.body}
                </p>
              </Link>
            )}
            {post.media.length > 0 && (
              <div className="overflow-hidden rounded-2xl border border-border">
                <MediaViewer media={post.media} />
              </div>
            )}
          </div>
        ) : (
          <div className="mt-2 space-y-3 rounded-2xl border border-border bg-card/70 p-4">
            <div className="flex items-center gap-2 text-xs font-semibold text-brand">
              <Lock className="size-3.5" />
              <span>
                {post.visibility === "paid" && post.priceKobo
                  ? `Paid drop · ${formatNaira(post.priceKobo)}`
                  : "Subscribers only"}
              </span>
            </div>
            {post.teaser && (
              <p className="whitespace-pre-line text-[15px] leading-relaxed text-foreground">
                {post.teaser}
              </p>
            )}
            <div>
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
      </div>
    </article>
  );
}
