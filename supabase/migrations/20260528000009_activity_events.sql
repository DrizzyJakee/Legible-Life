-- 0009 — Activity events ledger. Sourced from §10 (Activity Events).
-- Suggested verb values (set by application logic, not constrained here):
--   rated, reviewed, created_list, updated_list, earned_accolade,
--   liked, commented, saved, followed.

create table activity_events (
  id uuid primary key default gen_random_uuid(),
  actor_id uuid not null references profiles(id) on delete cascade,
  verb text not null,
  target_type text not null,
  target_id uuid not null,
  item_id uuid references items(id) on delete cascade,
  ranking_id uuid references rankings(id) on delete cascade,
  visibility text not null default 'friends'
    check (visibility in ('private', 'friends', 'public')),
  metadata jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

create index activity_actor_created_idx on activity_events(actor_id, created_at desc);
create index activity_visibility_created_idx on activity_events(visibility, created_at desc);
create index activity_item_idx on activity_events(item_id);
create index activity_ranking_idx on activity_events(ranking_id);
