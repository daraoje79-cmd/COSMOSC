import Link from "next/link";
import { ArrowLeft } from "lucide-react";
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
    <div>
      <header className="sticky top-0 z-30 flex items-center gap-5 border-b border-border bg-background/80 px-4 py-3 backdrop-blur-md">
        <Link
          href="/dashboard"
          aria-label="Back to dashboard"
          className="flex size-9 items-center justify-center rounded-full transition-colors hover:bg-white/[0.08]"
        >
          <ArrowLeft className="size-5" />
        </Link>
        <h1 className="text-lg font-extrabold">Payouts & pricing</h1>
      </header>

      <div className="p-4">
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
    </div>
  );
}
