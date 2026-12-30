import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { fulfillVerifiedTransaction } from "@/lib/payments/fulfill";
import { isPaystackConfigured } from "@/lib/payments/paystack";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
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

  const reference = new URL(request.url).searchParams.get("reference")?.trim();
  if (!reference || reference.length > 100) {
    return NextResponse.json(
      { error: { code: "invalid_reference", message: "Missing reference" } },
      { status: 400 },
    );
  }

  const admin = createAdminClient();
  const { data: tx } = await admin
    .from("transactions")
    .select("id, buyer_id, creator_id, post_id, type, status, gross_kobo")
    .eq("reference", reference)
    .maybeSingle();

  if (!tx || tx.buyer_id !== user.id) {
    return NextResponse.json(
      { error: { code: "not_found", message: "Transaction not found" } },
      { status: 404 },
    );
  }

  let status = tx.status as string;
  if (status === "pending" && isPaystackConfigured()) {
    try {
      const result = await fulfillVerifiedTransaction(reference);
      status = result.status;
    } catch (err) {
      console.error("[api/pay/verify] verification error", { reference, err });
    }
  }

  const { data: creator } = await admin
    .from("profiles")
    .select("username")
    .eq("id", tx.creator_id)
    .maybeSingle();

  return NextResponse.json(
    {
      status,
      type: tx.type,
      postId: tx.post_id,
      grossKobo: tx.gross_kobo,
      creatorUsername: creator?.username ?? null,
    },
    { headers: { "Cache-Control": "private, no-store" } },
  );
}
