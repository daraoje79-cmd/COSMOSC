import { requireUser } from "@/lib/auth/guards";
import { createClient } from "@/lib/supabase/server";
import {
  NotificationsList,
  type NotificationItem,
} from "@/components/notifications/notifications-list";

export default async function NotificationsPage() {
  const { profile } = await requireUser();
  const supabase = await createClient();

  const { data } = await supabase
    .from("notifications")
    .select(
      "id, type, post_id, meta, read_at, created_at, actor:profiles!actor_id(username, display_name, avatar_url)",
    )
    .eq("user_id", profile.id)
    .order("created_at", { ascending: false })
    .limit(50);

  return (
    <NotificationsList
      userId={profile.id}
      initialItems={(data ?? []) as unknown as NotificationItem[]}
    />
  );
}
