import { requireUser } from "@/lib/auth/guards";
import { createClient } from "@/lib/supabase/server";
import { getFeedPage } from "@/lib/feed";
import { FeedClient } from "@/components/feed/feed-client";

export default async function FeedPage() {
  const { profile } = await requireUser();
  const supabase = await createClient();
  const initial = await getFeedPage(supabase, profile.id, { tab: "following" });

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-bold">Feed</h1>
        <span className="text-xs text-muted-foreground">
          @{profile.username}
        </span>
      </div>
      <FeedClient
        initialItems={initial.items}
        initialCursor={initial.nextCursor}
      />
    </div>
  );
}
