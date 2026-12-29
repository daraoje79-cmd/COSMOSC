"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { POST_CATEGORIES } from "@/lib/validation/post";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

type Props = {
  postId: string;
  authorUsername: string;
  initialBody: string;
  initialTeaser: string;
  initialVisibility: "public" | "subscribers" | "paid";
  initialPriceKobo: number | null;
  initialCategory: string | null;
};

export function PostOwnerActions({
  postId,
  authorUsername,
  initialBody,
  initialTeaser,
  initialVisibility,
  initialPriceKobo,
  initialCategory,
}: Props) {
  const router = useRouter();
  const [editing, setEditing] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [saving, setSaving] = useState(false);
  const [deleting, setDeleting] = useState(false);

  const [body, setBody] = useState(initialBody);
  const [teaser, setTeaser] = useState(initialTeaser);
  const [visibility, setVisibility] = useState<"public" | "subscribers" | "paid">(
    initialVisibility,
  );
  const [priceNaira, setPriceNaira] = useState(
    initialPriceKobo ? String(Math.round(initialPriceKobo / 100)) : "",
  );
  const [category, setCategory] = useState(initialCategory ?? "");

  async function onSave(e: React.FormEvent) {
    e.preventDefault();
    if (saving) return;

    let priceKobo: number | null = null;
    if (visibility === "paid") {
      const naira = Number(priceNaira);
      if (!Number.isInteger(naira) || naira < 100) {
        toast.error("Price must be a whole number of at least ₦100");
        return;
      }
      priceKobo = naira * 100;
    }

    setSaving(true);
    try {
      const res = await fetch(`/api/posts/${postId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          body: body.trim(),
          teaser: teaser.trim(),
          visibility,
          priceKobo,
          category: category || null,
        }),
      });
      const data = await res.json().catch(() => null);
      if (!res.ok) {
        toast.error(data?.error?.message ?? "Could not update post");
        return;
      }
      toast.success("Post updated");
      setEditing(false);
      router.refresh();
    } finally {
      setSaving(false);
    }
  }

  async function onDelete() {
    if (deleting) return;
    setDeleting(true);
    try {
      const res = await fetch(`/api/posts/${postId}`, { method: "DELETE" });
      const data = await res.json().catch(() => null);
      if (!res.ok) {
        toast.error(data?.error?.message ?? "Could not delete post");
        return;
      }
      toast.success("Post deleted");
      router.push(`/@${authorUsername}`);
      router.refresh();
    } finally {
      setDeleting(false);
    }
  }

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center gap-2">
        <Button
          type="button"
          variant="secondary"
          size="sm"
          onClick={() => {
            setEditing((v) => !v);
            setConfirmDelete(false);
          }}
        >
          {editing ? "Cancel edit" : "Edit post"}
        </Button>

        {!confirmDelete ? (
          <Button
            type="button"
            variant="destructive"
            size="sm"
            onClick={() => {
              setConfirmDelete(true);
              setEditing(false);
            }}
          >
            Delete
          </Button>
        ) : (
          <div className="flex items-center gap-2">
            <span className="text-xs text-muted-foreground">Delete this post?</span>
            <Button
              type="button"
              variant="destructive"
              size="sm"
              disabled={deleting}
              onClick={onDelete}
            >
              {deleting ? "Deleting..." : "Confirm delete"}
            </Button>
            <Button
              type="button"
              variant="ghost"
              size="sm"
              disabled={deleting}
              onClick={() => setConfirmDelete(false)}
            >
              Cancel
            </Button>
          </div>
        )}
      </div>

      {editing && (
        <form
          onSubmit={onSave}
          className="space-y-4 rounded-xl border border-border bg-card p-4"
        >
          <div className="space-y-2">
            <Label htmlFor="edit-body">Post text</Label>
            <textarea
              id="edit-body"
              rows={5}
              maxLength={2000}
              disabled={saving}
              value={body}
              onChange={(e) => setBody(e.target.value)}
              className="w-full rounded-md border border-input bg-transparent px-3 py-2 text-sm"
            />
          </div>

          <div className="space-y-2">
            <Label htmlFor="edit-visibility">Visibility</Label>
            <select
              id="edit-visibility"
              disabled={saving}
              value={visibility}
              onChange={(e) =>
                setVisibility(e.target.value as "public" | "subscribers" | "paid")
              }
              className="h-9 w-full rounded-md border border-input bg-card px-3 text-sm"
            >
              <option value="public">Public</option>
              <option value="subscribers">Subscribers only</option>
              <option value="paid">Paid (one-off price)</option>
            </select>
          </div>

          {visibility === "paid" && (
            <div className="space-y-2">
              <Label htmlFor="edit-price">Price (₦, minimum 100)</Label>
              <Input
                id="edit-price"
                type="number"
                inputMode="numeric"
                min={100}
                step={1}
                disabled={saving}
                value={priceNaira}
                onChange={(e) => setPriceNaira(e.target.value)}
              />
            </div>
          )}

          {visibility !== "public" && (
            <div className="space-y-2">
              <Label htmlFor="edit-teaser">Public teaser</Label>
              <textarea
                id="edit-teaser"
                rows={2}
                maxLength={200}
                disabled={saving}
                value={teaser}
                onChange={(e) => setTeaser(e.target.value)}
                className="w-full rounded-md border border-input bg-transparent px-3 py-2 text-sm"
              />
            </div>
          )}

          <div className="space-y-2">
            <Label htmlFor="edit-category">Category</Label>
            <select
              id="edit-category"
              disabled={saving}
              value={category}
              onChange={(e) => setCategory(e.target.value)}
              className="h-9 w-full rounded-md border border-input bg-card px-3 text-sm"
            >
              <option value="">None</option>
              {POST_CATEGORIES.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
          </div>

          <Button type="submit" className="w-full" disabled={saving}>
            {saving ? "Saving..." : "Save changes"}
          </Button>
        </form>
      )}
    </div>
  );
}
