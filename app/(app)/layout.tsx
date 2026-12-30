import { getCurrentProfile } from "@/lib/auth/guards";
import { AppNav } from "@/components/layout/app-nav";
import { cn } from "@/lib/utils";

export default async function AppLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  const ctx = await getCurrentProfile();
  const role = (ctx?.profile.role as "fan" | "creator" | "admin" | undefined) ?? null;

  return (
    <div className={cn("min-h-screen", role ? "md:pl-60" : "")}>
      <AppNav role={role} />
      <main
        id="main-content"
        className={cn(
          "mx-auto max-w-2xl px-4 py-6",
          role ? "pb-24 md:pb-6" : "pb-10",
        )}
      >
        {children}
      </main>
    </div>
  );
}
