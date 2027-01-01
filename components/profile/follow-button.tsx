"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { createClient } from "@/lib/supabase/client";
import { Button } from "@/components/ui/button";

type Props = {
  targetId: string;
  initialFollowing: boolean;
  initialCount?: number;
};

export function FollowButton({ targetId, initialFollowing }: Props) {
  const router = useRouter();
  const [following, setFollowing] = useState(initialFollowing);
  const [busy, setBusy] = useState(false);

  async function toggle() {
    if (busy) return;
    setBusy(true);

    const supabase = createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) {
      router.push("/login");
      return;
    }

    const wasFollowing = following;
    setFollowing(!wasFollowing);

    const { error } = wasFollowing
      ? await supabase
          .from("follows")
          .delete()
          .eq("follower_id", user.id)
          .eq("following_id", targetId)
      : await supabase
          .from("follows")
          .insert({ follower_id: user.id, following_id: targetId });

    if (error && error.code !== "23505") {
      setFollowing(wasFollowing);
      toast.error("Something went wrong. Try again.");
    }
    setBusy(false);
    router.refresh();
  }

  return (
    <Button
      onClick={toggle}
      disabled={busy}
      size="sm"
      variant={following ? "outline" : "default"}
    >
      {following ? "Following" : "Follow"}
    </Button>
  );
}
