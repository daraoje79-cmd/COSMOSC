"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { Download } from "lucide-react";
import { formatNaira } from "@/lib/payments/fees";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

type SummaryData = {
  days: number;
  kpis: {
    grossKobo: number;
    netKobo: number;
    activeSubscribers: number;
    followers: number;
    totalViews: number;
    totalLikes: number;
  };
  chart: { date: string; netKobo: number }[];
  topPosts: {
    id: string;
    teaser: string | null;
    visibility: string;
    view_count: number;
    like_count: number;
    comment_count: number;
    created_at: string;
  }[];
  posts: {
    id: string;
    teaser: string | null;
    visibility: string;
    price_kobo: number | null;
    status: string;
    view_count: number;
    like_count: number;
    comment_count: number;
    created_at: string;
  }[];
  transactions: {
    id: string;
    reference: string;
    type: string;
    status: string;
    gross_kobo: number;
    platform_fee_kobo: number;
    net_kobo: number;
    created_at: string;
  }[];
};

export function CreatorDashboardClient({
  payoutVerified,
}: {
  payoutVerified: boolean;
}) {
  const [days, setDays] = useState<7 | 30 | 90>(30);
  const [data, setData] = useState<SummaryData | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    fetch(`/api/dashboard/summary?days=${days}`, { cache: "no-store" })
      .then((r) => r.json())
      .then((json) => {
        if (active) setData(json as SummaryData);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [days]);

  const maxChart = Math.max(
    1,
    ...(data?.chart.map((c) => c.netKobo) ?? [1]),
  );

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold">Creator dashboard</h1>
          <p className="text-xs text-muted-foreground">
            Direct settlement to your Paystack subaccount (COSMOSC never holds creator funds).
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Button asChild variant="secondary" size="sm">
            <Link href="/settings/payout">
              {payoutVerified ? "Payout settings" : "Verify payout bank"}
            </Link>
          </Button>
          <Button asChild size="sm">
            <Link href="/compose">New post</Link>
          </Button>
        </div>
      </div>

      {!payoutVerified && (
        <div className="rounded-xl border border-warning/40 bg-warning/10 p-4 text-sm text-warning">
          Connect and verify your Nigerian bank account in{" "}
          <Link href="/settings/payout" className="underline">
            Payouts & pricing
          </Link>{" "}
          to receive tips, subscriptions, and paid post unlocks.
        </div>
      )}

      {/* Timeframe selector */}
      <div className="flex items-center gap-2">
        {([7, 30, 90] as const).map((d) => (
          <button
            key={d}
            type="button"
            onClick={() => {
              setLoading(true);
              setDays(d);
            }}
            className={cn(
              "rounded-lg px-3 py-1 text-xs font-medium transition-colors",
              days === d
                ? "bg-muted text-brand"
                : "text-muted-foreground hover:text-foreground",
            )}
          >
            Last {d} days
          </button>
        ))}
      </div>

      {loading || !data ? (
        <div className="rounded-xl border border-border bg-card p-8 text-center text-sm text-muted-foreground">
          Loading analytics...
        </div>
      ) : (
        <>
          {/* KPI grid */}
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
            {[
              { label: `Net earnings (${days}d)`, value: formatNaira(data.kpis.netKobo) },
              { label: `Gross volume (${days}d)`, value: formatNaira(data.kpis.grossKobo) },
              { label: "Active subscribers", value: String(data.kpis.activeSubscribers) },
              { label: "Followers", value: String(data.kpis.followers) },
              { label: "Post views", value: String(data.kpis.totalViews) },
              { label: "Total likes", value: String(data.kpis.totalLikes) },
            ].map((k) => (
              <div
                key={k.label}
                className="rounded-xl border border-border bg-card p-4"
              >
                <p className="text-xs text-muted-foreground">{k.label}</p>
                <p className="mt-1 text-xl font-bold">{k.value}</p>
              </div>
            ))}
          </div>

          {/* Lightweight SVG Earnings Bar Chart */}
          <section className="space-y-3 rounded-xl border border-border bg-card p-4">
            <h2 className="text-sm font-semibold">Daily net earnings ({days}d)</h2>
            <div className="flex h-32 items-end gap-1 pt-2">
              {data.chart.map((point) => {
                const heightPct = Math.max(
                  4,
                  Math.round((point.netKobo / maxChart) * 100),
                );
                return (
                  <div
                    key={point.date}
                    title={`${point.date}: ${formatNaira(point.netKobo)}`}
                    className="flex-1 rounded-t bg-brand/70 transition-colors hover:bg-brand"
                    style={{ height: `${heightPct}%` }}
                  />
                );
              })}
            </div>
            <div className="flex justify-between text-[11px] text-muted-foreground">
              <span>{data.chart[0]?.date}</span>
              <span>{data.chart[data.chart.length - 1]?.date}</span>
            </div>
          </section>

          {/* Content manager & top posts */}
          <section className="space-y-3 rounded-xl border border-border bg-card p-4">
            <h2 className="text-sm font-semibold">Content manager</h2>
            {data.posts.length === 0 ? (
              <p className="text-xs text-muted-foreground">No posts yet.</p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="border-b border-border text-muted-foreground">
                    <tr>
                      <th className="py-2 pr-3">Post</th>
                      <th className="py-2 pr-3">Visibility</th>
                      <th className="py-2 pr-3">Views</th>
                      <th className="py-2 pr-3">Likes</th>
                      <th className="py-2">Action</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border">
                    {data.posts.map((p) => (
                      <tr key={p.id}>
                        <td className="max-w-48 truncate py-2 pr-3">
                          {p.teaser || `Post ${p.id.slice(0, 8)}`}
                        </td>
                        <td className="py-2 pr-3 capitalize">
                          {p.visibility}
                          {p.price_kobo ? ` (${formatNaira(p.price_kobo)})` : ""}
                        </td>
                        <td className="py-2 pr-3">{p.view_count}</td>
                        <td className="py-2 pr-3">{p.like_count}</td>
                        <td className="py-2">
                          <Link
                            href={`/post/${p.id}`}
                            className="text-brand hover:underline"
                          >
                            Manage
                          </Link>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>

          {/* Earnings ledger + CSV export */}
          <section className="space-y-3 rounded-xl border border-border bg-card p-4">
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-semibold">Earnings ledger</h2>
              <a
                href="/api/dashboard/transactions?format=csv"
                className="inline-flex items-center gap-1.5 text-xs text-brand hover:underline"
              >
                <Download className="size-3.5" />
                Export CSV
              </a>
            </div>
            {data.transactions.length === 0 ? (
              <p className="text-xs text-muted-foreground">
                No transactions in the last {days} days.
              </p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="border-b border-border text-muted-foreground">
                    <tr>
                      <th className="py-2 pr-3">Date</th>
                      <th className="py-2 pr-3">Type</th>
                      <th className="py-2 pr-3">Status</th>
                      <th className="py-2 pr-3">Gross</th>
                      <th className="py-2">Net</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border">
                    {data.transactions.map((t) => (
                      <tr key={t.id}>
                        <td className="py-2 pr-3">
                          {new Date(t.created_at).toLocaleDateString("en-NG")}
                        </td>
                        <td className="py-2 pr-3 capitalize">{t.type}</td>
                        <td className="py-2 pr-3 capitalize">{t.status}</td>
                        <td className="py-2 pr-3">{formatNaira(t.gross_kobo)}</td>
                        <td className="py-2 font-medium text-success">
                          {formatNaira(t.net_kobo)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>
        </>
      )}
    </div>
  );
}
