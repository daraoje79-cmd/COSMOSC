"use client";

import { useState } from "react";
import Link from "next/link";
import { Heart, MessageCircle, Bookmark, Share } from "lucide-react";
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
  variant?: "timeline" | "detail";
};

export function PostActions({
  postId,
  authorName,
  initialLiked,
  initialLikeCount,
  commentCount,
  initialSaved,
  canLike,
  variant = "timeline",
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
        throw new Error(data?.error?.message ?? "Could not update bookmark");
      }
    } catch (err) {
      setSaved(wasSaved);
      toast.error(err instanceof Error ? err.message : "Could not update bookmark");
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
    <div
      className={cn(
        "flex items-center justify-between text-[13px] text-muted-foreground",
        variant === "detail"
          ? "border-y border-border py-2"
          : "-ml-2 mt-2 max-w-md",
      )}
    >
      <Link
        href={`/post/${postId}#comments`}
        className="group inline-flex items-center gap-1 transition-colors hover:text-brand"
        aria-label="Reply"
      >
        <span className="flex size-8 items-center justify-center rounded-full transition-colors group-hover:bg-brand/10">
          <MessageCircle className="size-[18px]" />
        </span>
        {variant === "timeline" && commentCount > 0 && (
          <span>{commentCount}</span>
        )}
      </Link>

      <button
        type="button"
        onClick={toggleLike}
        disabled={busyLike}
        aria-pressed={liked}
        aria-label={liked ? "Unlike post" : "Like post"}
        className={cn(
          "group inline-flex items-center gap-1 transition-colors hover:text-[#f91880]",
          liked && "text-[#f91880]",
        )}
      >
        <span className="flex size-8 items-center justify-center rounded-full transition-colors group-hover:bg-[#f91880]/10">
          <Heart className={cn("size-[18px]", liked && "fill-current")} />
        </span>
        {variant === "timeline" && likeCount > 0 && <span>{likeCount}</span>}
      </button>

      <button
        type="button"
        onClick={toggleSave}
        disabled={busySave}
        aria-pressed={saved}
        aria-label={saved ? "Remove bookmark" : "Bookmark post"}
        className={cn(
          "group inline-flex items-center transition-colors hover:text-brand",
          saved && "text-brand",
        )}
      >
        <span className="flex size-8 items-center justify-center rounded-full transition-colors group-hover:bg-brand/10">
          <Bookmark className={cn("size-[18px]", saved && "fill-current")} />
        </span>
      </button>

      <button
        type="button"
        onClick={onShare}
        aria-label="Share post"
        className="group inline-flex items-center transition-colors hover:text-brand"
      >
        <span className="flex size-8 items-center justify-center rounded-full transition-colors group-hover:bg-brand/10">
          <Share className="size-[18px]" />
        </span>
      </button>
    </div>
  );
}
