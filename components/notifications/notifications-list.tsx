"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import {
  Heart,
  MessageCircle,
  UserPlus,
  Banknote,
  Sparkles,
} from "lucide-react";
import { toast } from "sonner";
import { createClient } from "@/lib/supabase/client";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

export type NotificationItem = {
  id: string;
  type: "follow" | "like" | "comment" | "tip" | "subscription" | "payout";
  post_id: string | null;
  meta: Record<string, unknown>;
  read_at: string | null;
  created_at: string;
  actor: {
    username: string;
    display_name: string;
    avatar_url: string | null;
  } | null;
};

type Props = {
  userId: string;
  initialItems: NotificationItem[];
};

function describe(n: NotificationItem) {
  const actor = n.actor ? `@${n.actor.username}` : "Someone";
  const amountKobo =
    typeof n.meta?.amount_kobo === "number" ? n.meta.amount_kobo : null;
  const amount = amountKobo
    ? ` ₦${(amountKobo / 100).toLocaleString("en-NG")}`
    : "";

  switch (n.type) {
    case "follow":
      return {
        text: `${actor} followed you`,
        href: n.actor ? `/@${n.actor.username}` : "/feed",
        icon: UserPlus,
        color: "text-brand",
      };
    case "like":
      return {
        text: `${actor} liked your post`,
        href: n.post_id ? `/post/${n.post_id}` : "/feed",
        icon: Heart,
        color: "text-[#f91880]",
      };
    case "comment":
      return {
        text: `${actor} replied to your post`,
        href: n.post_id ? `/post/${n.post_id}#comments` : "/feed",
        icon: MessageCircle,
        color: "text-brand",
      };
    case "tip":
      return {
        text: `${actor} sent you a${amount} tip`,
        href: "/dashboard",
        icon: Banknote,
        color: "text-success",
      };
    case "subscription":
      return {
        text: `${actor} subscribed to you`,
        href: "/dashboard",
        icon: Sparkles,
        color: "text-brand",
      };
    case "payout":
      return {
        text:
          typeof n.meta?.moderation_status === "string"
            ? `Your report was ${n.meta.moderation_status}`
            : `Payout${amount} processed`,
        href: "/dashboard",
        icon: Banknote,
        color: "text-success",
      };
  }
}

export function NotificationsList({ userId, initialItems }: Props) {
  const [items, setItems] = useState<NotificationItem[]>(initialItems);
  const [markingAll, setMarkingAll] = useState(false);

  const unreadCount = items.filter((i) => !i.read_at).length;

  useEffect(() => {
    const supabase = createClient();
    const channel = supabase
      .channel(`notifications:${userId}`)
      .on(
        "postgres_changes",
        {
          event: "INSERT",
          schema: "public",
          table: "notifications",
          filter: `user_id=eq.${userId}`,
        },
        async (payload) => {
          const id = payload.new?.id as string | undefined;
          if (!id) return;
          const { data } = await supabase
            .from("notifications")
            .select(
              "id, type, post_id, meta, read_at, created_at, actor:profiles!actor_id(username, display_name, avatar_url)",
            )
            .eq("id", id)
            .maybeSingle();
          if (data) {
            setItems((prev) => [
              data as unknown as NotificationItem,
              ...prev.filter((x) => x.id !== id),
            ]);
          }
        },
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [userId]);

  async function markAllRead() {
    if (markingAll || unreadCount === 0) return;
    setMarkingAll(true);
    const now = new Date().toISOString();
    setItems((prev) => prev.map((i) => ({ ...i, read_at: i.read_at ?? now })));

    const res = await fetch("/api/notifications/read", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ all: true }),
    });
    if (!res.ok) toast.error("Could not mark notifications as read");
    setMarkingAll(false);
  }

  async function markOneRead(id: string) {
    const now = new Date().toISOString();
    setItems((prev) =>
      prev.map((i) => (i.id === id ? { ...i, read_at: i.read_at ?? now } : i)),
    );
    await fetch("/api/notifications/read", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id }),
    }).catch(() => {});
  }

  return (
    <div>
      <header className="sticky top-0 z-30 flex items-center justify-between border-b border-border bg-background/80 px-4 py-3 backdrop-blur-md">
        <h1 className="text-lg font-extrabold">Notifications</h1>
        {unreadCount > 0 && (
          <Button
            type="button"
            variant="ghost"
            size="sm"
            disabled={markingAll}
            onClick={markAllRead}
          >
            Mark all read
          </Button>
        )}
      </header>

      {items.length === 0 ? (
        <div className="px-6 py-12 text-center text-sm text-muted-foreground">
          Nothing to see here yet.
        </div>
      ) : (
        <ul className="divide-y divide-border">
          {items.map((n) => {
            const { text, href, icon: Icon, color } = describe(n);
            const unread = !n.read_at;
            return (
              <li key={n.id}>
                <Link
                  href={href}
                  onClick={() => unread && markOneRead(n.id)}
                  className={cn(
                    "flex items-start gap-3.5 px-4 py-3.5 text-sm transition-colors hover:bg-white/[0.03]",
                    unread && "bg-brand/[0.06]",
                  )}
                >
                  <Icon className={cn("mt-0.5 size-5 shrink-0", color)} />
                  <div className="min-w-0 flex-1">
                    <p className={cn("text-[15px]", unread && "font-semibold")}>
                      {text}
                    </p>
                    <p className="mt-0.5 text-xs text-muted-foreground">
                      {new Date(n.created_at).toLocaleString("en-NG", {
                        day: "numeric",
                        month: "short",
                        hour: "2-digit",
                        minute: "2-digit",
                      })}
                    </p>
                  </div>
                  {unread && (
                    <span
                      aria-label="Unread"
                      className="mt-1.5 size-2 shrink-0 rounded-full bg-brand"
                    />
                  )}
                </Link>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
