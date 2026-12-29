import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { unlockSchema } from "@/lib/validation/payments";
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
  const parsed = unlockSchema.safeParse(raw);
  if (!parsed.success) return fail(400, "invalid_post", "Invalid post");

  const admin = createAdminClient();
  const { data: post } = await admin
    .from("posts")
    .select("id, author_id, visibility, price_kobo, status")
    .eq("id", parsed.data.postId)
    .eq("status", "published")
    .maybeSingle();

  if (!post || post.visibility !== "paid" || !post.price_kobo) {
    return fail(404, "not_found", "Paid post not found");
  }
  if (post.author_id === user.id) {
    return fail(400, "self_payment", "You already own this post");
  }

  const { data: existingPurchase } = await admin
    .from("purchases")
    .select("id")
    .eq("buyer_id", user.id)
    .eq("post_id", post.id)
    .maybeSingle();
  if (existingPurchase) {
    return fail(409, "already_unlocked", "You have already unlocked this post");
  }

  const { data: settings } = await admin
    .from("creator_settings")
    .select("payout_verified, paystack_subaccount_code")
    .eq("creator_id", post.author_id)
    .maybeSingle();

  if (!settings?.payout_verified || !settings.paystack_subaccount_code) {
    return fail(
      400,
      "creator_not_ready",
      "This creator has not verified payouts yet",
    );
  }

  // Price is ALWAYS read server-side from posts.price_kobo
  const fees = calculateFees(post.price_kobo as number);
  const reference = `unl_${crypto.randomUUID().replace(/-/g, "")}`;

  const { error: txErr } = await admin.from("transactions").insert({
    reference,
    buyer_id: user.id,
    creator_id: post.author_id,
    post_id: post.id,
    type: "unlock",
    status: "pending",
    gross_kobo: fees.grossKobo,
    platform_fee_kobo: fees.platformFeeKobo,
    net_kobo: fees.netKobo,
    currency: "NGN",
    metadata: {
      type: "unlock",
      postId: post.id,
      creatorId: post.author_id,
      buyerId: user.id,
    },
  });
  if (txErr) return fail(500, "tx_failed", "Could not start unlock payment");

  const appUrl = process.env.NEXT_PUBLIC_APP_URL ?? "http://localhost:3000";
  try {
    const init = await initializeTransaction({
      email: user.email,
      amountKobo: fees.grossKobo,
      reference,
      callbackUrl: `${appUrl}/pay/return?reference=${encodeURIComponent(reference)}`,
      subaccountCode: settings.paystack_subaccount_code as string,
      transactionChargeKobo: fees.platformFeeKobo,
      metadata: {
        type: "unlock",
        postId: post.id,
        creatorId: post.author_id,
        buyerId: user.id,
      },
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
