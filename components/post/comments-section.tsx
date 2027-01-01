"use client";

import { useState } from "react";
import Link from "next/link";
import { Trash2, Reply } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";

export type CommentItem = {
  id: string;
  post_id: string;
  parent_id: string | null;
  body: string;
  created_at: string;
  author_id: string;
  author: {
    username: string;
    display_name: string;
    avatar_url: string | null;
  } | null;
};

type Props = {
  postId: string;
  postAuthorId: string;
  viewerId: string | null;
  canComment: boolean;
  initialComments: CommentItem[];
};

export function CommentsSection({
  postId,
  postAuthorId,
  viewerId,
  canComment,
  initialComments,
}: Props) {
  const [comments, setComments] = useState<CommentItem[]>(initialComments);
  const [body, setBody] = useState("");
  const [replyTo, setReplyTo] = useState<CommentItem | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const topLevel = comments.filter((c) => c.parent_id === null);
  const repliesByParent = new Map<string, CommentItem[]>();
  for (const c of comments) {
    if (c.parent_id) {
      const list = repliesByParent.get(c.parent_id) ?? [];
      list.push(c);
      repliesByParent.set(c.parent_id, list);
    }
  }

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    const trimmed = body.trim();
    if (!trimmed || submitting) return;

    setSubmitting(true);
    try {
      const res = await fetch(`/api/posts/${postId}/comments`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          body: trimmed,
          parentId: replyTo ? replyTo.id : null,
        }),
      });
      const data = await res.json().catch(() => null);
      if (!res.ok || !data?.comment) {
        toast.error(data?.error?.message ?? "Could not post reply");
        return;
      }
      setComments((prev) => [...prev, data.comment as CommentItem]);
      setBody("");
      setReplyTo(null);
    } finally {
      setSubmitting(false);
    }
  }

  async function onDelete(commentId: string) {
    const prev = comments;
    setComments((list) =>
      list.filter((c) => c.id !== commentId && c.parent_id !== commentId),
    );
    const res = await fetch(`/api/comments/${commentId}`, { method: "DELETE" });
    if (!res.ok) {
      setComments(prev);
      toast.error("Could not delete reply");
    }
  }

  function renderComment(c: CommentItem, isReply: boolean) {
    const canDelete =
      viewerId !== null &&
      (viewerId === c.author_id || viewerId === postAuthorId);
    const authorName = c.author?.display_name ?? "User";
    const username = c.author?.username ?? "user";

    return (
      <div
        key={c.id}
        className={
          isReply
            ? "ml-12 flex gap-3 border-t border-border/60 py-3 pr-4"
            : "flex gap-3 border-b border-border px-4 py-3"
        }
      >
        <Link
          href={`/@${username}`}
          className="mt-0.5 flex size-9 shrink-0 items-center justify-center rounded-full bg-card bg-cover bg-center text-xs font-bold text-brand"
          style={
            c.author?.avatar_url
              ? { backgroundImage: `url(${c.author.avatar_url})` }
              : undefined
          }
        >
          {!c.author?.avatar_url && authorName.charAt(0).toUpperCase()}
        </Link>

        <div className="min-w-0 flex-1">
          <div className="flex items-center justify-between gap-2">
            <div className="flex min-w-0 items-center gap-1.5 text-sm">
              <Link
                href={`/@${username}`}
                className="truncate font-bold text-foreground hover:underline"
              >
                {authorName}
              </Link>
              <span className="truncate text-muted-foreground">@{username}</span>
            </div>
            <div className="flex shrink-0 items-center gap-1">
              {!isReply && canComment && viewerId && (
                <button
                  type="button"
                  onClick={() => setReplyTo(c)}
                  aria-label="Reply"
                  className="flex size-7 items-center justify-center rounded-full text-muted-foreground transition-colors hover:bg-brand/10 hover:text-brand"
                >
                  <Reply className="size-3.5" />
                </button>
              )}
              {canDelete && (
                <button
                  type="button"
                  onClick={() => onDelete(c.id)}
                  aria-label="Delete reply"
                  className="flex size-7 items-center justify-center rounded-full text-muted-foreground transition-colors hover:bg-destructive/10 hover:text-destructive"
                >
                  <Trash2 className="size-3.5" />
                </button>
              )}
            </div>
          </div>
          <p className="mt-0.5 whitespace-pre-line break-words text-[15px] leading-relaxed text-foreground">
            {c.body}
          </p>
        </div>
      </div>
    );
  }

  return (
    <section id="comments">
      {canComment && viewerId ? (
        <form onSubmit={onSubmit} className="border-b border-border px-4 py-3">
          {replyTo && (
            <div className="mb-2 flex items-center justify-between text-xs text-muted-foreground">
              <span>
                Replying to{" "}
                <span className="text-brand">
                  @{replyTo.author?.username ?? "user"}
                </span>
              </span>
              <button
                type="button"
                onClick={() => setReplyTo(null)}
                className="text-muted-foreground hover:text-foreground"
              >
                Cancel
              </button>
            </div>
          )}
          <textarea
            rows={2}
            maxLength={1000}
            placeholder={replyTo ? "Post your reply" : "Post your reply"}
            value={body}
            onChange={(e) => setBody(e.target.value)}
            disabled={submitting}
            className="w-full resize-none bg-transparent py-1 text-base text-foreground placeholder:text-muted-foreground outline-none"
          />
          <div className="flex justify-end pt-2">
            <Button
              type="submit"
              variant="brand"
              size="sm"
              disabled={submitting || !body.trim()}
            >
              {submitting ? "Replying..." : "Reply"}
            </Button>
          </div>
        </form>
      ) : (
        <p className="border-b border-border px-4 py-4 text-sm text-muted-foreground">
          {viewerId
            ? "Unlock this post to view and post replies."
            : "Log in to reply to this post."}
        </p>
      )}

      {topLevel.length === 0 ? (
        <p className="px-4 py-8 text-center text-sm text-muted-foreground">
          No replies yet.
        </p>
      ) : (
        <div>
          {topLevel.map((c) => (
            <div key={c.id}>
              {renderComment(c, false)}
              {(repliesByParent.get(c.id) ?? []).map((r) =>
                renderComment(r, true),
              )}
            </div>
          ))}
        </div>
      )}
    </section>
  );
}
