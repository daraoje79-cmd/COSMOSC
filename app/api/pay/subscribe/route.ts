import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { subscribeSchema } from "@/lib/validation/payments";
import { calculateFees } from "@/lib/payments/fees";
import {
  createSubscriptionPlan,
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
  const parsed = subscribeSchema.safeParse(raw);
  if (!parsed.success) return fail(400, "invalid_creator", "Invalid creator");

  const { creatorId } = parsed.data;
  if (creatorId === user.id) {
    return fail(400, "self_payment", "You cannot subscribe to yourself");
  }

  const admin = createAdminClient();
  const [{ data: settings }, { data: creatorProfile }] = await Promise.all([
    admin
      .from("creator_settings")
      .select(
        "subscription_price_kobo, payout_verified, paystack_subaccount_code, paystack_plan_code",
      )
      .eq("creator_id", creatorId)
      .maybeSingle(),
    admin
      .from("profiles")
      .select("username")
      .eq("id", creatorId)
      .maybeSingle(),
  ]);

  if (
    !settings ||
    !settings.payout_verified ||
    !settings.paystack_subaccount_code ||
    !settings.subscription_price_kobo
  ) {
    return fail(
      400,
      "subscriptions_unavailable",
      "This creator has not enabled subscriptions yet",
    );
  }

  const priceKobo = settings.subscription_price_kobo as number;
  let planCode = settings.paystack_plan_code as string | null;

  // Lazily create Paystack plan if pricing was saved before Paystack keys were added
  if (!planCode) {
    try {
      const plan = await createSubscriptionPlan({
        name: `COSMOSC @${creatorProfile?.username ?? "creator"} Monthly`,
        amountKobo: priceKobo,
      });
      planCode = plan.plan_code;
      await admin
        .from("creator_settings")
        .update({ paystack_plan_code: planCode })
        .eq("creator_id", creatorId);
    } catch (err) {
      return fail(
        502,
        "plan_failed",
        err instanceof Error ? err.message : "Could not initialize plan",
      );
    }
  }

  const fees = calculateFees(priceKobo);
  const reference = `sub_${crypto.randomUUID().replace(/-/g, "")}`;

  const { error: txErr } = await admin.from("transactions").insert({
    reference,
    buyer_id: user.id,
    creator_id: creatorId,
    type: "subscription",
    status: "pending",
    gross_kobo: fees.grossKobo,
    platform_fee_kobo: fees.platformFeeKobo,
    net_kobo: fees.netKobo,
    currency: "NGN",
    metadata: { type: "subscription", creatorId, buyerId: user.id },
  });
  if (txErr) return fail(500, "tx_failed", "Could not start subscription");

  const appUrl = process.env.NEXT_PUBLIC_APP_URL ?? "http://localhost:3000";
  try {
    const init = await initializeTransaction({
      email: user.email,
      amountKobo: fees.grossKobo,
      reference,
      callbackUrl: `${appUrl}/pay/return?reference=${encodeURIComponent(reference)}`,
      subaccountCode: settings.paystack_subaccount_code as string,
      transactionChargeKobo: fees.platformFeeKobo,
      planCode,
      metadata: { type: "subscription", creatorId, buyerId: user.id },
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
