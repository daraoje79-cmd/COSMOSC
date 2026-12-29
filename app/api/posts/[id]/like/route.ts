import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { postIdSchema } from "@/lib/validation/post";
import { allow, engagementLimit } from "@/lib/ratelimit";

type Context = { params: Promise<{ id: string }> };

function fail(status: number, code: string, message: string) {
  return NextResponse.json({ error: { code, message } }, { status });
}

export async function POST(_request: Request, { params }: Context) {
  const { id } = await params;
  const parsed = postIdSchema.safeParse(id);
  if (!parsed.success) return fail(404, "not_found", "Post not found");

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return fail(401, "unauthorized", "Please log in");

  if (!(await allow(engagementLimit, user.id))) {
    return fail(429, "rate_limited", "Slow down and try again shortly.");
  }

  const { error } = await supabase
    .from("likes")
    .insert({ user_id: user.id, post_id: parsed.data });

  // 23505 = duplicate key; treat as idempotent success
  if (error && error.code !== "23505") {
    if (error.code === "42501") {
      return fail(403, "forbidden", "Unlock this post before liking it");
    }
    return fail(500, "like_failed", "Could not like post");
  }

  return NextResponse.json({ liked: true });
}

export async function DELETE(_request: Request, { params }: Context) {
  const { id } = await params;
  const parsed = postIdSchema.safeParse(id);
  if (!parsed.success) return fail(404, "not_found", "Post not found");

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return fail(401, "unauthorized", "Please log in");

  if (!(await allow(engagementLimit, user.id))) {
    return fail(429, "rate_limited", "Slow down and try again shortly.");
  }

  const { error } = await supabase
    .from("likes")
    .delete()
    .eq("user_id", user.id)
    .eq("post_id", parsed.data);

  if (error) return fail(500, "unlike_failed", "Could not remove like");
  return NextResponse.json({ liked: false });
}
