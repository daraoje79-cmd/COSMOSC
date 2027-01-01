import { requireAdmin } from "@/lib/auth/guards";
import { createAdminClient } from "@/lib/supabase/admin";
import { AdminNav } from "@/components/admin/admin-nav";
import {
  AdminPaymentsClient,
  type AdminTxRow,
  type WebhookErrorRow,
} from "@/components/admin/admin-payments-client";

export default async function AdminPaymentsPage() {
  await requireAdmin();
  const admin = createAdminClient();

  const [txRes, whRes] = await Promise.all([
    admin
      .from("transactions")
      .select(
        "id, reference, type, status, gross_kobo, platform_fee_kobo, net_kobo, created_at",
      )
      .order("created_at", { ascending: false })
      .limit(100),
    admin
      .from("webhook_events")
      .select("id, event_key, event_type, error_message, created_at")
      .eq("status", "failed")
      .order("created_at", { ascending: false })
      .limit(50),
  ]);

  return (
    <div>
      <header className="sticky top-0 z-30 border-b border-border bg-background/80 px-4 py-3 backdrop-blur-md">
        <h1 className="text-lg font-extrabold">Admin: Payments</h1>
      </header>
      <div className="space-y-4 p-4">
        <AdminNav active="payments" />
        <AdminPaymentsClient
          transactions={(txRes.data ?? []) as AdminTxRow[]}
          webhookErrors={(whRes.data ?? []) as WebhookErrorRow[]}
        />
      </div>
    </div>
  );
}
