import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { feedQuerySchema } from "@/lib/validation/engagement";
import { getFeedPage } from "@/lib/feed";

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

  const url = new URL(request.url);
  const parsed = feedQuerySchema.safeParse({
    tab: url.searchParams.get("tab") ?? undefined,
    cursor: url.searchParams.get("cursor") ?? undefined,
    category: url.searchParams.get("category") ?? undefined,
  });
  if (!parsed.success) {
    return NextResponse.json(
      { error: { code: "invalid_query", message: "Invalid feed query" } },
      { status: 400 },
    );
  }

  const page = await getFeedPage(supabase, user.id, {
    tab: parsed.data.tab,
    cursor: parsed.data.cursor,
    category: parsed.data.category || undefined,
  });

  return NextResponse.json(page, {
    headers: { "Cache-Control": "private, no-store" },
  });
}
