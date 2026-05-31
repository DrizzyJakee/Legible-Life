-- 0026 — Phase 6: full-text relevance columns (project I3 / ACCEPTANCE P6t, P6u).
--
-- Adds stored generated `tsvector` columns (+ GIN) on items / rankings /
-- profiles so search relevance is index-backed (ts_rank_cd). The existing
-- pg_trgm GIN indexes (profiles 0002, items 0004/0018, rankings 0008) stay and
-- provide the typo-tolerance path (the `%` operator / similarity()).
--
-- `to_tsvector('<cfg>', …)` with an explicit config is IMMUTABLE, so it is legal
-- in a GENERATED column (the standard PostgreSQL §12.2.2 pattern). We use the
-- 'simple' config (no stemming) so relevance is deterministic for the psql
-- tests; typo tolerance comes from trigram similarity, not the stemmer. `title`
-- is weight A, secondary text (subtitle / description) is weight B; profile
-- username + display_name are both A (identity).

alter table items
  add column search_tsv tsvector
  generated always as (
    setweight(to_tsvector('simple', coalesce(title, '')), 'A') ||
    setweight(to_tsvector('simple', coalesce(subtitle, '')), 'B')
  ) stored;
create index items_search_tsv_idx on items using gin (search_tsv);

alter table rankings
  add column search_tsv tsvector
  generated always as (
    setweight(to_tsvector('simple', coalesce(title, '')), 'A') ||
    setweight(to_tsvector('simple', coalesce(description, '')), 'B')
  ) stored;
create index rankings_search_tsv_idx on rankings using gin (search_tsv);

alter table profiles
  add column search_tsv tsvector
  generated always as (
    setweight(to_tsvector('simple', coalesce(username, '')), 'A') ||
    setweight(to_tsvector('simple', coalesce(display_name, '')), 'A')
  ) stored;
create index profiles_search_tsv_idx on profiles using gin (search_tsv);
