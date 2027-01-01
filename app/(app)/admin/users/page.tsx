import { requireAdmin } from "@/lib/auth/guards";
import { createAdminClient } from "@/lib/supabase/admin";
import { AdminNav } from "@/components/admin/admin-nav";
import {
  AdminUsersClient,
  type AdminUserRow,
} from "@/components/admin/admin-users-client";

export default async function AdminUsersPage() {
  await requireAdmin();
  const admin = createAdminClient();
  const { data } = await admin
    .from("profiles")
    .select(
      "id, username, display_name, role, is_suspended, follower_count, created_at",
    )
    .order("created_at", { ascending: false })
    .limit(100);

  return (
    <div>
      <header className="sticky top-0 z-30 border-b border-border bg-background/80 px-4 py-3 backdrop-blur-md">
        <h1 className="text-lg font-extrabold">Admin: Users</h1>
      </header>
      <div className="space-y-4 p-4">
        <AdminNav active="users" />
        <AdminUsersClient users={(data ?? []) as AdminUserRow[]} />
      </div>
    </div>
  );
}
