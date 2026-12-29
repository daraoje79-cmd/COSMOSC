"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  Home,
  Search,
  Bell,
  PlusSquare,
  Bookmark,
  LayoutDashboard,
  User,
} from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { cn } from "@/lib/utils";
import { LogoutButton } from "./logout-button";

const desktopItems = [
  { href: "/feed", label: "Feed", icon: Home },
  { href: "/search", label: "Search", icon: Search },
  { href: "/notifications", label: "Alerts", icon: Bell },
  { href: "/compose", label: "Create", icon: PlusSquare },
  { href: "/saved", label: "Saved", icon: Bookmark },
  { href: "/dashboard", label: "Dashboard", icon: LayoutDashboard },
  { href: "/settings/profile", label: "Profile", icon: User },
];

const mobileItems = [
  { href: "/feed", label: "Feed", icon: Home },
  { href: "/search", label: "Search", icon: Search },
  { href: "/compose", label: "Create", icon: PlusSquare },
  { href: "/notifications", label: "Alerts", icon: Bell },
  { href: "/settings/profile", label: "Profile", icon: User },
];

export function AppNav() {
  const pathname = usePathname();
  const [unread, setUnread] = useState(0);

  const isActive = (href: string) =>
    pathname === href || pathname.startsWith(href + "/");

  useEffect(() => {
    const supabase = createClient();
    let channel: ReturnType<typeof supabase.channel> | null = null;
    let active = true;

    async function loadUnread(userId: string) {
      const { count } = await supabase
        .from("notifications")
        .select("id", { count: "exact", head: true })
        .eq("user_id", userId)
        .is("read_at", null);
      if (active) setUnread(count ?? 0);
    }

    supabase.auth.getUser().then(({ data: { user } }) => {
      if (!user || !active) return;
      loadUnread(user.id);
      channel = supabase
        .channel(`nav-unread:${user.id}`)
        .on(
          "postgres_changes",
          {
            event: "*",
            schema: "public",
            table: "notifications",
            filter: `user_id=eq.${user.id}`,
          },
          () => loadUnread(user.id),
        )
        .subscribe();
    });

    return () => {
      active = false;
      if (channel) supabase.removeChannel(channel);
    };
  }, []);

  return (
    <>
      {/* Desktop sidebar */}
      <aside className="fixed inset-y-0 left-0 hidden w-60 flex-col gap-1 border-r border-border bg-card p-4 md:flex">
        <Link
          href="/"
          className="mb-6 px-3 text-xl font-bold tracking-tight text-brand"
        >
          COSMOSC
        </Link>
        {desktopItems.map(({ href, label, icon: Icon }) => (
          <Link
            key={href}
            href={href}
            className={cn(
              "flex items-center justify-between rounded-lg px-3 py-2 text-sm font-medium transition-colors hover:bg-muted",
              isActive(href) ? "bg-muted text-brand" : "text-muted-foreground",
            )}
          >
            <span className="flex items-center gap-3">
              <Icon className="size-5" />
              {label}
            </span>
            {href === "/notifications" && unread > 0 && (
              <span className="rounded-full bg-brand px-1.5 py-0.5 text-[10px] font-semibold text-primary-foreground">
                {unread > 99 ? "99+" : unread}
              </span>
            )}
          </Link>
        ))}
        <LogoutButton />
      </aside>

      {/* Mobile bottom bar */}
      <nav className="fixed inset-x-0 bottom-0 z-40 flex border-t border-border bg-card pb-[env(safe-area-inset-bottom)] md:hidden">
        {mobileItems.map(({ href, label, icon: Icon }) => (
          <Link
            key={href}
            href={href}
            className={cn(
              "relative flex flex-1 flex-col items-center gap-1 py-2 text-xs",
              isActive(href) ? "text-brand" : "text-muted-foreground",
            )}
          >
            <span className="relative">
              <Icon className="size-5" />
              {href === "/notifications" && unread > 0 && (
                <span className="absolute -right-2 -top-1 flex min-w-4 items-center justify-center rounded-full bg-brand px-1 text-[10px] font-semibold text-primary-foreground">
                  {unread > 9 ? "9+" : unread}
                </span>
              )}
            </span>
            {label}
          </Link>
        ))}
      </nav>
    </>
  );
}
