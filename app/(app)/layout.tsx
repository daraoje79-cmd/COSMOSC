import { getCurrentProfile } from "@/lib/auth/guards";
import { AppNav, type NavUser } from "@/components/layout/app-nav";
import { RightRail } from "@/components/layout/right-rail";

export default async function AppLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  const ctx = await getCurrentProfile();
  const navUser: NavUser = ctx
    ? {
        id: ctx.profile.id,
        username: ctx.profile.username,
        displayName: ctx.profile.display_name,
        role: ctx.profile.role as "fan" | "creator" | "admin",
      }
    : null;

  return (
    <div className="min-h-screen bg-background text-foreground">
      <div className="mx-auto flex max-w-[1265px] justify-center md:px-2 lg:px-4">
        <AppNav user={navUser} />
        <main
          id="main-content"
          className="min-h-screen w-full max-w-[600px] border-border pb-20 md:border-x md:pb-8"
        >
          {children}
        </main>
        <RightRail viewerId={navUser?.id ?? null} />
      </div>
    </div>
  );
}
