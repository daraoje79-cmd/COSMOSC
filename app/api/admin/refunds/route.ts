import { NextResponse } from "next/server";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { createRefund, isPaystackConfigured } from "@/lib/payments/paystack";

const refundSchema = z.object({
  reference: z.string().trim().min(3).max(100),
  reason: z.string().trim().max(300).optional(),
});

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

  const { data: me } = await supabase
    .from("profiles")
    .select("role, is_suspended")
    .eq("id", user.id)
    .single();
  if (!me || me.is_suspended || me.role !== "admin") {
    return NextResponse.json(
      { error: { code: "forbidden", message: "Admin access required" } },
      { status: 403 },
    );
  }

  const raw = await request.json().catch(() => null);
  const parsed = refundSchema.safeParse(raw);
  if (!parsed.success) {
    return NextResponse.json(
      { error: { code: "invalid_body", message: "Invalid refund request" } },
      { status: 400 },
    );
  }

  const admin = createAdminClient();
  const { data: tx } = await admin
    .from("transactions")
    .select("id, reference, type, status, buyer_id, creator_id, post_id")
    .eq("reference", parsed.data.reference)
    .maybeSingle();

  if (!tx || tx.status !== "success") {
    return NextResponse.json(
      { error: { code: "not_refundable", message: "Successful transaction not found" } },
      { status: 404 },
    );
  }

  if (isPaystackConfigured()) {
    try {
      await createRefund(tx.reference as string);
    } catch (err) {
      return NextResponse.json(
        {
          error: {
            code: "paystack_refund_failed",
            message:
              err instanceof Error ? err.message : "Paystack refund failed",
          },
        },
        { status: 502 },
      );
    }
  }

  await admin
    .from("transactions")
    .update({ status: "refunded" })
    .eq("id", tx.id);

  // Revoke access immediately on refund (W7-03)
  if (tx.type === "unlock" && tx.post_id) {
    await admin
      .from("purchases")
      .delete()
      .eq("buyer_id", tx.buyer_id)
      .eq("post_id", tx.post_id);
  } else if (tx.type === "subscription") {
    await admin
      .from("subscriptions")
      .update({ status: "cancelled", grace_until: null })
      .eq("subscriber_id", tx.buyer_id)
      .eq("creator_id", tx.creator_id);
  }

  await admin.from("audit_log").insert({
    actor_id: user.id,
    action: "transaction.refund",
    target_type: "transaction",
    target_id: tx.id as string,
    details: {
      reference: tx.reference,
      reason: parsed.data.reason ?? "",
    },
  });

  return NextResponse.json({ ok: true });
}
