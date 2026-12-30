import { createHash } from "node:crypto";
import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { postIdSchema } from "@/lib/validation/post";

export async function POST(
  request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const { id } = await params;
  const parsed = postIdSchema.safeParse(id);
  if (!parsed.success) {
    return NextResponse.json({ counted: false }, { status: 400 });
  }

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  let viewerKey: string;
  if (user) {
    viewerKey = `u:${user.id}`;
  } else {
    const ip =
      request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ?? "anon";
    const ua = request.headers.get("user-agent") ?? "";
    const hash = createHash("sha256").update(`${ip}|${ua}`).digest("hex").slice(0, 24);
    viewerKey = `a:${hash}`;
  }

  const { data } = await supabase.rpc("record_post_view", {
    p_post: parsed.data,
    p_viewer_key: viewerKey,
  });

  return NextResponse.json({ counted: Boolean(data) });
}
