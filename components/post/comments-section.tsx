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
        toast.error(data?.error?.message ?? "Could not post comment");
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
      toast.error("Could not delete comment");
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
            ? "ml-6 border-l border-border pl-3 pt-2"
            : "border-t border-border pt-3 first:border-t-0 first:pt-0"
        }
      >
        <div className="flex items-start justify-between gap-2">
          <div className="min-w-0">
            <div className="flex items-center gap-2 text-xs">
              <Link
                href={`/@${username}`}
                className="font-semibold text-foreground hover:underline"
              >
                {authorName}
              </Link>
              <span className="text-muted-foreground">@{username}</span>
            </div>
            <p className="mt-1 whitespace-pre-line text-sm text-foreground">
              {c.body}
            </p>
          </div>
          <div className="flex shrink-0 items-center gap-2">
            {!isReply && canComment && viewerId && (
              <button
                type="button"
                onClick={() => setReplyTo(c)}
                aria-label="Reply to comment"
                className="text-muted-foreground hover:text-foreground"
              >
                <Reply className="size-3.5" />
              </button>
            )}
            {canDelete && (
              <button
                type="button"
                onClick={() => onDelete(c.id)}
                aria-label="Delete comment"
                className="text-muted-foreground hover:text-destructive"
              >
                <Trash2 className="size-3.5" />
              </button>
            )}
          </div>
        </div>
      </div>
    );
  }

  return (
    <section
      id="comments"
      className="space-y-4 rounded-xl border border-border bg-card p-4"
    >
      <h2 className="text-sm font-semibold">Comments ({comments.length})</h2>

      {canComment && viewerId ? (
        <form onSubmit={onSubmit} className="space-y-2">
          {replyTo && (
            <div className="flex items-center justify-between rounded bg-muted px-2.5 py-1 text-xs text-muted-foreground">
              <span>
                Replying to @{replyTo.author?.username ?? "user"}
              </span>
              <button
                type="button"
                onClick={() => setReplyTo(null)}
                className="text-brand hover:underline"
              >
                Cancel
              </button>
            </div>
          )}
          <textarea
            rows={2}
            maxLength={1000}
            placeholder={
              replyTo ? "Write a reply..." : "Add a comment..."
            }
            value={body}
            onChange={(e) => setBody(e.target.value)}
            disabled={submitting}
            className="w-full rounded-md border border-input bg-transparent px-3 py-2 text-sm"
          />
          <div className="flex justify-end">
            <Button
              type="submit"
              size="sm"
              disabled={submitting || !body.trim()}
            >
              {submitting ? "Posting..." : replyTo ? "Reply" : "Comment"}
            </Button>
          </div>
        </form>
      ) : (
        <p className="text-xs text-muted-foreground">
          {viewerId
            ? "Unlock this post to view and post comments."
            : "Log in to join the conversation."}
        </p>
      )}

      {topLevel.length === 0 ? (
        <p className="text-xs text-muted-foreground">No comments yet.</p>
      ) : (
        <div className="space-y-3">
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
