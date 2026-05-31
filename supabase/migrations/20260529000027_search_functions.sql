-- 0027 — Phase 6: the five-tab search read layer (project I2/I3/I5 / ACCEPTANCE
-- P6c–P6h, P6m–P6o, P6u).
--
-- Four SECURITY DEFINER SQL functions (the 0025 feed_* pattern: STABLE, pinned
-- search_path, viewer as a parameter) — one per entity. Relevance blends the
-- tsvector rank (ts_rank_cd over the 0026 generated column, GIN-index-backed via
-- the `@@` path) with trigram `word_similarity` so an exact/prefix hit (ts match)
-- outranks a typo-only hit — P6h. The candidate WHERE matches the ts query OR a
-- `word_similarity` ≥ 0.4, so a query within edit distance ≤ 2 of a title/name
-- word still hits — P6g. `word_similarity(q, doc)` (not plain `similarity`) is used
-- so a single-word typo query still scores against the best-matching word of a
-- multi-word title; the function form is threshold-deterministic (no GUC) for the
-- psql tests, while the existing pg_trgm GIN indexes remain available for the
-- operator form at scale.
--
-- Visibility (project I5):
--   * search_lists is scoped by can_view (private hidden; friends-only to accepted
--     friends; blocked excluded both ways) — 0022 can_view.
--   * search_people excludes blocked (both directions) + self; muted are NOT
--     excluded (mute is feed-only — scope decision 4).
--   * search_titles / search_places are a public catalog (items have no per-viewer
--     visibility); the `viewer` arg is kept for a uniform signature.
-- The edge `search` function rpc-calls these and hydrates ranking creator/preview.

-- People (project I2). websearch_to_tsquery is injection-safe (it parses, never
-- executes the raw string).
create or replace function search_people(viewer uuid, q text, lim int)
returns table (id uuid, username text, display_name text, avatar_url text, relevance numeric)
language sql
stable
security definer
set search_path = public
as $$
  select
    p.id,
    p.username,
    p.display_name,
    p.avatar_url,
    (ts_rank_cd(p.search_tsv, websearch_to_tsquery('simple', q))
      + 0.5 * greatest(word_similarity(q, p.username), word_similarity(q, p.display_name)))::numeric as relevance
  from profiles p
  where p.id <> viewer
    and (
      p.search_tsv @@ websearch_to_tsquery('simple', q)
      or word_similarity(q, p.username) >= 0.4
      or word_similarity(q, p.display_name) >= 0.4
    )
    and not exists (
      select 1 from blocks b
      where (b.blocker_id = viewer and b.blocked_id = p.id)
         or (b.blocker_id = p.id and b.blocked_id = viewer)
    )
  order by relevance desc, p.username asc
  limit lim;
$$;

-- Lists (project I3 + I5). can_view enforces visibility + blocked-both-ways.
create or replace function search_lists(viewer uuid, q text, lim int)
returns table (id uuid, title text, user_id uuid, relevance numeric)
language sql
stable
security definer
set search_path = public
as $$
  select
    r.id,
    r.title,
    r.user_id,
    (ts_rank_cd(r.search_tsv, websearch_to_tsquery('simple', q))
      + 0.5 * greatest(word_similarity(q, r.title), word_similarity(q, coalesce(r.description, ''))))::numeric as relevance
  from rankings r
  where (
      r.search_tsv @@ websearch_to_tsquery('simple', q)
      or word_similarity(q, r.title) >= 0.4
      or word_similarity(q, coalesce(r.description, '')) >= 0.4
    )
    and can_view(viewer, r.user_id, r.visibility)
  order by relevance desc, r.created_at desc
  limit lim;
$$;

-- Titles (project I3). Items are a public catalog — no can_view.
create or replace function search_titles(viewer uuid, q text, lim int)
returns table (id uuid, category text, title text, subtitle text, image_url text, relevance numeric)
language sql
stable
security definer
set search_path = public
as $$
  select
    i.id,
    i.category,
    i.title,
    i.subtitle,
    i.image_url,
    (ts_rank_cd(i.search_tsv, websearch_to_tsquery('simple', q))
      + 0.5 * greatest(word_similarity(q, i.title), word_similarity(q, coalesce(i.subtitle, ''))))::numeric as relevance
  from items i
  where (
      i.search_tsv @@ websearch_to_tsquery('simple', q)
      or word_similarity(q, i.title) >= 0.4
      or word_similarity(q, coalesce(i.subtitle, '')) >= 0.4
    )
  order by relevance desc, i.title asc
  limit lim;
$$;

-- Places (project I3). The location-bearing item categories only.
create or replace function search_places(viewer uuid, q text, lim int)
returns table (id uuid, category text, title text, subtitle text, image_url text, relevance numeric)
language sql
stable
security definer
set search_path = public
as $$
  select
    i.id,
    i.category,
    i.title,
    i.subtitle,
    i.image_url,
    (ts_rank_cd(i.search_tsv, websearch_to_tsquery('simple', q))
      + 0.5 * greatest(word_similarity(q, i.title), word_similarity(q, coalesce(i.subtitle, ''))))::numeric as relevance
  from items i
  where i.category in ('restaurant', 'bar', 'place')
    and (
      i.search_tsv @@ websearch_to_tsquery('simple', q)
      or word_similarity(q, i.title) >= 0.4
      or word_similarity(q, coalesce(i.subtitle, '')) >= 0.4
    )
  order by relevance desc, i.title asc
  limit lim;
$$;
