-- 0010 — Comments, reactions, saves. All polymorphic (target_type + target_id).
-- Sourced from §10 (Comments, Reactions, and Saves).

create table comments (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references profiles(id) on delete cascade,
  target_type text not null check (target_type in ('rating', 'ranking', 'activity_event', 'comment')),
  target_id uuid not null,
  parent_comment_id uuid references comments(id) on delete cascade,
  body text not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz
);

create table reactions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references profiles(id) on delete cascade,
  target_type text not null check (target_type in ('rating', 'ranking', 'activity_event', 'comment')),
  target_id uuid not null,
  reaction_type text not null default 'like',
  created_at timestamptz not null default now(),
  unique (user_id, target_type, target_id, reaction_type)
);

create table saves (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references profiles(id) on delete cascade,
  target_type text not null check (target_type in ('item', 'ranking')),
  target_id uuid not null,
  source_user_id uuid references profiles(id) on delete set null,
  source_activity_id uuid references activity_events(id) on delete set null,
  created_at timestamptz not null default now(),
  unique (user_id, target_type, target_id)
);

create index comments_target_idx on comments(target_type, target_id, created_at);
create index reactions_target_idx on reactions(target_type, target_id);
create index saves_user_idx on saves(user_id, created_at desc);
