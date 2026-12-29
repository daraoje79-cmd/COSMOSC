import { NextResponse } from "next/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { verifyWebhookSignature } from "@/lib/payments/paystack";
import { fulfillVerifiedTransaction } from "@/lib/payments/fulfill";

export const dynamic = "force-dynamic";

const GRACE_DAYS_MS = 3 * 24 * 60 * 60 * 1000;

export async function POST(request: Request) {
  const rawBody = await request.text();
  const signature = request.headers.get("x-paystack-signature");

  if (!verifyWebhookSignature(rawBody, signature)) {
    return NextResponse.json(
      { error: { code: "invalid_signature", message: "Invalid signature" } },
      { status: 401 },
    );
  }

  let payload: { event?: string; data?: Record<string, unknown> };
  try {
    payload = JSON.parse(rawBody);
  } catch {
    return NextResponse.json(
      { error: { code: "invalid_json", message: "Invalid payload" } },
      { status: 400 },
    );
  }

  const eventType = payload.event ?? "unknown";
  const data = payload.data ?? {};
  const dataId =
    (data.reference as string | undefined) ??
    (data.subscription_code as string | undefined) ??
    String(data.id ?? crypto.randomUUID());
  const eventKey = `${eventType}:${dataId}`;

  const admin = createAdminClient();

  // Idempotency guard via unique webhook_events.event_key
  const { error: insertErr } = await admin.from("webhook_events").insert({
    event_key: eventKey,
    event_type: eventType,
    payload,
    status: "processed",
  });
  if (insertErr) {
    if (insertErr.code === "23505") {
      return NextResponse.json({ ok: true, duplicate: true });
    }
    return NextResponse.json(
      { error: { code: "log_failed", message: "Could not log webhook" } },
      { status: 500 },
    );
  }

  try {
    switch (eventType) {
      case "charge.success": {
        const reference = data.reference as string | undefined;
        if (reference) {
          await fulfillVerifiedTransaction(reference);
        }
        break;
      }

      case "subscription.create": {
        const subCode = data.subscription_code as string | undefined;
        const emailToken = data.email_token as string | undefined;
        const nextDate = data.next_payment_date as string | undefined;
        const meta = (data.metadata ?? {}) as Record<string, unknown>;
        const subscriberId = meta.buyerId as string | undefined;
        const creatorId = meta.creatorId as string | undefined;

        if (subscriberId && creatorId) {
          await admin.from("subscriptions").upsert(
            {
              subscriber_id: subscriberId,
              creator_id: creatorId,
              status: "active",
              paystack_sub_code: subCode ?? null,
              paystack_email_token: emailToken ?? null,
              current_period_end:
                nextDate ??
                new Date(Date.now() + 30 * 24 * 60 * 60 * 1000).toISOString(),
              grace_until: null,
            },
            { onConflict: "subscriber_id,creator_id" },
          );
        }
        break;
      }

      case "invoice.payment_failed": {
        const sub = (data.subscription ?? {}) as Record<string, unknown>;
        const subCode = sub.subscription_code as string | undefined;
        if (subCode) {
          await admin
            .from("subscriptions")
            .update({
              status: "past_due",
              grace_until: new Date(Date.now() + GRACE_DAYS_MS).toISOString(),
            })
            .eq("paystack_sub_code", subCode);
        }
        break;
      }

      case "subscription.not_renew": {
        const subCode = data.subscription_code as string | undefined;
        if (subCode) {
          await admin
            .from("subscriptions")
            .update({ status: "non_renewing" })
            .eq("paystack_sub_code", subCode);
        }
        break;
      }

      case "subscription.disable": {
        const subCode = data.subscription_code as string | undefined;
        if (subCode) {
          await admin
            .from("subscriptions")
            .update({ status: "cancelled", grace_until: null })
            .eq("paystack_sub_code", subCode);
        }
        break;
      }

      case "refund.processed": {
        const ref = data.transaction_reference as string | undefined;
        if (ref) {
          const { data: tx } = await admin
            .from("transactions")
            .update({ status: "refunded" })
            .eq("reference", ref)
            .select("id, type, buyer_id, creator_id, post_id")
            .maybeSingle();

          if (tx) {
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
          }
        }
        break;
      }
    }
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    await admin
      .from("webhook_events")
      .update({ status: "failed", error_message: message })
      .eq("event_key", eventKey);
    return NextResponse.json(
      { error: { code: "webhook_error", message: "Processing failed" } },
      { status: 500 },
    );
  }

  return NextResponse.json({ ok: true });
}
