import Link from "next/link";
import { Button } from "@/components/ui/button";

export default function NotFound() {
  return (
    <main className="mx-auto flex min-h-screen max-w-md flex-col items-center justify-center gap-4 px-4 text-center">
      <p className="text-sm font-semibold text-brand">404</p>
      <h1 className="text-2xl font-bold">Page not found</h1>
      <p className="text-sm text-muted-foreground">
        The page, creator, or post you requested does not exist or is no longer available.
      </p>
      <div className="flex gap-3">
        <Button asChild size="sm">
          <Link href="/">Go home</Link>
        </Button>
        <Button asChild size="sm" variant="secondary">
          <Link href="/search">Find creators</Link>
        </Button>
      </div>
    </main>
  );
}
