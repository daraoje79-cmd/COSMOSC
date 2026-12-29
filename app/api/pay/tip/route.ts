import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { tipSchema } from "@/lib/validation/payments";
import { calculateFees } from "@/lib/payments/fees";
import {
  initializeTransaction,
  isPaystackConfigured,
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
      "Payments will go live once Paystack API keys are added.",
    );
  }

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user || !user.email) return fail(401, "unauthorized", "Please log in");

  if (!(await allow(paymentLimit, user.id))) {
    return fail(429, "rate_limited", "Too many payment attempts. Try shortly.");
  }

  const raw = await request.json().catch(() => null);
  const parsed = tipSchema.safeParse(raw);
  if (!parsed.success) {
    return fail(400, "invalid_tip", parsed.error.issues[0]?.message ?? "Invalid tip");
  }
  const { creatorId, amountKobo } = parsed.data;
  if (creatorId === user.id) {
    return fail(400, "self_payment", "You cannot tip yourself");
  }

  const admin = createAdminClient();
  const { data: settings } = await admin
    .from("creator_settings")
    .select("tips_enabled, min_tip_kobo, payout_verified, paystack_subaccount_code")
    .eq("creator_id", creatorId)
    .maybeSingle();

  if (
    !settings ||
    !settings.tips_enabled ||
    !settings.payout_verified ||
    !settings.paystack_subaccount_code
  ) {
    return fail(400, "creator_not_ready", "This creator cannot receive tips yet");
  }
  if (amountKobo < (settings.min_tip_kobo as number)) {
    return fail(
      400,
      "below_min_tip",
      `Minimum tip is ₦${((settings.min_tip_kobo as number) / 100).toLocaleString("en-NG")}`,
    );
  }

  const fees = calculateFees(amountKobo);
  const reference = `tip_${crypto.randomUUID().replace(/-/g, "")}`;

  const { error: txErr } = await admin.from("transactions").insert({
    reference,
    buyer_id: user.id,
    creator_id: creatorId,
    type: "tip",
    status: "pending",
    gross_kobo: fees.grossKobo,
    platform_fee_kobo: fees.platformFeeKobo,
    net_kobo: fees.netKobo,
    currency: "NGN",
    metadata: { type: "tip", creatorId, buyerId: user.id },
  });
  if (txErr) return fail(500, "tx_failed", "Could not start payment");

  const appUrl = process.env.NEXT_PUBLIC_APP_URL ?? "http://localhost:3000";
  try {
    const init = await initializeTransaction({
      email: user.email,
      amountKobo: fees.grossKobo,
      reference,
      callbackUrl: `${appUrl}/pay/return?reference=${encodeURIComponent(reference)}`,
      subaccountCode: settings.paystack_subaccount_code as string,
      transactionChargeKobo: fees.platformFeeKobo,
      metadata: { type: "tip", creatorId, buyerId: user.id },
    });
    return NextResponse.json({
      authorizationUrl: init.authorization_url,
      reference,
    });
  } catch (err) {
    await admin
      .from("transactions")
      .update({ status: "failed" })
      .eq("reference", reference);
    return fail(
      502,
      "paystack_failed",
      err instanceof Error ? err.message : "Could not reach Paystack",
    );
  }
}
