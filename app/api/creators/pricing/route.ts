import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { creatorPricingSchema } from "@/lib/validation/payments";
import {
  createSubscriptionPlan,
  isPaystackConfigured,
} from "@/lib/payments/paystack";

function fail(status: number, code: string, message: string) {
  return NextResponse.json({ error: { code, message } }, { status });
}

export async function PATCH(request: Request) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return fail(401, "unauthorized", "Please log in");

  const { data: profile } = await supabase
    .from("profiles")
    .select("role, username, is_suspended")
    .eq("id", user.id)
    .single();
  if (!profile || profile.is_suspended || profile.role !== "creator") {
    return fail(403, "forbidden", "Only creators can update pricing");
  }

  const raw = await request.json().catch(() => null);
  const parsed = creatorPricingSchema.safeParse(raw);
  if (!parsed.success) {
    return fail(
      400,
      "invalid_pricing",
      parsed.error.issues[0]?.message ?? "Invalid pricing",
    );
  }
  const v = parsed.data;

  const { data: existing } = await supabase
    .from("creator_settings")
    .select("subscription_price_kobo, paystack_plan_code")
    .eq("creator_id", user.id)
    .maybeSingle();

  let planCode = (existing?.paystack_plan_code as string | null) ?? null;

  // Create a new Paystack plan whenever the monthly subscription price changes (W6-01)
  if (
    v.subscriptionPriceKobo !== null &&
    v.subscriptionPriceKobo !== existing?.subscription_price_kobo &&
    isPaystackConfigured()
  ) {
    try {
      const plan = await createSubscriptionPlan({
        name: `COSMOSC @${profile.username} Monthly`,
        amountKobo: v.subscriptionPriceKobo,
      });
      planCode = plan.plan_code;
    } catch (err) {
      return fail(
        502,
        "plan_failed",
        err instanceof Error ? err.message : "Could not create subscription plan",
      );
    }
  } else if (v.subscriptionPriceKobo === null) {
    planCode = null;
  }

  const { error } = await createAdminClient()
    .from("creator_settings")
    .upsert(
      {
        creator_id: user.id,
        subscription_price_kobo: v.subscriptionPriceKobo,
        tips_enabled: v.tipsEnabled,
        min_tip_kobo: v.minTipKobo,
        paystack_plan_code: planCode,
      },
      { onConflict: "creator_id" },
    );

  if (error) return fail(500, "save_failed", "Could not save pricing");
  return NextResponse.json({ ok: true, planCode });
}
