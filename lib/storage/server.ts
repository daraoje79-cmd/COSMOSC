import { createAdminClient } from "@/lib/supabase/admin";

export type StorageBucket = "public" | "private";

// Centralized server-side storage helpers so swapping Supabase Storage for
// Cloudflare R2 later only touches lib/storage.
export async function createSignedReadUrl(
  bucket: StorageBucket,
  storageKey: string,
  ttlSeconds: number,
): Promise<string> {
  if (bucket === "public") {
    return `${process.env.NEXT_PUBLIC_SUPABASE_URL}/storage/v1/object/public/public/${storageKey}`;
  }

  const { data, error } = await createAdminClient()
    .storage.from("private")
    .createSignedUrl(storageKey, ttlSeconds);

  if (error || !data?.signedUrl) {
    throw new Error("Could not sign media URL");
  }

  return data.signedUrl;
}

export async function removeStorageObjects(
  bucket: StorageBucket,
  keys: string[],
): Promise<void> {
  if (keys.length === 0) return;
  const admin = createAdminClient();
  // Supabase remove accepts batches; chunk at 100 to stay well under limits.
  for (let i = 0; i < keys.length; i += 100) {
    const batch = keys.slice(i, i + 100);
    const { error } = await admin.storage.from(bucket).remove(batch);
    if (error) {
      throw new Error(`Storage remove failed (${bucket}): ${error.message}`);
    }
  }
}

export async function moveStorageObject(
  fromBucket: StorageBucket,
  toBucket: StorageBucket,
  storageKey: string,
  contentType?: string,
): Promise<void> {
  if (fromBucket === toBucket) return;
  const admin = createAdminClient();

  const { data: blob, error: dlErr } = await admin.storage
    .from(fromBucket)
    .download(storageKey);
  if (dlErr || !blob) {
    throw new Error(`Storage download failed: ${dlErr?.message ?? "empty"}`);
  }

  const { error: upErr } = await admin.storage
    .from(toBucket)
    .upload(storageKey, blob, {
      contentType: contentType || blob.type || "application/octet-stream",
      cacheControl: "31536000",
      upsert: true,
    });
  if (upErr) {
    throw new Error(`Storage upload failed: ${upErr.message}`);
  }

  const { error: rmErr } = await admin.storage
    .from(fromBucket)
    .remove([storageKey]);
  if (rmErr) {
    throw new Error(`Storage cleanup failed: ${rmErr.message}`);
  }
}

export type StoredObject = {
  key: string;
  createdAt: string | null;
};

// Lists objects inside per-user top-level folders (<userId>/<file>).
export async function listUserBucketObjects(
  bucket: StorageBucket,
): Promise<StoredObject[]> {
  const admin = createAdminClient();
  const results: StoredObject[] = [];

  const { data: folders, error: folderErr } = await admin.storage
    .from(bucket)
    .list("", { limit: 1000 });
  if (folderErr || !folders) {
    throw new Error(
      `Storage list folders failed (${bucket}): ${folderErr?.message ?? "empty"}`,
    );
  }

  for (const entry of folders) {
    // Top-level entries without an id are virtual folders (userId prefixes).
    if (entry.id !== null) {
      results.push({ key: entry.name, createdAt: entry.created_at ?? null });
      continue;
    }

    let offset = 0;
    const pageSize = 500;
    while (true) {
      const { data: files, error: fileErr } = await admin.storage
        .from(bucket)
        .list(entry.name, { limit: pageSize, offset });
      if (fileErr || !files) break;

      for (const f of files) {
        if (f.id !== null) {
          results.push({
            key: `${entry.name}/${f.name}`,
            createdAt: f.created_at ?? null,
          });
        }
      }
      if (files.length < pageSize) break;
      offset += pageSize;
    }
  }

  return results;
}
