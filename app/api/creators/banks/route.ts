import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import {
  isPaystackConfigured,
  listNigerianBanks,
} from "@/lib/payments/paystack";

export const dynamic = "force-dynamic";

export async function GET() {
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

  if (!isPaystackConfigured()) {
    return NextResponse.json({ configured: false, banks: [] });
  }

  try {
    const banks = await listNigerianBanks();
    return NextResponse.json({ configured: true, banks });
  } catch (err) {
    return NextResponse.json(
      {
        error: {
          code: "banks_failed",
          message:
            err instanceof Error ? err.message : "Could not load bank list",
        },
      },
      { status: 502 },
    );
  }
}
