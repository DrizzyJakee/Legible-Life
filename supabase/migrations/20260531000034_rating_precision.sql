-- 0034 — Two-decimal rating precision (feature: rating-precise-entry).
-- Widen ratings.rating_value from numeric(3,1) (one decimal) to numeric(3,2) so a
-- typed value like 4.82 persists exactly. This is a forward-only WIDENING: every
-- existing one-decimal value casts losslessly (4.5 → 4.50) and the 0–5 range is
-- unchanged, so it is backward-compatible and needs no data backfill. The implicit
-- numeric→numeric cast needs no USING clause; the existing
-- `ratings_rating_value_check` (0 ≤ value ≤ 5, from migration 0033) is retained and
-- re-validated automatically. Step granularity (0.01) is enforced by the
-- @legible/validators Zod schema, not the DB.

alter table ratings
  alter column rating_value type numeric(3, 2);
