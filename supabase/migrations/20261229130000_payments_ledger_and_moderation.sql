-- Weeks 5-8 schema: transactions, webhook_events, subscription grace period,
-- post_views (deduplicated), reports, and audit_log.

-- SUBSCRIPTIONS grace period for invoice.payment_failed -> past_due (W6)
alter table subscriptions
  add column if not exists grace_until timestamptz;

-- Update has_access to honor 3-day past_due grace window
create or replace function public.has_access(p_post uuid)
returns boolean
language sql
security definer
stable
set search_path = public
as $$
  select exists (
    select 1 from posts p
    where p.id = p_post
      and p.status = 'published'
      and (
        p.visibility = 'public'
        or p.author_id = auth.uid()
        or (p.visibility = 'subscribers' and exists (
              select 1 from subscriptions s
              where s.subscriber_id = auth.uid()
                and s.creator_id = p.author_id
                and (
                  (s.status in ('active','non_renewing') and s.current_period_end > now())
                  or (s.status = 'past_due' and s.grace_until > now())
                )))
        or (p.visibility = 'paid' and exists (
              select 1 from purchases u
              where u.buyer_id = auth.uid() and u.post_id = p.id))
      )
  );
$$;

-- TRANSACTIONS (immutable ledger; only status and paystack_tx_id may advance)
create table if not exists transactions (
  id uuid primary key default gen_random_uuid(),
  reference text unique not null,
  buyer_id uuid not null references profiles(id),
  creator_id uuid not null references profiles(id),
  post_id uuid references posts(id) on delete set null,
  type tx_type not null,
  status tx_status not null default 'pending',
  gross_kobo int not null check (gross_kobo >= 10000),
  platform_fee_kobo int not null check (platform_fee_kobo >= 0),
  net_kobo int not null check (net_kobo >= 0),
  currency text not null default 'NGN',
  paystack_tx_id text,
  metadata jsonb not null default '{}',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (gross_kobo = platform_fee_kobo + net_kobo)
);

create index if not exists tx_creator_time on transactions (creator_id, created_at desc);
create index if not exists tx_buyer_time on transactions (buyer_id, created_at desc);
create index if not exists tx_status_time on transactions (status, created_at desc);

create or replace function public.guard_transactions_immutable()
returns trigger
language plpgsql
as $$
begin
  if tg_op = 'DELETE' then
    raise exception 'transactions ledger rows cannot be deleted';
  end if;
  if new.reference is distinct from old.reference
     or new.buyer_id is distinct from old.buyer_id
     or new.creator_id is distinct from old.creator_id
     or new.type is distinct from old.type
     or new.gross_kobo is distinct from old.gross_kobo
     or new.platform_fee_kobo is distinct from old.platform_fee_kobo
     or new.net_kobo is distinct from old.net_kobo
     or new.currency is distinct from old.currency then
    raise exception 'immutable transaction ledger fields cannot be modified';
  end if;
  new.updated_at = now();
  return new;
end;
$$;

drop trigger if exists transactions_immutable_guard on transactions;
create trigger transactions_immutable_guard
  before update or delete on transactions
  for each row execute function public.guard_transactions_immutable();

alter table transactions enable row level security;

create policy tx_read_parties on transactions
  for select using (buyer_id = auth.uid() or creator_id = auth.uid());
-- Writes are performed exclusively by the server using the service role.

-- WEBHOOK EVENTS (idempotency log)
create table if not exists webhook_events (
  id uuid primary key default gen_random_uuid(),
  event_key text unique not null,
  event_type text not null,
  payload jsonb not null,
  status text not null default 'processed' check (status in ('processed','failed')),
  error_message text,
  created_at timestamptz not null default now()
);

create index if not exists webhook_events_time on webhook_events (created_at desc);
create index if not exists webhook_events_status on webhook_events (status, created_at desc);

alter table webhook_events enable row level security;
-- No client policies: accessed via service role in webhook handler and admin routes.

-- DEDUPLICATED POST VIEWS (W8)
create table if not exists post_views (
  post_id uuid not null references posts(id) on delete cascade,
  viewer_key text not null,
  viewed_date date not null default current_date,
  primary key (post_id, viewer_key, viewed_date)
);

alter table post_views enable row level security;

create or replace function public.record_post_view(
  p_post uuid,
  p_viewer_key text
)
returns boolean
language plpgsql
security definer
set search_path = public
as $$
declare
  v_inserted int;
begin
  if p_viewer_key is null or char_length(p_viewer_key) < 4 then
    return false;
  end if;

  insert into post_views (post_id, viewer_key, viewed_date)
  select id, p_viewer_key, current_date
  from posts
  where id = p_post and status = 'published'
  on conflict do nothing;

  get diagnostics v_inserted = row_count;
  if v_inserted > 0 then
    update posts set view_count = view_count + 1 where id = p_post;
    return true;
  end if;
  return false;
end;
$$;

grant execute on function public.record_post_view(uuid, text) to anon, authenticated;

-- REPORTS (W8 moderation queue)
create table if not exists reports (
  id uuid primary key default gen_random_uuid(),
  reporter_id uuid not null references profiles(id) on delete cascade,
  post_id uuid references posts(id) on delete cascade,
  target_user_id uuid references profiles(id) on delete cascade,
  reason text not null check (char_length(trim(reason)) between 2 and 80),
  details text default '' check (char_length(details) <= 500),
  status report_status not null default 'open',
  resolved_by uuid references profiles(id) on delete set null,
  resolved_at timestamptz,
  created_at timestamptz not null default now(),
  check (post_id is not null or target_user_id is not null)
);

create index if not exists reports_status_time on reports (status, created_at desc);

alter table reports enable row level security;

create policy reports_insert_own on reports
  for insert with check (reporter_id = auth.uid());

create policy reports_read_own on reports
  for select using (reporter_id = auth.uid());

-- AUDIT LOG (W8 admin actions)
create table if not exists audit_log (
  id uuid primary key default gen_random_uuid(),
  actor_id uuid not null references profiles(id),
  action text not null,
  target_type text not null,
  target_id text not null,
  details jsonb not null default '{}',
  created_at timestamptz not null default now()
);

create index if not exists audit_log_time on audit_log (created_at desc);

alter table audit_log enable row level security;
-- Service role writes and admin server queries only.
