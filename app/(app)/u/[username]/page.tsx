import type { Metadata } from "next";
import { cache } from "react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, Link2, Tag } from "lucide-react";
import { createClient } from "@/lib/supabase/server";
import { hydrateFeedPosts } from "@/lib/feed";
import { FollowButton } from "@/components/profile/follow-button";
import { PostCard } from "@/components/post/post-card";
import {
  SubscribeCreatorButton,
  TipCreatorButton,
} from "@/components/payments/pay-buttons";
import { ReportButton } from "@/components/moderation/report-button";
import { Button } from "@/components/ui/button";

type Props = { params: Promise<{ username: string }> };

type ProfilePostRow = {
  id: string;
  author_id: string;
  teaser: string | null;
  visibility: "public" | "subscribers" | "paid";
  price_kobo: number | null;
  category: string | null;
  like_count: number;
  comment_count: number;
  created_at: string;
};

const getProfile = cache(async (username: string) => {
  const supabase = await createClient();
  const { data } = await supabase
    .from("profiles")
    .select(
      "id, username, display_name, bio, avatar_url, banner_url, category, links, role, is_suspended, follower_count, following_count",
    )
    .eq("username", username.toLowerCase())
    .maybeSingle();
  if (!data || data.is_suspended) return null;
  return data;
});

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { username } = await params;
  const profile = await getProfile(username);
  if (!profile) return { title: "Not found | COSMOSC" };

  const title = `${profile.display_name} (@${profile.username}) | COSMOSC`;
  const description =
    profile.bio || `Follow and support ${profile.display_name} on COSMOSC.`;

  return {
    title,
    description,
    openGraph: {
      title,
      description,
      url: `/@${profile.username}`,
      type: "profile",
      images: profile.avatar_url ? [profile.avatar_url] : [],
    },
    twitter: { card: "summary", title, description },
  };
}

