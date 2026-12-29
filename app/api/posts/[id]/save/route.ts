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
    .from("saves")
    .insert({ user_id: user.id, post_id: parsed.data });

  if (error && error.code !== "23505") {
    return fail(500, "save_failed", "Could not save post");
  }

  return NextResponse.json({ saved: true });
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
    .from("saves")
    .delete()
    .eq("user_id", user.id)
    .eq("post_id", parsed.data);

  if (error) return fail(500, "unsave_failed", "Could not remove save");
  return NextResponse.json({ saved: false });
}
