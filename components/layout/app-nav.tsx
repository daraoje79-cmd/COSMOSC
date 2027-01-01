"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  Home,
  Search,
  Bell,
  Bookmark,
  LayoutDashboard,
  Shield,
  User,
  Feather,
  Wifi,
  LogOut,
  Wallet,
} from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { setDataSaverEnabled, useDataSaver } from "@/lib/data-saver";
import { BrandLogo } from "@/components/brand/logo";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";

export type NavUser = {
  id: string;
  username: string;
  displayName: string;
  role: "fan" | "creator" | "admin";
} | null;

export function AppNav({ user }: { user: NavUser }) {
  const pathname = usePathname();
  const router = useRouter();
  const [unread, setUnread] = useState(0);
  const dataSaver = useDataSaver();

  const isActive = (href: string) =>
    pathname === href || pathname.startsWith(href + "/");

  useEffect(() => {
    if (!user) return;
    const supabase = createClient();
    let active = true;

    async function loadUnread() {
      const { count } = await supabase
        .from("notifications")
        .select("id", { count: "exact", head: true })
        .eq("user_id", user!.id)
        .is("read_at", null);
      if (active) setUnread(count ?? 0);
    }

    loadUnread();
    const channel = supabase
      .channel(`nav-unread:${user.id}`)
      .on(
        "postgres_changes",
        {
          event: "*",
          schema: "public",
          table: "notifications",
          filter: `user_id=eq.${user.id}`,
        },
        () => loadUnread(),
      )
      .subscribe();

    return () => {
      active = false;
      supabase.removeChannel(channel);
    };
  }, [user]);

  async function onLogout() {
    await createClient().auth.signOut();
    router.push("/login");
    router.refresh();
  }

  // Logged-out visitor navigation (X-style clean left rail on desktop + top bar on mobile)
  if (!user) {
    return (
      <>
        <header className="sticky top-0 z-40 flex items-center justify-between border-b border-border bg-background/85 px-4 py-2.5 backdrop-blur-md md:hidden">
          <Link href="/" aria-label="COSMOSC home">
            <BrandLogo size="sm" showWordmark />
          </Link>
          <div className="flex items-center gap-2">
            <Button asChild size="sm" variant="outline">
              <Link href="/login">Log in</Link>
            </Button>
            <Button asChild size="sm">
              <Link href="/signup">Sign up</Link>
            </Button>
          </div>
        </header>

        <aside className="sticky top-0 hidden h-screen w-[72px] shrink-0 flex-col items-center justify-between py-3 md:flex xl:w-[260px] xl:items-start xl:pr-4">
          <div className="flex w-full flex-col items-center gap-1 xl:items-start">
            <Link
              href="/"
              aria-label="COSMOSC home"
              className="mb-2 inline-flex size-12 items-center justify-center rounded-full transition-colors hover:bg-white/[0.08]"
            >
              <BrandLogo size="md" />
            </Link>
            <Link
              href="/search"
              className={cn(
                "inline-flex items-center gap-4 rounded-full p-3 text-xl transition-colors hover:bg-white/[0.08] xl:px-4",
                isActive("/search") ? "font-bold text-foreground" : "text-foreground/90",
              )}
            >
              <Search className="size-6" />
              <span className="hidden xl:inline">Explore</span>
            </Link>
            <div className="mt-4 hidden w-full flex-col gap-2 xl:flex">
              <Button asChild size="lg" className="w-full">
                <Link href="/signup">Create account</Link>
              </Button>
              <Button asChild size="lg" variant="outline" className="w-full">
                <Link href="/login">Log in</Link>
              </Button>
            </div>
          </div>
        </aside>
      </>
    );
  }

  const isCreatorOrAdmin = user.role === "creator" || user.role === "admin";
  const profileHref = `/@${user.username}`;

  const desktopItems = [
    { href: "/feed", label: "Home", icon: Home },
    { href: "/search", label: "Explore", icon: Search },
    { href: "/notifications", label: "Notifications", icon: Bell },
    { href: "/saved", label: "Bookmarks", icon: Bookmark },
    ...(isCreatorOrAdmin
      ? [
          { href: "/dashboard", label: "Dashboard", icon: LayoutDashboard },
          { href: "/settings/payout", label: "Payouts", icon: Wallet },
        ]
      : []),
    ...(user.role === "admin"
      ? [{ href: "/admin/users", label: "Admin", icon: Shield }]
      : []),
    { href: profileHref, label: "Profile", icon: User },
  ];

  const mobileItems = [
    { href: "/feed", label: "Home", icon: Home },
    { href: "/search", label: "Explore", icon: Search },
    { href: "/notifications", label: "Alerts", icon: Bell },
    { href: "/saved", label: "Saved", icon: Bookmark },
    { href: profileHref, label: "Profile", icon: User },
  ];

  return (
    <>
      {/* Desktop / tablet left rail (X-style) */}
      <aside className="sticky top-0 hidden h-screen w-[72px] shrink-0 flex-col justify-between py-2 md:flex xl:w-[260px] xl:pr-4">
        <div className="flex flex-col items-center gap-1 xl:items-start">
          <Link
            href="/feed"
            aria-label="COSMOSC home"
            className="mb-1 inline-flex size-12 items-center justify-center rounded-full transition-colors hover:bg-white/[0.08]"
          >
            <BrandLogo size="md" />
          </Link>

          <nav aria-label="Main navigation" className="flex w-full flex-col items-center gap-0.5 xl:items-start">
            {desktopItems.map(({ href, label, icon: Icon }) => {
              const active = isActive(href);
              return (
                <Link
                  key={href}
                  href={href}
                  className="group inline-flex items-center rounded-full p-3 transition-colors hover:bg-white/[0.08] xl:pr-6"
                >
                  <span className="relative flex items-center gap-4">
                    <Icon
                      className={cn("size-6", active && "stroke-[2.5]")}
                    />
                    {href === "/notifications" && unread > 0 && (
                      <span className="absolute -top-1.5 left-3.5 flex min-w-4 items-center justify-center rounded-full bg-brand px-1 text-[10px] font-bold text-accent-foreground">
                        {unread > 99 ? "99+" : unread}
                      </span>
                    )}
                    <span
                      className={cn(
                        "hidden text-[19px] xl:inline",
                        active ? "font-bold text-foreground" : "font-normal text-foreground/90",
                      )}
                    >
                      {label}
                    </span>
                  </span>
                </Link>
              );
            })}
          </nav>

          {isCreatorOrAdmin && (
            <Link
              href="/compose"
              aria-label="Create post"
              className="mt-3 inline-flex size-12 items-center justify-center rounded-full bg-brand text-[16px] font-bold text-accent-foreground transition-colors hover:bg-brand/90 xl:h-12 xl:w-[90%] xl:px-6"
            >
              <Feather className="size-5 xl:hidden" />
              <span className="hidden xl:inline">Post</span>
            </Link>
          )}
        </div>

        {/* Bottom controls: Data saver + account pill */}
        <div className="flex flex-col items-center gap-2 pb-2 xl:items-stretch">
          <button
            type="button"
            onClick={() => setDataSaverEnabled(!dataSaver)}
            aria-pressed={dataSaver}
            title="Toggle Data Saver"
            className={cn(
              "inline-flex items-center justify-center gap-2 rounded-full p-2.5 text-xs transition-colors hover:bg-white/[0.08] xl:justify-between xl:px-4",
              dataSaver ? "text-brand" : "text-muted-foreground",
            )}
          >
            <span className="flex items-center gap-2.5">
              <Wifi className="size-4" />
              <span className="hidden xl:inline">Data saver</span>
            </span>
            <span className="hidden font-semibold xl:inline">
              {dataSaver ? "On" : "Off"}
            </span>
          </button>

          <div className="flex items-center justify-between gap-2 rounded-full p-2 transition-colors hover:bg-white/[0.08]">
            <Link
              href="/settings/profile"
              className="flex min-w-0 items-center gap-2.5"
              title="Edit profile"
            >
              <div className="flex size-9 shrink-0 items-center justify-center rounded-full bg-card text-sm font-bold text-brand">
                {user.displayName.charAt(0).toUpperCase()}
              </div>
              <div className="hidden min-w-0 xl:block">
                <p className="truncate text-sm font-bold leading-tight">
                  {user.displayName}
                </p>
                <p className="truncate text-xs text-muted-foreground">
                  @{user.username}
                </p>
              </div>
            </Link>
            <button
              type="button"
              onClick={onLogout}
              aria-label="Log out"
              title="Log out"
              className="hidden rounded-full p-2 text-muted-foreground transition-colors hover:bg-white/[0.08] hover:text-foreground xl:inline-flex"
            >
              <LogOut className="size-4" />
            </button>
          </div>
        </div>
      </aside>

      {/* Mobile floating Post FAB for creators (X-style) */}
      {isCreatorOrAdmin && pathname !== "/compose" && (
        <Link
          href="/compose"
          aria-label="Create post"
          className="fixed bottom-16 right-4 z-40 flex size-14 items-center justify-center rounded-full bg-brand text-accent-foreground shadow-lg shadow-black/50 transition-transform active:scale-95 md:hidden"
        >
          <Feather className="size-6" />
        </Link>
      )}

      {/* Mobile bottom tab bar */}
      <nav
        aria-label="Mobile navigation"
        className="fixed inset-x-0 bottom-0 z-40 flex border-t border-border bg-background/95 pb-[env(safe-area-inset-bottom)] backdrop-blur-md md:hidden"
      >
        {mobileItems.map(({ href, label, icon: Icon }) => {
          const active = isActive(href);
          return (
            <Link
              key={href}
              href={href}
              aria-label={label}
              className={cn(
                "flex flex-1 flex-col items-center justify-center py-2.5 transition-colors",
                active ? "text-foreground" : "text-muted-foreground",
              )}
            >
              <span className="relative">
                <Icon className={cn("size-6", active && "stroke-[2.5]")} />
                {href === "/notifications" && unread > 0 && (
                  <span className="absolute -right-2 -top-1 flex min-w-4 items-center justify-center rounded-full bg-brand px-1 text-[10px] font-bold text-accent-foreground">
                    {unread > 9 ? "9+" : unread}
                  </span>
                )}
              </span>
            </Link>
          );
        })}
      </nav>
    </>
  );
}
