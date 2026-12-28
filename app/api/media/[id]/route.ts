import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { createSignedReadUrl } from "@/lib/storage/server";
import { mediaIdSchema } from "@/lib/validation/media";

export const dynamic = "force-dynamic";

const IMAGE_TTL_SECONDS = 60;
const VIDEO_TTL_SECONDS = 7200;

const PRIVATE_HEADERS = {
  "Cache-Control": "private, no-store",
  Vary: "Cookie",
  "X-Content-Type-Options": "nosniff",
} as const;

type MediaAccessRow = {
  kind: "image" | "video";
  bucket: "public" | "private";
  storage_key: string;
  post: {
    author: { is_suspended: boolean } | null;
  } | null;
};

function fail(status: number, code: string, message: string) {
  return NextResponse.json(
    { error: { code, message } },
    { status, headers: PRIVATE_HEADERS },
  );
}

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const { id } = await params;
  const parsed = mediaIdSchema.safeParse(id);
  if (!parsed.success) {
    return fail(404, "not_found", "Media not found");
  }

  // Query as the viewer so Postgres RLS (has_access) enforces entitlement.
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("post_media")
    .select(
      "kind, bucket, storage_key, post:posts!post_id(author:profiles!author_id(is_suspended))",
    )
    .eq("id", parsed.data)
    .maybeSingle();

  if (error) {
    return fail(500, "lookup_failed", "Could not load media");
  }

  const media = data as MediaAccessRow | null;
  if (!media || !media.post?.author || media.post.author.is_suspended) {
    return fail(404, "not_found", "Media not found");
  }

  const ttl =
    media.kind === "video" ? VIDEO_TTL_SECONDS : IMAGE_TTL_SECONDS;

  try {
    const signedUrl = await createSignedReadUrl(
      media.bucket,
      media.storage_key,
      ttl,
    );
    return NextResponse.redirect(signedUrl, {
      status: 302,
      headers: PRIVATE_HEADERS,
    });
  } catch {
    return fail(500, "sign_failed", "Could not load media");
  }
}
