-- Trigram-backed creator search RPC using existing profiles_search GIN index (W4-07)
create or replace function public.search_creators(
  p_query text default '',
  p_category text default null,
  p_limit int default 20
)
returns table (
  id uuid,
  username text,
  display_name text,
  bio text,
  avatar_url text,
  category text,
  follower_count int
)
language sql
stable
security invoker
set search_path = public
as $$
  with q as (
    select
      nullif(trim(coalesce(p_query, '')), '') as term,
      nullif(trim(coalesce(p_category, '')), '') as cat,
      least(greatest(coalesce(p_limit, 20), 1), 50) as lim
  )
  select
    p.id,
    p.username::text,
    p.display_name,
    coalesce(p.bio, '') as bio,
    p.avatar_url,
    p.category,
    p.follower_count
  from profiles p, q
  where p.role = 'creator'
    and p.is_suspended = false
    and (q.cat is null or p.category = q.cat)
    and (
      q.term is null
      or (p.username::text || ' ' || p.display_name) ilike '%' || q.term || '%'
    )
  order by
    case
      when q.term is null then 0
      else similarity(p.username::text || ' ' || p.display_name, q.term)
    end desc,
    p.follower_count desc,
    p.created_at desc
  limit (select lim from q);
$$;

grant execute on function public.search_creators(text, text, int) to anon, authenticated;
