-- 0033 — Continuous rating scale (feature: continuous-rating-scale).
-- Widen the ratings.rating_value CHECK from "0.5–5.0" to "0–5". The column type
-- stays numeric(3,1) (one decimal), so values like 4.7 already fit; 0 becomes a
-- valid, intentional rating. Step granularity (0.1) is enforced by the
-- @legible/validators Zod schema, not the DB. This is a forward-only WIDENING
-- (superset): every value the old constraint allowed still passes, so it is
-- backward-compatible and needs no data backfill.

alter table ratings drop constraint ratings_rating_value_check;

alter table ratings
  add constraint ratings_rating_value_check
  check (rating_value >= 0.0 and rating_value <= 5.0);
