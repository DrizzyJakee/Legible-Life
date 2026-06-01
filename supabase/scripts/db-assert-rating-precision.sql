-- Asserts the rating-precise-entry column widening is landed after `supabase db reset`.
-- Backs ACCEPTANCE RP8 (DB-layer behavior). Mirrors scripts/db-assert-rating-scale.sql:
-- raise an exception on a mismatch so psql exits non-zero for the verifier.
--
-- Proves (a) ratings.rating_value now stores TWO decimals (numeric scale = 2), so a
-- typed 4.82 persists exactly instead of rounding to 4.8, and (b) the 0–5 CHECK
-- survived the column-type change (no regression of the continuous-rating-scale work).

do $$
declare
  prec int;
  scale int;
  cdef text;
begin
  select numeric_precision, numeric_scale
    into prec, scale
  from information_schema.columns
  where table_schema = 'public'
    and table_name = 'ratings'
    and column_name = 'rating_value';

  if scale is null then
    raise exception 'RP8 FAIL — ratings.rating_value column not found';
  end if;

  -- Scale 2 → two decimals (4.82) persist; precision 3 still spans 0.00–9.99 ⊇ 0–5.
  if scale <> 2 then
    raise exception 'RP8 FAIL — ratings.rating_value scale is % (expected 2 for 0.01 precision)', scale;
  end if;
  if prec <> 3 then
    raise exception 'RP8 FAIL — ratings.rating_value precision is % (expected 3)', prec;
  end if;

  -- The 0–5 CHECK must still be present after the ALTER COLUMN TYPE.
  select pg_get_constraintdef(oid) into cdef
  from pg_constraint
  where conrelid = 'public.ratings'::regclass and conname = 'ratings_rating_value_check';

  if cdef is null then
    raise exception 'RP8 FAIL — ratings_rating_value_check missing after the type change';
  end if;
  if cdef !~ '>=\s*\(?0(\.0+)?\)?' then
    raise exception 'RP8 FAIL — lower bound is not 0: %', cdef;
  end if;
  if cdef !~ '<=\s*\(?5(\.0+)?\)?' then
    raise exception 'RP8 FAIL — does not cap at <= 5: %', cdef;
  end if;

  raise notice 'db-assert-rating-precision OK — numeric(%,%), check = %', prec, scale, cdef;
end $$;
