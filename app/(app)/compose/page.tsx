import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { requireCreator } from "@/lib/auth/guards";
import { Composer } from "@/components/post/composer";

export default async function ComposePage() {
  await requireCreator();
  return (
    <div>
      <header className="sticky top-0 z-30 flex items-center gap-6 border-b border-border bg-background/80 px-4 py-3 backdrop-blur-md">
        <Link
          href="/feed"
          aria-label="Back to feed"
          className="flex size-9 items-center justify-center rounded-full transition-colors hover:bg-white/[0.08]"
        >
          <ArrowLeft className="size-5" />
        </Link>
        <h1 className="text-lg font-extrabold">Create post</h1>
      </header>
      <div className="p-4">
        <Composer />
      </div>
    </div>
  );
}
