import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { cancelSubscriptionSchema } from "@/lib/validation/payments";
import {
  disableSubscription,
  isPaystackConfigured,
} from "@/lib/payments/paystack";

export async function POST(request: Request) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) {
    return NextResponse.json(
      { error: { code: "unauthorized", message: "Please log in" } },
      { status: 401 },
    );
  }

  const raw = await request.json().catch(() => null);
  const parsed = cancelSubscriptionSchema.safeParse(raw);
  if (!parsed.success) {
    return NextResponse.json(
      { error: { code: "invalid_creator", message: "Invalid creator" } },
      { status: 400 },
    );
  }

  const admin = createAdminClient();
  const { data: sub } = await admin
    .from("subscriptions")
    .select("id, status, paystack_sub_code, paystack_email_token")
    .eq("subscriber_id", user.id)
    .eq("creator_id", parsed.data.creatorId)
    .maybeSingle();

  if (!sub || sub.status === "cancelled") {
    return NextResponse.json(
      { error: { code: "not_found", message: "Active subscription not found" } },
      { status: 404 },
    );
  }

  if (
    isPaystackConfigured() &&
    sub.paystack_sub_code &&
    sub.paystack_email_token
  ) {
    try {
      await disableSubscription({
        code: sub.paystack_sub_code as string,
        emailToken: sub.paystack_email_token as string,
      });
    } catch (err) {
      return NextResponse.json(
        {
          error: {
            code: "cancel_failed",
            message:
              err instanceof Error ? err.message : "Could not cancel renewal",
          },
        },
        { status: 502 },
      );
    }
  }

  // Keep access until current_period_end (W6-05)
  await admin
    .from("subscriptions")
    .update({ status: "non_renewing" })
    .eq("id", sub.id);

  return NextResponse.json({ status: "non_renewing" });
}
