-- 0007 — Tags applied to ratings. Sourced from §10 (Tags).

create table tags (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  category text,
  created_at timestamptz not null default now(),
  unique (name, category)
);

create table rating_tags (
  rating_id uuid not null references ratings(id) on delete cascade,
  tag_id uuid not null references tags(id) on delete cascade,
  primary key (rating_id, tag_id)
);
