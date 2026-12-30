import Link from "next/link";
import { Button } from "@/components/ui/button";

export default function OfflinePage() {
  return (
    <main className="mx-auto flex min-h-screen max-w-md flex-col items-center justify-center gap-4 px-4 text-center">
      <h1 className="text-2xl font-bold text-brand">You are offline</h1>
      <p className="text-sm text-muted-foreground">
        Check your internet connection and reload to continue using COSMOSC.
      </p>
      <Button asChild variant="secondary">
        <Link href="/feed">Try again</Link>
      </Button>
    </main>
  );
}
