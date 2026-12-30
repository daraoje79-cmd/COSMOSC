import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";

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

  const rawDays = Number(new URL(request.url).searchParams.get("days") ?? 30);
  const days = rawDays === 7 || rawDays === 90 ? rawDays : 30;
  const sinceIso = new Date(Date.now() - days * 24 * 60 * 60 * 1000).toISOString();

  const [profileRes, txRes, subsRes, postsRes] = await Promise.all([
    supabase
      .from("profiles")
      .select("follower_count")
      .eq("id", user.id)
      .single(),
    supabase
      .from("transactions")
      .select("id, reference, type, status, gross_kobo, platform_fee_kobo, net_kobo, created_at")
      .eq("creator_id", user.id)
      .gte("created_at", sinceIso)
      .order("created_at", { ascending: false })
      .limit(500),
    supabase
      .from("subscriptions")
      .select("id", { count: "exact", head: true })
      .eq("creator_id", user.id)
      .in("status", ["active", "non_renewing"]),
    supabase
      .from("posts")
      .select("id, teaser, visibility, price_kobo, status, like_count, comment_count, view_count, created_at")
      .eq("author_id", user.id)
      .neq("status", "deleted")
      .order("created_at", { ascending: false })
      .limit(50),
  ]);

  const txRows = (txRes.data ?? []) as {
    id: string;
    reference: string;
    type: string;
    status: string;
    gross_kobo: number;
    platform_fee_kobo: number;
    net_kobo: number;
    created_at: string;
  }[];

  const successful = txRows.filter((t) => t.status === "success");
  const grossKobo = successful.reduce((sum, t) => sum + t.gross_kobo, 0);
  const netKobo = successful.reduce((sum, t) => sum + t.net_kobo, 0);

  // Aggregate daily net earnings for the chart
  const byDay = new Map<string, number>();
  for (const t of successful) {
    const day = t.created_at.slice(0, 10);
    byDay.set(day, (byDay.get(day) ?? 0) + t.net_kobo);
  }
  const chart: { date: string; netKobo: number }[] = [];
  for (let i = days - 1; i >= 0; i--) {
    const d = new Date(Date.now() - i * 24 * 60 * 60 * 1000)
      .toISOString()
      .slice(0, 10);
    chart.push({ date: d, netKobo: byDay.get(d) ?? 0 });
  }

  const posts = (postsRes.data ?? []) as {
    id: string;
    teaser: string | null;
    visibility: string;
    price_kobo: number | null;
    status: string;
    like_count: number;
    comment_count: number;
    view_count: number;
    created_at: string;
  }[];

  const totalViews = posts.reduce((s, p) => s + p.view_count, 0);
  const totalLikes = posts.reduce((s, p) => s + p.like_count, 0);
  const topPosts = [...posts]
    .sort((a, b) => b.view_count + b.like_count * 3 - (a.view_count + a.like_count * 3))
    .slice(0, 5);

  return NextResponse.json(
    {
      days,
      kpis: {
        grossKobo,
        netKobo,
        activeSubscribers: subsRes.count ?? 0,
        followers: profileRes.data?.follower_count ?? 0,
        totalViews,
        totalLikes,
      },
      chart,
      topPosts,
      posts,
      transactions: txRows.slice(0, 50),
    },
    { headers: { "Cache-Control": "private, no-store" } },
  );
}