export default async function CreatorProfilePage({ params }: Props) {
  const { username } = await params;
  const profile = await getProfile(username);
  if (!profile) notFound();

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  let isFollowing = false;
  let subStatus: string | null = null;
  if (user && user.id !== profile.id) {
    const [{ data: f }, { data: s }] = await Promise.all([
      supabase
        .from("follows")
        .select("follower_id")
        .eq("follower_id", user.id)
        .eq("following_id", profile.id)
        .maybeSingle(),
      supabase
        .from("subscriptions")
        .select("status")
        .eq("subscriber_id", user.id)
        .eq("creator_id", profile.id)
        .maybeSingle(),
    ]);
    isFollowing = !!f;
    subStatus = (s?.status as string | null) ?? null;
  }
  const isOwnProfile = user?.id === profile.id;

  const { data: postRows } = await supabase
    .from("posts")
    .select(
      "id, author_id, teaser, visibility, price_kobo, category, like_count, comment_count, created_at",
    )
    .eq("author_id", profile.id)
    .eq("status", "published")
    .order("created_at", { ascending: false })
    .limit(30);

  const hydratedPosts = await hydrateFeedPosts(
    supabase,
    user?.id ?? null,
    (postRows ?? []) as ProfilePostRow[],
  );

  const links: { label: string; url: string }[] = Array.isArray(profile.links)
    ? profile.links
    : [];

  return (
    <div>
      {/* Sticky X-style profile header */}
      <header className="sticky top-0 z-30 flex items-center gap-6 border-b border-border bg-background/80 px-4 py-2 backdrop-blur-md">
        <Link
          href="/feed"
          aria-label="Back to feed"
          className="flex size-9 items-center justify-center rounded-full transition-colors hover:bg-white/[0.08]"
        >
          <ArrowLeft className="size-5" />
        </Link>
        <div className="min-w-0">
          <h1 className="truncate text-lg font-extrabold leading-tight">
            {profile.display_name}
          </h1>
          <p className="text-xs text-muted-foreground">
            {hydratedPosts.length} {hydratedPosts.length === 1 ? "post" : "posts"}
          </p>
        </div>
      </header>

      {/* Full-bleed banner */}
      <div
        className="h-44 bg-card bg-cover bg-center sm:h-48"
        style={
          profile.banner_url
            ? { backgroundImage: `url(${profile.banner_url})` }
            : undefined
        }
      />

      {/* Avatar + right-aligned action pills */}
      <div className="px-4 pb-4">
        <div className="flex items-end justify-between gap-3">
          <div
            className="-mt-16 flex size-28 shrink-0 items-center justify-center rounded-full border-4 border-background bg-card bg-cover bg-center text-3xl font-extrabold text-brand sm:size-32"
            style={
              profile.avatar_url
                ? { backgroundImage: `url(${profile.avatar_url})` }
                : undefined
            }
          >
            {!profile.avatar_url && profile.display_name.charAt(0).toUpperCase()}
          </div>

          <div className="flex flex-wrap items-center justify-end gap-2 pt-3">
            {isOwnProfile ? (
              <>
                {profile.role === "creator" && (
                  <Button asChild size="sm" variant="outline">
                    <Link href="/settings/payout">Payouts</Link>
                  </Button>
                )}
                <Button asChild size="sm" variant="outline">
                  <Link href="/settings/profile">Edit profile</Link>
                </Button>
              </>
            ) : (
              <>
                {profile.role === "creator" && (
                  <>
                    <TipCreatorButton creatorId={profile.id} />
                    <SubscribeCreatorButton
                      creatorId={profile.id}
                      creatorUsername={profile.username}
                      priceKobo={null}
                      activeStatus={subStatus}
                    />
                  </>
                )}
                <FollowButton
                  targetId={profile.id}
                  initialFollowing={isFollowing}
                />
              </>
            )}
          </div>
        </div>

        <div className="mt-3">
          <h2 className="text-xl font-extrabold leading-tight">
            {profile.display_name}
          </h2>
          <p className="text-sm text-muted-foreground">@{profile.username}</p>
        </div>

        {profile.bio && (
          <p className="mt-3 whitespace-pre-line text-[15px] leading-relaxed text-foreground">
            {profile.bio}
          </p>
        )}

        {(profile.category || links.length > 0) && (
          <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-1.5 text-sm text-muted-foreground">
            {profile.category && (
              <span className="inline-flex items-center gap-1">
                <Tag className="size-3.5" />
                {profile.category}
              </span>
            )}
            {links.map((l) => (
              <a
                key={l.url}
                href={l.url}
                target="_blank"
                rel="noopener noreferrer nofollow"
                className="inline-flex items-center gap-1 text-brand hover:underline"
              >
                <Link2 className="size-3.5" />
                {l.label || l.url}
              </a>
            ))}
          </div>
        )}

        <div className="mt-3 flex flex-wrap items-center justify-between gap-2 text-sm">
          <div className="flex items-center gap-4">
            <span>
              <strong className="font-bold text-foreground">
                {profile.following_count}
              </strong>{" "}
              <span className="text-muted-foreground">Following</span>
            </span>
            <span>
              <strong className="font-bold text-foreground">
                {profile.follower_count}
              </strong>{" "}
              <span className="text-muted-foreground">Followers</span>
            </span>
          </div>
          {!isOwnProfile && user && <ReportButton targetUserId={profile.id} />}
        </div>
      </div>

      {/* X-style profile tab indicator */}
      <div className="flex border-b border-border px-4">
        <div className="relative py-3 text-sm font-bold text-foreground">
          Posts
          <span className="absolute bottom-0 left-0 right-0 h-1 rounded-full bg-brand" />
        </div>
      </div>

      {/* Seamless timeline posts */}
      {hydratedPosts.length === 0 ? (
        <div className="px-6 py-12 text-center text-sm text-muted-foreground">
          @{profile.username} hasn&apos;t posted yet.
        </div>
      ) : (
        <div>
          {hydratedPosts.map((post) => (
            <PostCard key={post.id} post={post} />
          ))}
        </div>
      )}
    </div>
  );
}
