-- 0011 — Aggregate counters. Sourced from §10 (Stats). MVP recomputes
-- these on relevant events (rating, save, comment, etc.); Phase 3+
-- writes the update logic.

create table item_stats (
  item_id uuid primary key references items(id) on delete cascade,
  rating_count integer not null default 0,
  rating_avg numeric(3,2),
  review_count integer not null default 0,
  save_count integer not null default 0,
  list_count integer not null default 0,
  updated_at timestamptz not null default now()
);

create table user_stats (
  user_id uuid primary key references profiles(id) on delete cascade,
  rating_count integer not null default 0,
  review_count integer not null default 0,
  ranking_count integer not null default 0,
  likes_received_count integer not null default 0,
  saves_received_count integer not null default 0,
  comment_count integer not null default 0,
  updated_at timestamptz not null default now()
);
