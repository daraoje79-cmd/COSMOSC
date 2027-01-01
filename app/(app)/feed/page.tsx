import { requireUser } from "@/lib/auth/guards";
import { createClient } from "@/lib/supabase/server";
import { getFeedPage } from "@/lib/feed";
import { FeedClient } from "@/components/feed/feed-client";

export default async function FeedPage() {
  const { profile } = await requireUser();
  const supabase = await createClient();
  const initial = await getFeedPage(supabase, profile.id, { tab: "following" });

  return (
    <FeedClient
      initialItems={initial.items}
      initialCursor={initial.nextCursor}
      canCompose={profile.role === "creator" || profile.role === "admin"}
      displayName={profile.display_name}
    />
  );
}
