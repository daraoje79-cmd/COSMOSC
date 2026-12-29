import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { commentIdSchema } from "@/lib/validation/engagement";
import { allow, engagementLimit } from "@/lib/ratelimit";

type Context = { params: Promise<{ id: string }> };

function fail(status: number, code: string, message: string) {
  return NextResponse.json({ error: { code, message } }, { status });
}

export async function DELETE(_request: Request, { params }: Context) {
  const { id } = await params;
  const parsed = commentIdSchema.safeParse(id);
  if (!parsed.success) return fail(404, "not_found", "Comment not found");

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return fail(401, "unauthorized", "Please log in");

  if (!(await allow(engagementLimit, user.id))) {
    return fail(429, "rate_limited", "Slow down and try again shortly.");
  }

  // RLS policy comments_delete allows comment author or post creator
  const { error } = await supabase
    .from("comments")
    .delete()
    .eq("id", parsed.data);

  if (error) return fail(500, "delete_failed", "Could not delete comment");
  return NextResponse.json({ ok: true });
}
