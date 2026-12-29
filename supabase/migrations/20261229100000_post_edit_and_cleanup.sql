-- Track post edits and soft-delete timestamps for W3-06 cleanup
alter table posts
  add column if not exists updated_at timestamptz not null default now(),
  add column if not exists deleted_at timestamptz;

drop trigger if exists posts_updated_at on posts;
create trigger posts_updated_at
  before update on posts
  for each row execute function set_updated_at();

create index if not exists posts_deleted_at
  on posts (deleted_at)
  where status = 'deleted';
