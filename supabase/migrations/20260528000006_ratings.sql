-- 0006 — Ratings (universal review/score per user per item).
-- Sourced from §10 (Ratings and Reviews). rating_value is 0.5–5.0 in
-- half-step increments (validated by the @legible/validators Zod schema
-- in addition to this DB check).

create table ratings (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references profiles(id) on delete cascade,
  item_id uuid not null references items(id) on delete cascade,
  rating_value numeric(3,1) not null check (rating_value >= 0.5 and rating_value <= 5.0),
  review_text text,
  visibility text not null default 'friends'
    check (visibility in ('private', 'friends', 'public')),
  experienced_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (user_id, item_id)
);

create index ratings_user_created_idx on ratings(user_id, created_at desc);
create index ratings_item_idx on ratings(item_id);
create index ratings_visibility_idx on ratings(visibility);
