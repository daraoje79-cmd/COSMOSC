import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { requireUser } from "@/lib/auth/guards";
import { createClient } from "@/lib/supabase/server";
import { EditProfileForm } from "@/components/profile/edit-profile-form";
import { LogoutButton } from "@/components/layout/logout-button";

export default async function EditProfilePage() {
  const { profile: me } = await requireUser();
  const supabase = await createClient();
  const { data } = await supabase
    .from("profiles")
    .select(
      "id, username, display_name, bio, category, avatar_url, banner_url, links",
    )
    .eq("id", me.id)
    .single();

  if (!data) return null;

  return (
    <div>
      <header className="sticky top-0 z-30 flex items-center justify-between border-b border-border bg-background/80 px-4 py-3 backdrop-blur-md">
        <div className="flex items-center gap-5">
          <Link
            href={`/@${data.username}`}
            aria-label="Back to profile"
            className="flex size-9 items-center justify-center rounded-full transition-colors hover:bg-white/[0.08]"
          >
            <ArrowLeft className="size-5" />
          </Link>
          <h1 className="text-lg font-extrabold">Edit profile</h1>
        </div>
        <Link
          href={`/@${data.username}`}
          className="text-xs font-semibold text-brand hover:underline"
        >
          View profile
        </Link>
      </header>

      <div className="space-y-4 p-4">
        <EditProfileForm
          profile={{
            ...data,
            links: Array.isArray(data.links) ? data.links : [],
          }}
        />
        <div className="border-t border-border pt-3 md:hidden">
          <LogoutButton />
        </div>
      </div>
    </div>
  );
}
