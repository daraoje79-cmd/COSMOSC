import { NextResponse } from "next/server";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";

const searchSchema = z.object({
  q: z.string().trim().max(80).default(""),
  category: z.string().trim().max(40).default(""),
});

export async function GET(request: Request) {
  const url = new URL(request.url);
  const parsed = searchSchema.safeParse({
    q: url.searchParams.get("q") ?? "",
    category: url.searchParams.get("category") ?? "",
  });
  if (!parsed.success) {
    return NextResponse.json(
      { error: { code: "invalid_query", message: "Invalid search query" } },
      { status: 400 },
    );
  }

  const supabase = await createClient();
  const { data, error } = await supabase.rpc("search_creators", {
    p_query: parsed.data.q,
    p_category: parsed.data.category || null,
    p_limit: 24,
  });

  if (error) {
    return NextResponse.json(
      { error: { code: "search_failed", message: "Could not search creators" } },
      { status: 500 },
    );
  }

  return NextResponse.json({ creators: data ?? [] });
}
