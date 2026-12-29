import { timingSafeEqual } from "node:crypto";
import { NextResponse } from "next/server";
import { createAdminClient } from "@/lib/supabase/admin";
import {
  listUserBucketObjects,
  removeStorageObjects,
  type StorageBucket,
} from "@/lib/storage/server";

export const dynamic = "force-dynamic";

const ABANDONED_AGE_MS = 24 * 60 * 60 * 1000;

function isAuthorized(request: Request): boolean {
  const secret = process.env.CRON_SECRET;
  if (!secret) return false;

  const header = request.headers.get("authorization") ?? "";
  const expected = `Bearer ${secret}`;
  if (header.length !== expected.length) return false;

  return timingSafeEqual(Buffer.from(header), Buffer.from(expected));
}

function extractPublicKey(url: string | null): string | null {
  if (!url) return null;
  const marker = "/storage/v1/object/public/public/";
  const idx = url.indexOf(marker);
  if (idx === -1) return null;
  return url.slice(idx + marker.length);
}

// Daily cleanup job (vercel.json):
// 1. Removes storage files + post_media rows for all soft-deleted posts.
// 2. Removes unreferenced uploads older than 24 h (abandoned composer uploads
//    and replaced avatars/banners).
export async function GET(request: Request) {
  if (!isAuthorized(request)) {
    return NextResponse.json(
      { error: { code: "unauthorized", message: "Unauthorized" } },
      { status: 401 },
    );
  }

  const admin = createAdminClient();
  const errors: string[] = [];
  let deletedPostMedia = 0;
  let deletedAbandoned = 0;

  // Step 1: Purge media belonging to soft-deleted posts
  const { data: deletedPosts, error: dpErr } = await admin
    .from("posts")
    .select("id")
    .eq("status", "deleted");

  if (dpErr) {
    errors.push(`deleted_posts_query: ${dpErr.message}`);
  } else if (deletedPosts && deletedPosts.length > 0) {
    const postIds = deletedPosts.map((p) => p.id as string);
    const { data: deadMedia, error: dmErr } = await admin
      .from("post_media")
      .select("id, bucket, storage_key")
      .in("post_id", postIds);

    if (dmErr) {
      errors.push(`dead_media_query: ${dmErr.message}`);
    } else if (deadMedia && deadMedia.length > 0) {
      const byBucket: Record<StorageBucket, string[]> = {
        public: [],
        private: [],
      };
      for (const m of deadMedia) {
        const b = m.bucket as StorageBucket;
        if (b === "public" || b === "private") {
          byBucket[b].push(m.storage_key as string);
        }
      }

      for (const bucket of ["public", "private"] as const) {
        try {
          await removeStorageObjects(bucket, byBucket[bucket]);
          deletedPostMedia += byBucket[bucket].length;
        } catch (err) {
          errors.push(err instanceof Error ? err.message : String(err));
        }
      }

      const deadIds = deadMedia.map((m) => m.id as string);
      const { error: delRowErr } = await admin
        .from("post_media")
        .delete()
        .in("id", deadIds);
      if (delRowErr) {
        errors.push(`dead_media_rows_delete: ${delRowErr.message}`);
      }
    }
  }

  // Step 2: Purge abandoned uploads older than 24 h
  const referenced = new Set<string>();
  const { data: allMedia } = await admin
    .from("post_media")
    .select("bucket, storage_key");
  for (const m of allMedia ?? []) {
    referenced.add(`${m.bucket}:${m.storage_key}`);
  }

  const { data: allProfiles } = await admin
    .from("profiles")
    .select("avatar_url, banner_url");
  for (const p of allProfiles ?? []) {
    const avatarKey = extractPublicKey(p.avatar_url as string | null);
    const bannerKey = extractPublicKey(p.banner_url as string | null);
    if (avatarKey) referenced.add(`public:${avatarKey}`);
    if (bannerKey) referenced.add(`public:${bannerKey}`);
  }

  const cutoff = Date.now() - ABANDONED_AGE_MS;

  for (const bucket of ["public", "private"] as const) {
    try {
      const objects = await listUserBucketObjects(bucket);
      const staleKeys = objects
        .filter((obj) => {
          if (referenced.has(`${bucket}:${obj.key}`)) return false;
          if (!obj.createdAt) return false;
          const ts = Date.parse(obj.createdAt);
          return Number.isFinite(ts) && ts < cutoff;
        })
        .map((obj) => obj.key);

      await removeStorageObjects(bucket, staleKeys);
      deletedAbandoned += staleKeys.length;
    } catch (err) {
      errors.push(err instanceof Error ? err.message : String(err));
    }
  }

  return NextResponse.json({
    ok: errors.length === 0,
    deletedPostMedia,
    deletedAbandoned,
    errors,
  });
}
