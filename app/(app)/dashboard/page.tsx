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
    <div>
      <header className="sticky top-0 z-30 border-b border-border bg-background/80 px-4 py-3 backdrop-blur-md">
        <h1 className="text-lg font-extrabold">Creator Studio</h1>
      </header>
      <div className="p-4">
        <CreatorDashboardClient payoutVerified={Boolean(data?.payout_verified)} />
      </div>
    </div>
  );
}
