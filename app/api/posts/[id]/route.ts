import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import {
  moveStorageObject,
  type StorageBucket,
} from "@/lib/storage/server";
import { postIdSchema, updatePostSchema } from "@/lib/validation/post";
import { allow, postLimit } from "@/lib/ratelimit";

type Context = { params: Promise<{ id: string }> };

function fail(status: number, code: string, message: string) {
  return NextResponse.json({ error: { code, message } }, { status });
}

async function requireActiveUser() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { error: fail(401, "unauthorized", "Please log in") };

  const { data: profile } = await supabase
    .from("profiles")
    .select("is_suspended")
    .eq("id", user.id)
    .single();
  if (!profile || profile.is_suspended) {
    return { error: fail(403, "forbidden", "Account is not allowed to edit posts") };
  }

  if (!(await allow(postLimit, user.id))) {
    return { error: fail(429, "rate_limited", "Too many requests. Try again shortly.") };
  }

  return { supabase, user };
}

export async function PATCH(request: Request, { params }: Context) {
  const { id } = await params;
  const parsedId = postIdSchema.safeParse(id);
  if (!parsedId.success) return fail(404, "not_found", "Post not found");

  const auth = await requireActiveUser();
  if ("error" in auth) return auth.error;
  const { supabase, user } = auth;

  const rawBody = await request.json().catch(() => null);
  const parsed = updatePostSchema.safeParse(rawBody);
  if (!parsed.success) {
    return fail(
      400,
      "invalid_post",
      parsed.error.issues[0]?.message ?? "Invalid post update",
    );
  }
  const v = parsed.data;

  const { data: existing } = await supabase
    .from("posts")
    .select("id, author_id, visibility, status")
    .eq("id", parsedId.data)
    .eq("status", "published")
    .maybeSingle();

  if (!existing) return fail(404, "not_found", "Post not found");
  if (existing.author_id !== user.id) {
    return fail(403, "forbidden", "You can only edit your own posts");
  }

  const { data: mediaRows } = await supabase
    .from("post_media")
    .select("id, kind, bucket, storage_key")
    .eq("post_id", existing.id);
  const media = (mediaRows ?? []) as {
    id: string;
    kind: "image" | "video";
    bucket: StorageBucket;
    storage_key: string;
  }[];

  if (!v.body && media.length === 0) {
    return fail(400, "invalid_post", "Write something or keep media");
  }

  // Block downgrading a paid post after purchases (POST-4). The DB trigger
  // guard_visibility_change enforces this too; checking here yields a 409.
  if (existing.visibility === "paid" && v.visibility !== "paid") {
    const { count } = await createAdminClient()
      .from("purchases")
      .select("id", { count: "exact", head: true })
      .eq("post_id", existing.id);
    if ((count ?? 0) > 0) {
      return fail(
        409,
        "cannot_downgrade_purchased",
        "You cannot change visibility of a paid post that has already been purchased",
      );
    }
  }

  const targetBucket: StorageBucket =
    v.visibility === "public" ? "public" : "private";

  // Move any media whose bucket no longer matches the new visibility so
  // gated media never remains accessible in the public bucket.
  const toMove = media.filter((m) => m.bucket !== targetBucket);
  if (toMove.length > 0) {
    try {
      for (const m of toMove) {
        const contentType = m.kind === "video" ? "video/mp4" : undefined;
        await moveStorageObject(m.bucket, targetBucket, m.storage_key, contentType);
        const { error: mediaUpErr } = await createAdminClient()
          .from("post_media")
          .update({ bucket: targetBucket })
          .eq("id", m.id);
        if (mediaUpErr) throw new Error(mediaUpErr.message);
      }
    } catch (err) {
      console.error("[api/posts/[id]] media bucket move failed", {
        postId: existing.id,
        err,
      });
      return fail(500, "media_move_failed", "Could not update post media visibility");
    }
  }

  const { error: postErr } = await supabase
    .from("posts")
    .update({
      teaser: v.visibility === "public" ? "" : v.teaser,
      visibility: v.visibility,
      price_kobo: v.visibility === "paid" ? v.priceKobo : null,
      category: v.category || null,
    })
    .eq("id", existing.id)
    .eq("author_id", user.id);

  if (postErr) {
    if (postErr.message.includes("cannot change visibility")) {
      return fail(
        409,
        "cannot_downgrade_purchased",
        "You cannot change visibility of a paid post that has already been purchased",
      );
    }
    return fail(500, "update_failed", "Could not update the post");
  }

  const { error: contentErr } = await supabase
    .from("post_content")
    .update({ body: v.body })
    .eq("post_id", existing.id);

  if (contentErr) {
    return fail(500, "update_failed", "Could not update the post text");
  }

  return NextResponse.json({ id: existing.id });
}

export async function DELETE(_request: Request, { params }: Context) {
  const { id } = await params;
  const parsedId = postIdSchema.safeParse(id);
  if (!parsedId.success) return fail(404, "not_found", "Post not found");

  const auth = await requireActiveUser();
  if ("error" in auth) return auth.error;
  const { supabase, user } = auth;

  const { data: existing } = await supabase
    .from("posts")
    .select("id, author_id, status")
    .eq("id", parsedId.data)
    .eq("status", "published")
    .maybeSingle();

  if (!existing) return fail(404, "not_found", "Post not found");
  if (existing.author_id !== user.id) {
    return fail(403, "forbidden", "You can only delete your own posts");
  }

  const { error } = await supabase
    .from("posts")
    .update({
      status: "deleted",
      deleted_at: new Date().toISOString(),
    })
    .eq("id", existing.id)
    .eq("author_id", user.id);

  if (error) {
    return fail(500, "delete_failed", "Could not delete the post");
  }

  return NextResponse.json({ ok: true });
}
