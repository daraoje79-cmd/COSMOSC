import { requireAdmin } from "@/lib/auth/guards";
import { createAdminClient } from "@/lib/supabase/admin";
import { AdminNav } from "@/components/admin/admin-nav";
import {
  AdminReportsClient,
  type AdminReportRow,
} from "@/components/admin/admin-reports-client";

export default async function AdminReportsPage() {
  await requireAdmin();
  const admin = createAdminClient();
  const { data } = await admin
    .from("reports")
    .select("id, reason, details, status, post_id, target_user_id, created_at")
    .order("created_at", { ascending: false })
    .limit(100);

  return (
    <div className="space-y-4">
      <h1 className="text-2xl font-bold">Admin: Reports</h1>
      <AdminNav active="reports" />
      <AdminReportsClient reports={(data ?? []) as AdminReportRow[]} />
    </div>
  );
}
