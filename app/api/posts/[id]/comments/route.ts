import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { postIdSchema } from "@/lib/validation/post";
import { createCommentSchema } from "@/lib/validation/engagement";
import { allow, commentLimit } from "@/lib/ratelimit";

type Context = { params: Promise<{ id: string }> };

function fail(status: number, code: string, message: string) {
  return NextResponse.json({ error: { code, message } }, { status });
}

export async function GET(_request: Request, { params }: Context) {
  const { id } = await params;
  const parsed = postIdSchema.safeParse(id);
  if (!parsed.success) return fail(404, "not_found", "Post not found");

  const supabase = await createClient();
  const { data, error } = await supabase
    .from("comments")
    .select(
      "id, post_id, parent_id, body, created_at, author_id, author:profiles!author_id(username, display_name, avatar_url)",
    )
    .eq("post_id", parsed.data)
    .order("created_at", { ascending: true })
    .limit(200);

  if (error) return fail(500, "fetch_failed", "Could not load comments");

  return NextResponse.json(
    { comments: data ?? [] },
    { headers: { "Cache-Control": "private, no-store" } },
  );
}

export async function POST(request: Request, { params }: Context) {
  const { id } = await params;
  const parsedId = postIdSchema.safeParse(id);
  if (!parsedId.success) return fail(404, "not_found", "Post not found");

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return fail(401, "unauthorized", "Please log in");

  if (!(await allow(commentLimit, user.id))) {
    return fail(429, "rate_limited", "Too many comments. Try again shortly.");
  }

  const raw = await request.json().catch(() => null);
  const parsed = createCommentSchema.safeParse(raw);
  if (!parsed.success) {
    return fail(
      400,
      "invalid_comment",
      parsed.error.issues[0]?.message ?? "Invalid comment",
    );
  }

  const { data, error } = await supabase
    .from("comments")
    .insert({
      post_id: parsedId.data,
      author_id: user.id,
      parent_id: parsed.data.parentId ?? null,
      body: parsed.data.body,
    })
    .select(
      "id, post_id, parent_id, body, created_at, author_id, author:profiles!author_id(username, display_name, avatar_url)",
    )
    .single();

  if (error) {
    if (error.message.includes("one level deep")) {
      return fail(400, "max_depth", "Replies can only be one level deep");
    }
    if (error.code === "42501") {
      return fail(403, "forbidden", "Unlock this post to comment");
    }
    return fail(500, "comment_failed", "Could not post comment");
  }

  return NextResponse.json({ comment: data }, { status: 201 });
}
