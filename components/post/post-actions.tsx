"use client";

import { useState } from "react";
import Link from "next/link";
import { Heart, MessageCircle, Bookmark, Share2 } from "lucide-react";
import { toast } from "sonner";
import { cn } from "@/lib/utils";

type Props = {
  postId: string;
  authorName: string;
  initialLiked: boolean;
  initialLikeCount: number;
  commentCount: number;
  initialSaved: boolean;
  canLike: boolean;
};

export function PostActions({
  postId,
  authorName,
  initialLiked,
  initialLikeCount,
  commentCount,
  initialSaved,
  canLike,
}: Props) {
  const [liked, setLiked] = useState(initialLiked);
  const [likeCount, setLikeCount] = useState(initialLikeCount);
  const [saved, setSaved] = useState(initialSaved);
  const [busyLike, setBusyLike] = useState(false);
  const [busySave, setBusySave] = useState(false);

  async function toggleLike() {
    if (busyLike) return;
    if (!canLike) {
      toast.info("Unlock this post before liking it");
      return;
    }

    setBusyLike(true);
    const wasLiked = liked;
    setLiked(!wasLiked);
    setLikeCount((c) => Math.max(0, c + (wasLiked ? -1 : 1)));

    try {
      const res = await fetch(`/api/posts/${postId}/like`, {
        method: wasLiked ? "DELETE" : "POST",
      });
      if (!res.ok) {
        const data = await res.json().catch(() => null);
        throw new Error(data?.error?.message ?? "Could not update like");
      }
    } catch (err) {
      setLiked(wasLiked);
      setLikeCount((c) => Math.max(0, c + (wasLiked ? 1 : -1)));
      toast.error(err instanceof Error ? err.message : "Could not update like");
    } finally {
      setBusyLike(false);
    }
  }

  async function toggleSave() {
    if (busySave) return;
    setBusySave(true);
    const wasSaved = saved;
    setSaved(!wasSaved);

    try {
      const res = await fetch(`/api/posts/${postId}/save`, {
        method: wasSaved ? "DELETE" : "POST",
      });
      if (!res.ok) {
        const data = await res.json().catch(() => null);
        throw new Error(data?.error?.message ?? "Could not update saved state");
      }
    } catch (err) {
      setSaved(wasSaved);
      toast.error(err instanceof Error ? err.message : "Could not update saved state");
    } finally {
      setBusySave(false);
    }
  }

  async function onShare() {
    const url = `${window.location.origin}/post/${postId}`;
    if (typeof navigator.share === "function") {
      try {
        await navigator.share({
          title: `${authorName} on COSMOSC`,
          url,
        });
        return;
      } catch (err) {
        if (err instanceof Error && err.name === "AbortError") return;
      }
    }
    try {
      await navigator.clipboard.writeText(url);
      toast.success("Post link copied");
    } catch {
      toast.error("Could not copy link");
    }
  }

  return (
    <div className="flex items-center justify-between border-t border-border pt-3 text-sm text-muted-foreground">
      <div className="flex items-center gap-5">
        <button
          type="button"
          onClick={toggleLike}
          disabled={busyLike}
          aria-pressed={liked}
          aria-label={liked ? "Unlike post" : "Like post"}
          className={cn(
            "inline-flex items-center gap-1.5 transition-colors hover:text-foreground",
            liked && "text-destructive",
          )}
        >
          <Heart className={cn("size-4", liked && "fill-current")} />
          <span>{likeCount}</span>
        </button>

        <Link
          href={`/post/${postId}#comments`}
          className="inline-flex items-center gap-1.5 transition-colors hover:text-foreground"
          aria-label="View comments"
        >
          <MessageCircle className="size-4" />
          <span>{commentCount}</span>
        </Link>
      </div>

      <div className="flex items-center gap-4">
        <button
          type="button"
          onClick={toggleSave}
          disabled={busySave}
          aria-pressed={saved}
          aria-label={saved ? "Remove from saved" : "Save post"}
          className={cn(
            "inline-flex items-center gap-1 transition-colors hover:text-foreground",
            saved && "text-brand",
          )}
        >
          <Bookmark className={cn("size-4", saved && "fill-current")} />
        </button>

        <button
          type="button"
          onClick={onShare}
          aria-label="Share post"
          className="inline-flex items-center gap-1 transition-colors hover:text-foreground"
        >
          <Share2 className="size-4" />
        </button>
      </div>
    </div>
  );
}
