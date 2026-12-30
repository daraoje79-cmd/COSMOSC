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
    <div className="space-y-4">
      <h1 className="text-2xl font-bold">Admin: Users</h1>
      <AdminNav active="users" />
      <AdminUsersClient users={(data ?? []) as AdminUserRow[]} />
    </div>
  );
}
