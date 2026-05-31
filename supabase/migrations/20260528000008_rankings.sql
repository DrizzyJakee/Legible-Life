-- 0008 — Rankings (custom lists) + ranking_items. Sourced from §10
-- (Rankings and Lists). Includes two **forward-compat columns** added
-- in Phase 1 so later phases stay additive (per
-- features/phase-1-technical-foundation/SPEC.md "Decisions locked at
-- /scope-feature"):
--
--   - `featured_by_legible` — set by admin in Phase 11 to populate the
--     editorial "Featured by Legible" rail (Phase 7 / ACCEPTANCE H7).
--   - `source_ranking_id` — non-null when this ranking is a "Make My
--     Version" clone (Phase 7 / ACCEPTANCE H4); preserves attribution.

create table rankings (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references profiles(id) on delete cascade,
  title text not null,
  slug text,
  description text,
  category text,
  visibility text not null default 'public'
    check (visibility in ('private', 'friends', 'public')),
  cover_image_url text,
  is_featured_on_profile boolean not null default false,
  featured_by_legible boolean not null default false,
  source_ranking_id uuid references rankings(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table ranking_items (
  id uuid primary key default gen_random_uuid(),
  ranking_id uuid not null references rankings(id) on delete cascade,
  item_id uuid not null references items(id) on delete cascade,
  position integer not null,
  note text,
  created_at timestamptz not null default now(),
  unique (ranking_id, item_id),
  unique (ranking_id, position)
);

create index rankings_user_created_idx on rankings(user_id, created_at desc);
create index rankings_title_trgm_idx on rankings using gin (title gin_trgm_ops);
create index ranking_items_ranking_position_idx on ranking_items(ranking_id, position);
