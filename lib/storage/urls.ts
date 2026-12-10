type MediaRef = { id: string; bucket: string; storage_key: string };

export function mediaUrl(m: MediaRef) {
  if (m.bucket === "public") {
    return `${process.env.NEXT_PUBLIC_SUPABASE_URL}/storage/v1/object/public/public/${m.storage_key}`;
  }
  return `/api/media/${m.id}`;
}