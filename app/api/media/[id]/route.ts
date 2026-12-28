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

type MediaRow = {
  post_id: string;
  kind: "image" | "video";
  bucket: "public" | "private";
  storage_key: string;
};

type PostAuthorRow = {
  author: { is_suspended: boolean } | null;
};

type SupabaseServerClient = Awaited<ReturnType<typeof createClient>>;

function fail(status: number, code: string, message: string) {
  return NextResponse.json(
    { error: { code, message } },
    { status, headers: PRIVATE_HEADERS },
  );
}

// Queried as the viewer: the media_read RLS policy (has_access) only returns
// the row when the viewer is entitled to it.
async function findAccessibleMedia(supabase: SupabaseServerClient, id: string) {
  const { data, error } = await supabase
    .from("post_media")
    .select("post_id, kind, bucket, storage_key")
    .eq("id", id)
    .maybeSingle();
  if (error) throw new Error(`post_media lookup failed: ${error.code} ${error.message}`);
  return data as MediaRow | null;
}

async function isAuthorActive(supabase: SupabaseServerClient, postId: string) {
  const { data, error } = await supabase
    .from("posts")
    .select("author:profiles!author_id(is_suspended)")
    .eq("id", postId)
    .eq("status", "published")
    .maybeSingle();
  if (error) throw new Error(`posts lookup failed: ${error.code} ${error.message}`);
  const post = data as PostAuthorRow | null;
  return !!post?.author && !post.author.is_suspended;
}

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const { id } = await params;
  const parsed = mediaIdSchema.safeParse(id);
  if (!parsed.success) return fail(404, "not_found", "Media not found");

  const supabase = await createClient();

  let media: MediaRow | null;
  try {
    media = await findAccessibleMedia(supabase, parsed.data);
    if (!media || !(await isAuthorActive(supabase, media.post_id))) {
      return fail(404, "not_found", "Media not found");
    }
  } catch (err) {
    console.error("[api/media] lookup error", { id: parsed.data, err });
    return fail(500, "lookup_failed", "Could not load media");
  }

  const ttl = media.kind === "video" ? VIDEO_TTL_SECONDS : IMAGE_TTL_SECONDS;

  try {
    const signedUrl = await createSignedReadUrl(media.bucket, media.storage_key, ttl);
    return NextResponse.redirect(signedUrl, { status: 302, headers: PRIVATE_HEADERS });
  } catch (err) {
    console.error("[api/media] sign error", { id: parsed.data, err });
    return fail(500, "sign_failed", "Could not load media");
  }
}
