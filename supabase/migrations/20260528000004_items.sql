-- 0004 — Items. Every rateable thing (movie, show, album, song, book,
-- restaurant, bar, place, event, podcast, game, other). Sourced from §10 (Items).

create table items (
  id uuid primary key default gen_random_uuid(),
  category text not null,
  title text not null,
  subtitle text,
  description text,
  image_url text,
  source text,
  source_id text,
  canonical_key text,
  location_lat numeric,
  location_lng numeric,
  city text,
  region text,
  country text,
  metadata jsonb not null default '{}'::jsonb,
  created_by uuid references profiles(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (source, source_id)
);

create index items_title_trgm_idx on items using gin (title gin_trgm_ops);
create index items_category_idx on items(category);
create index items_metadata_gin_idx on items using gin (metadata);
