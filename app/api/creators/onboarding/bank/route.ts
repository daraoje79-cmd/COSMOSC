import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { payoutOnboardingSchema } from "@/lib/validation/payments";
import { getPlatformFeeBps } from "@/lib/payments/fees";
import {
  createSubaccount,
  isPaystackConfigured,
  resolveBankAccount,
} from "@/lib/payments/paystack";
import { allow, paymentLimit } from "@/lib/ratelimit";

function fail(status: number, code: string, message: string) {
  return NextResponse.json({ error: { code, message } }, { status });
}

export async function POST(request: Request) {
  if (!isPaystackConfigured()) {
    return fail(
      503,
      "payments_not_configured",
      "Paystack API keys are not configured yet.",
    );
  }

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return fail(401, "unauthorized", "Please log in");

  const { data: profile } = await supabase
    .from("profiles")
    .select("role, display_name, is_suspended")
    .eq("id", user.id)
    .single();
  if (!profile || profile.is_suspended || profile.role !== "creator") {
    return fail(403, "forbidden", "Only creators can set up payouts");
  }

  if (!(await allow(paymentLimit, user.id))) {
    return fail(429, "rate_limited", "Too many attempts. Try again shortly.");
  }

  const raw = await request.json().catch(() => null);
  const parsed = payoutOnboardingSchema.safeParse(raw);
  if (!parsed.success) {
    return fail(
      400,
      "invalid_bank",
      parsed.error.issues[0]?.message ?? "Invalid bank details",
    );
  }

  try {
    const resolved = await resolveBankAccount(
      parsed.data.accountNumber,
      parsed.data.bankCode,
    );

    const sub = await createSubaccount({
      businessName: profile.display_name,
      bankCode: parsed.data.bankCode,
      accountNumber: parsed.data.accountNumber,
      percentageCharge: getPlatformFeeBps() / 100,
    });

    // Store only subaccount code, bank code, last 4 digits, and account name (never full account number)
    const last4 = parsed.data.accountNumber.slice(-4);
    const { error } = await createAdminClient()
      .from("creator_settings")
      .upsert(
        {
          creator_id: user.id,
          bank_code: parsed.data.bankCode,
          account_last4: last4,
          account_name: resolved.account_name,
          paystack_subaccount_code: sub.subaccount_code,
          payout_verified: true,
        },
        { onConflict: "creator_id" },
      );

    if (error) return fail(500, "save_failed", "Could not save payout details");

    return NextResponse.json({
      payoutVerified: true,
      accountName: resolved.account_name,
      accountLast4: last4,
    });
  } catch (err) {
    return fail(
      400,
      "verification_failed",
      err instanceof Error ? err.message : "Could not verify bank account",
    );
  }
}
