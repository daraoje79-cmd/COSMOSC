import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";

function escapeCsv(value: string | number | null | undefined): string {
  const s = value === null || value === undefined ? "" : String(value);
  if (s.includes(",") || s.includes('"') || s.includes("\n")) {
    return `"${s.replace(/"/g, '""')}"`;
  }
  return s;
}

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

  const format = new URL(request.url).searchParams.get("format") ?? "json";

  const { data, error } = await supabase
    .from("transactions")
    .select(
      "id, reference, type, status, gross_kobo, platform_fee_kobo, net_kobo, currency, created_at, buyer:profiles!buyer_id(username)",
    )
    .eq("creator_id", user.id)
    .order("created_at", { ascending: false })
    .limit(500);

  if (error) {
    return NextResponse.json(
      { error: { code: "fetch_failed", message: "Could not load transactions" } },
      { status: 500 },
    );
  }

  const rows = (data ?? []) as unknown as {
    id: string;
    reference: string;
    type: string;
    status: string;
    gross_kobo: number;
    platform_fee_kobo: number;
    net_kobo: number;
    currency: string;
    created_at: string;
    buyer: { username: string } | null;
  }[];

  if (format === "csv") {
    const header = [
      "Date",
      "Reference",
      "Type",
      "Status",
      "Buyer",
      "Gross (NGN)",
      "Platform Fee (NGN)",
      "Net (NGN)",
      "Currency",
    ].join(",");

    const lines = rows.map((r) =>
      [
        r.created_at,
        r.reference,
        r.type,
        r.status,
        r.buyer?.username ?? "",
        (r.gross_kobo / 100).toFixed(2),
        (r.platform_fee_kobo / 100).toFixed(2),
        (r.net_kobo / 100).toFixed(2),
        r.currency,
      ]
        .map(escapeCsv)
        .join(","),
    );

    return new Response([header, ...lines].join("\n"), {
      headers: {
        "Content-Type": "text/csv; charset=utf-8",
        "Content-Disposition": 'attachment; filename="cosmosc-earnings.csv"',
        "Cache-Control": "private, no-store",
      },
    });
  }

  return NextResponse.json(
    { transactions: rows },
    { headers: { "Cache-Control": "private, no-store" } },
  );
}
