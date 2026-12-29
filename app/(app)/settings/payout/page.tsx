import Link from "next/link";
import { requireCreator } from "@/lib/auth/guards";
import { createClient } from "@/lib/supabase/server";
import { PayoutOnboardingClient } from "@/components/payments/payout-onboarding";

export default async function PayoutSettingsPage() {
  const { profile } = await requireCreator();
  const supabase = await createClient();

  const { data } = await supabase
    .from("creator_settings")
    .select(
      "payout_verified, bank_code, account_last4, account_name, subscription_price_kobo, tips_enabled, min_tip_kobo",
    )
    .eq("creator_id", profile.id)
    .maybeSingle();

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-bold">Payouts & pricing</h1>
        <Link href="/dashboard" className="text-sm text-brand hover:underline">
          Back to dashboard
        </Link>
      </div>
      <PayoutOnboardingClient
        initial={{
          payoutVerified: Boolean(data?.payout_verified),
          bankCode: (data?.bank_code as string | null) ?? null,
          accountLast4: (data?.account_last4 as string | null) ?? null,
          accountName: (data?.account_name as string | null) ?? null,
          subscriptionPriceKobo:
            (data?.subscription_price_kobo as number | null) ?? null,
          tipsEnabled: data?.tips_enabled !== false,
          minTipKobo: (data?.min_tip_kobo as number | null) ?? 10000,
        }}
      />
    </div>
  );
}
