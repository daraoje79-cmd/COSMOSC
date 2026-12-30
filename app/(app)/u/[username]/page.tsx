import type { Metadata } from "next";
import { cache } from "react";
import { notFound } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { FollowButton } from "@/components/profile/follow-button";
import {
  SubscribeCreatorButton,
  TipCreatorButton,
} from "@/components/payments/pay-buttons";
import { ReportButton } from "@/components/moderation/report-button";
import Link from "next/link";

type Props = { params: Promise<{ username: string }> };

type ProfilePost = {
  id: string;
  teaser: string | null;
  visibility: "public" | "subscribers" | "paid";
  price_kobo: number | null;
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
    .select("id, teaser, visibility, price_kobo, created_at")
    .eq("author_id", profile.id)
    .eq("status", "published")
    .order("created_at", { ascending: false })
    .limit(20);
  const posts = (postRows ?? []) as ProfilePost[];

  // RLS only returns bodies the viewer is allowed to see
  const { data: bodyRows } = posts.length
    ? await supabase
        .from("post_content")
        .select("post_id, body")
        .in("post_id", posts.map((p) => p.id))
    : { data: [] };
  const bodies = new Map<string, string>(
    ((bodyRows ?? []) as { post_id: string; body: string }[]).map((b) => [
      b.post_id,
      b.body,
    ]),
  );

  const links: { label: string; url: string }[] = Array.isArray(profile.links)
    ? profile.links
    : [];

  return (
    <div className="-mx-4 -mt-6 md:mx-0 md:mt-0">
      <div
        className="h-32 bg-muted bg-cover bg-center md:rounded-xl"
        style={
          profile.banner_url
            ? { backgroundImage: `url(${profile.banner_url})` }
            : undefined
        }
      />

      <div className="px-4 md:px-0">
        <div
          className="-mt-10 flex size-20 items-center justify-center rounded-full border-4 border-background bg-card bg-cover bg-center text-2xl font-bold text-brand"
          style={
            profile.avatar_url
              ? { backgroundImage: `url(${profile.avatar_url})` }
              : undefined
          }
        >
          {!profile.avatar_url && profile.display_name.charAt(0).toUpperCase()}
        </div>

        <h1 className="mt-3 text-2xl font-bold">{profile.display_name}</h1>
        <p className="text-muted-foreground">@{profile.username}</p>

        {profile.category && (
          <span className="mt-2 inline-block rounded-full bg-muted px-3 py-1 text-xs text-muted-foreground">
            {profile.category}
          </span>
        )}

        {profile.bio && <p className="mt-3 whitespace-pre-line">{profile.bio}</p>}

        {links.length > 0 && (
          <ul className="mt-3 flex flex-wrap gap-3 text-sm">
            {links.map((l) => (
              <li key={l.url}>
                <a
                  href={l.url}
                  target="_blank"
                  rel="noopener noreferrer nofollow"
                  className="text-brand hover:underline"
                >
                  {l.label}
                </a>
              </li>
            ))}
          </ul>
        )}

        <div className="mt-4 space-y-3">
          {isOwnProfile ? (
            <div className="flex flex-wrap items-center gap-4 text-sm">
              <Link href="/settings/profile" className="text-brand hover:underline">
                Edit profile
              </Link>
              {profile.role === "creator" && (
                <Link href="/settings/payout" className="text-brand hover:underline">
                  Payouts & pricing
                </Link>
              )}
            </div>
          ) : (
            <div className="flex flex-wrap items-center gap-3">
              <FollowButton
                targetId={profile.id}
                initialFollowing={isFollowing}
                initialCount={profile.follower_count}
              />
              {profile.role === "creator" && (
                <>
                  <SubscribeCreatorButton
                    creatorId={profile.id}
                    creatorUsername={profile.username}
                    priceKobo={null}
                    activeStatus={subStatus}
                  />
                  <TipCreatorButton creatorId={profile.id} />
                </>
              )}
              {user && <ReportButton targetUserId={profile.id} />}
            </div>
          )}
          <p className="text-sm">
            <strong>{profile.following_count}</strong>{" "}
            <span className="text-muted-foreground">Following</span>
            {isOwnProfile && (
              <>
                {" · "}
                <strong>{profile.follower_count}</strong>{" "}
                <span className="text-muted-foreground">Followers</span>
              </>
            )}
          </p>
        </div>

        <div className="mt-8 space-y-3">
          {posts.length === 0 ? (
            <div className="rounded-xl border border-border bg-card p-6 text-center text-muted-foreground">
              No posts yet.
            </div>
          ) : (
            posts.map((p) => {
              const body = bodies.get(p.id);
              const preview = body !== undefined ? body : p.teaser;
              return (
                <Link
                  key={p.id}
                  href={`/post/${p.id}`}
                  className="block rounded-xl border border-border bg-card p-4 hover:bg-muted"
                >
                  <p className="line-clamp-3 whitespace-pre-line">
                    {preview || "Media post"}
                  </p>
                  <p className="mt-2 text-xs text-muted-foreground">
                    {new Date(p.created_at).toLocaleDateString("en-NG", {
                      day: "numeric",
                      month: "short",
                      year: "numeric",
                    })}
                    {p.visibility === "subscribers" && " · Subscribers only"}
                    {p.visibility === "paid" &&
                      ` · ₦${((p.price_kobo ?? 0) / 100).toLocaleString("en-NG")}`}
                    {body === undefined && p.visibility !== "public" && " · Locked"}
                  </p>
                </Link>
              );
            })
          )}
        </div>
      </div>
    </div>
  );
}