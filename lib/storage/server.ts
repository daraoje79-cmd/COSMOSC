import { createAdminClient } from "@/lib/supabase/admin";

// Centralized server-side media read URL generation so swapping Supabase
// Storage for Cloudflare R2 later only touches lib/storage.
export async function createSignedReadUrl(
  bucket: "public" | "private",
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
