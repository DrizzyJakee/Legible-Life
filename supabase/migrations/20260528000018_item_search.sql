-- 0018 — Phase 3: subtitle trigram coverage for the minimal item search.
--
-- Phase 1 created items_title_trgm_idx (title only). ACCEPTANCE D1/P3a requires
-- matching by title AND subtitle, and the `+ → search` flow queries both. This
-- adds a second trigram GIN index over `subtitle` so an ILIKE/word_similarity
-- query on either column is index-backed. No tsvector / generated column here —
-- the full five-tab Search with relevance ordering is Phase 6.
--
-- pg_trgm is already enabled (migration 0001).

create index if not exists items_subtitle_trgm_idx on items using gin (subtitle gin_trgm_ops);
