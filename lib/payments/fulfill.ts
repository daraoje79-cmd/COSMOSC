import { createAdminClient } from "@/lib/supabase/admin";
import { verifyTransaction } from "@/lib/payments/paystack";
import { sendPaymentReceipts } from "@/lib/email/resend";

type TxRow = {
  id: string;
  reference: string;
  buyer_id: string;
  creator_id: string;
  post_id: string | null;
  type: "tip" | "subscription" | "unlock";
  status: "pending" | "success" | "failed" | "refunded";
  gross_kobo: number;
  net_kobo: number;
  currency: string;
};

// Idempotent fulfillment: verifies the transaction directly with Paystack,
// validates amount + currency + reference, marks success, grants entitlement,
// notifies the creator, and sends Resend email receipts.
export async function fulfillVerifiedTransaction(reference: string): Promise<{
  status: TxRow["status"];
  tx: TxRow | null;
}> {
  const admin = createAdminClient();
  const { data } = await admin
    .from("transactions")
    .select(
      "id, reference, buyer_id, creator_id, post_id, type, status, gross_kobo, net_kobo, currency",
    )
    .eq("reference", reference)
    .maybeSingle();

  const tx = data as TxRow | null;
  if (!tx) return { status: "failed", tx: null };
  if (tx.status === "success" || tx.status === "refunded") {
    return { status: tx.status, tx };
  }

  const verified = await verifyTransaction(reference);
  if (verified.status === "failed" || verified.status === "abandoned") {
    await admin
      .from("transactions")
      .update({ status: "failed", paystack_tx_id: String(verified.id) })
      .eq("id", tx.id)
      .eq("status", "pending");
    return { status: "failed", tx: { ...tx, status: "failed" } };
  }

  if (verified.status !== "success") {
    return { status: "pending", tx };
  }

  // Strict server-side integrity check before granting any entitlement
  if (
    verified.reference !== tx.reference ||
    verified.amount !== tx.gross_kobo ||
    verified.currency !== tx.currency
  ) {
    throw new Error(
      `Paystack verification mismatch for ${tx.reference}: expected ${tx.gross_kobo} ${tx.currency}, got ${verified.amount} ${verified.currency}`,
    );
  }

  // Conditional update ensures fulfillment side effects run at most once
  const { data: updated } = await admin
    .from("transactions")
    .update({ status: "success", paystack_tx_id: String(verified.id) })
    .eq("id", tx.id)
    .eq("status", "pending")
    .select("id")
    .maybeSingle();

  if (!updated) {
    return { status: "success", tx: { ...tx, status: "success" } };
  }

  // Grant entitlement
  if (tx.type === "unlock" && tx.post_id) {
    await admin.from("purchases").upsert(
      {
        buyer_id: tx.buyer_id,
        post_id: tx.post_id,
        transaction_id: tx.id,
      },
      { onConflict: "buyer_id,post_id" },
    );
  } else if (tx.type === "subscription") {
    const periodEnd = new Date(Date.now() + 30 * 24 * 60 * 60 * 1000).toISOString();
    await admin.from("subscriptions").upsert(
      {
        subscriber_id: tx.buyer_id,
        creator_id: tx.creator_id,
        status: "active",
        current_period_end: periodEnd,
        grace_until: null,
      },
      { onConflict: "subscriber_id,creator_id" },
    );
  }

  // In-app notification to creator
  await admin.from("notifications").insert({
    user_id: tx.creator_id,
    actor_id: tx.buyer_id,
    type: tx.type === "subscription" ? "subscription" : "tip",
    post_id: tx.post_id,
    meta: { amount_kobo: tx.gross_kobo, tx_type: tx.type },
  });

  // Email receipts via Resend (best-effort)
  const [profilesRes, buyerAuth, creatorAuth] = await Promise.all([
    admin
      .from("profiles")
      .select("id, username")
      .in("id", [tx.buyer_id, tx.creator_id]),
    admin.auth.admin.getUserById(tx.buyer_id),
    admin.auth.admin.getUserById(tx.creator_id),
  ]);

  const names = new Map(
    ((profilesRes.data ?? []) as { id: string; username: string }[]).map((p) => [
      p.id,
      p.username,
    ]),
  );

  await sendPaymentReceipts({
    type: tx.type,
    reference: tx.reference,
    grossKobo: tx.gross_kobo,
    netKobo: tx.net_kobo,
    buyerEmail: buyerAuth.data.user?.email ?? null,
    creatorEmail: creatorAuth.data.user?.email ?? null,
    buyerUsername: names.get(tx.buyer_id) ?? "fan",
    creatorUsername: names.get(tx.creator_id) ?? "creator",
  });

  return { status: "success", tx: { ...tx, status: "success" } };
}
