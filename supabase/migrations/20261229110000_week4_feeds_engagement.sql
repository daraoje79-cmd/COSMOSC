-- Week 4: blocks, likes, saves, comments (1 reply level), notifications, and posts_ranked

-- BLOCKS (used to exclude blocked authors from feeds)
create table if not exists blocks (
  blocker_id uuid not null references profiles(id) on delete cascade,
  blocked_id uuid not null references profiles(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (blocker_id, blocked_id),
  check (blocker_id <> blocked_id)
);

alter table blocks enable row level security;

create policy blocks_read_own on blocks
  for select using (blocker_id = auth.uid());
create policy blocks_insert_own on blocks
  for insert with check (blocker_id = auth.uid());
create policy blocks_delete_own on blocks
  for delete using (blocker_id = auth.uid());

-- LIKES
create table if not exists likes (
  user_id uuid not null references profiles(id) on delete cascade,
  post_id uuid not null references posts(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (user_id, post_id)
);

create index if not exists likes_post on likes (post_id);

alter table likes enable row level security;

create policy likes_read on likes
  for select using (true);
create policy likes_insert_own on likes
  for insert with check (user_id = auth.uid() and has_access(post_id));
create policy likes_delete_own on likes
  for delete using (user_id = auth.uid());

create or replace function public.update_like_count()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if tg_op = 'INSERT' then
    update posts set like_count = like_count + 1 where id = new.post_id;
  elsif tg_op = 'DELETE' then
    update posts set like_count = greatest(like_count - 1, 0) where id = old.post_id;
  end if;
  return null;
end;
$$;

drop trigger if exists likes_count_trigger on likes;
create trigger likes_count_trigger
  after insert or delete on likes
  for each row execute function public.update_like_count();

-- SAVES
create table if not exists saves (
  user_id uuid not null references profiles(id) on delete cascade,
  post_id uuid not null references posts(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (user_id, post_id)
);

create index if not exists saves_user_time on saves (user_id, created_at desc);

alter table saves enable row level security;

create policy saves_read_own on saves
  for select using (user_id = auth.uid());
create policy saves_insert_own on saves
  for insert with check (user_id = auth.uid());
create policy saves_delete_own on saves
  for delete using (user_id = auth.uid());

-- COMMENTS (one reply level max)
create table if not exists comments (
  id uuid primary key default gen_random_uuid(),
  post_id uuid not null references posts(id) on delete cascade,
  author_id uuid not null references profiles(id) on delete cascade,
  parent_id uuid references comments(id) on delete cascade,
  body text not null check (char_length(trim(body)) between 1 and 1000),
  created_at timestamptz not null default now()
);

create index if not exists comments_post_time on comments (post_id, created_at asc);
create index if not exists comments_parent on comments (parent_id) where parent_id is not null;

-- Enforce single reply nesting level and same post_id
create or replace function public.guard_comment_depth()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_parent record;
begin
  if new.parent_id is not null then
    select post_id, parent_id into v_parent from comments where id = new.parent_id;
    if not found then
      raise exception 'parent comment does not exist';
    end if;
    if v_parent.post_id <> new.post_id then
      raise exception 'reply must belong to the same post';
    end if;
    if v_parent.parent_id is not null then
      raise exception 'replies can only be one level deep';
    end if;
  end if;
  return new;
end;
$$;

drop trigger if exists comments_depth_guard on comments;
create trigger comments_depth_guard
  before insert on comments
  for each row execute function public.guard_comment_depth();

create or replace function public.update_comment_count()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if tg_op = 'INSERT' then
    update posts set comment_count = comment_count + 1 where id = new.post_id;
  elsif tg_op = 'DELETE' then
    update posts set comment_count = greatest(comment_count - 1, 0) where id = old.post_id;
  end if;
  return null;
end;
$$;

drop trigger if exists comments_count_trigger on comments;
create trigger comments_count_trigger
  after insert or delete on comments
  for each row execute function public.update_comment_count();

alter table comments enable row level security;

create policy comments_read on comments
  for select using (has_access(post_id));

create policy comments_insert on comments
  for insert with check (
    author_id = auth.uid()
    and has_access(post_id)
    and exists (select 1 from profiles where id = auth.uid() and is_suspended = false)
  );

-- Comment author or post creator can remove a comment
create policy comments_delete on comments
  for delete using (
    author_id = auth.uid()
    or exists (select 1 from posts where id = post_id and author_id = auth.uid())
  );

-- NOTIFICATIONS
create table if not exists notifications (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references profiles(id) on delete cascade,
  actor_id uuid references profiles(id) on delete set null,
  type text not null check (type in ('follow','like','comment','tip','subscription','payout')),
  post_id uuid references posts(id) on delete cascade,
  meta jsonb not null default '{}',
  read_at timestamptz,
  created_at timestamptz not null default now()
);

create index if not exists notifications_user_time on notifications (user_id, created_at desc);
create index if not exists notifications_user_unread on notifications (user_id) where read_at is null;

alter table notifications enable row level security;

create policy notifications_read_own on notifications
  for select using (user_id = auth.uid());

create policy notifications_update_own on notifications
  for update using (user_id = auth.uid())
  with check (user_id = auth.uid());

-- Notification triggers for follow, like, and comment
create or replace function public.notify_on_follow()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into notifications (user_id, actor_id, type)
  values (new.following_id, new.follower_id, 'follow');
  return null;
end;
$$;

drop trigger if exists follows_notify_trigger on follows;
create trigger follows_notify_trigger
  after insert on follows
  for each row execute function public.notify_on_follow();

create or replace function public.notify_on_like()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_author uuid;
begin
  select author_id into v_author from posts where id = new.post_id;
  if v_author is not null and v_author <> new.user_id then
    insert into notifications (user_id, actor_id, type, post_id)
    values (v_author, new.user_id, 'like', new.post_id);
  end if;
  return null;
end;
$$;

drop trigger if exists likes_notify_trigger on likes;
create trigger likes_notify_trigger
  after insert on likes
  for each row execute function public.notify_on_like();

create or replace function public.notify_on_comment()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_author uuid;
begin
  select author_id into v_author from posts where id = new.post_id;
  if v_author is not null and v_author <> new.author_id then
    insert into notifications (user_id, actor_id, type, post_id)
    values (v_author, new.author_id, 'comment', new.post_id);
  end if;
  return null;
end;
$$;

drop trigger if exists comments_notify_trigger on comments;
create trigger comments_notify_trigger
  after insert on comments
  for each row execute function public.notify_on_comment();

-- Enable realtime on notifications for unread badge (W4-06)
do $$
begin
  if not exists (
    select 1 from pg_publication_tables
    where pubname = 'supabase_realtime' and tablename = 'notifications'
  ) then
    alter publication supabase_realtime add table notifications;
  end if;
end $$;

-- DISCOVER FEED MATERIALIZED VIEW (W4-02)
-- score = (likes + comments * 2) / (age_hours + 2)^1.5
drop materialized view if exists posts_ranked;
create materialized view posts_ranked as
select
  p.id,
  p.author_id,
  p.teaser,
  p.visibility,
  p.price_kobo,
  p.category,
  p.like_count,
  p.comment_count,
  p.view_count,
  p.created_at,
  (
    (p.like_count + p.comment_count * 2.0)::double precision
    / power(
        greatest(extract(epoch from (now() - p.created_at)) / 3600.0, 0.0) + 2.0,
        1.5
      )
  ) as score
from posts p
join profiles u on u.id = p.author_id
where p.status = 'published'
  and u.is_suspended = false;

create unique index posts_ranked_id on posts_ranked (id);
create index posts_ranked_score on posts_ranked (score desc, id desc);
create index posts_ranked_category_score on posts_ranked (category, score desc, id desc);

grant select on posts_ranked to anon, authenticated;

create or replace function public.refresh_posts_ranked()
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  refresh materialized view concurrently posts_ranked;
end;
$$;

-- Schedule 5-minute refresh if pg_cron is enabled on the project
do $$
begin
  if exists (select 1 from pg_extension where extname = 'pg_cron') then
    perform cron.unschedule('refresh_posts_ranked')
    where exists (select 1 from cron.job where jobname = 'refresh_posts_ranked');
    perform cron.schedule(
      'refresh_posts_ranked',
      '*/5 * * * *',
      'select public.refresh_posts_ranked();'
    );
  end if;
exception when others then
  -- pg_cron may not be enabled on free projects; /api/cron/refresh-discover is the fallback
  null;
end $$;
