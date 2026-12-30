import { requireCreator } from "@/lib/auth/guards";
import { createClient } from "@/lib/supabase/server";
import { CreatorDashboardClient } from "@/components/dashboard/creator-dashboard";

export default async function DashboardPage() {
  const { profile } = await requireCreator();
  const supabase = await createClient();

  const { data } = await supabase
    .from("creator_settings")
    .select("payout_verified")
    .eq("creator_id", profile.id)
    .maybeSingle();

  return (
    <CreatorDashboardClient payoutVerified={Boolean(data?.payout_verified)} />
  );
}
