-- Asserts the continuous-rating-scale CHECK is landed after `supabase db reset`.
-- Backs ACCEPTANCE CR5 (DB-layer behavior). Mirrors scripts/db-assert-ratings.sql:
-- raise an exception on a mismatch so psql exits non-zero for the verifier.
--
-- We assert the live constraint DEFINITION rather than mutating rows: proving the
-- bounds are `>= 0` and `<= 5.0` (and that the old `0.5` floor is gone) logically
-- establishes that 0.0 / 4.7 are accepted and 5.1 / -0.1 are rejected, without
-- firing the ratings activity/stats triggers. The regexes tolerate Postgres
-- numeric-cast rendering, e.g. `(0)::numeric`.

do $$
declare
  cdef text;
begin
  select pg_get_constraintdef(oid) into cdef
  from pg_constraint
  where conrelid = 'public.ratings'::regclass and conname = 'ratings_rating_value_check';

  if cdef is null then
    raise exception 'CR5 FAIL — ratings_rating_value_check constraint missing';
  end if;

  -- The old 0.5 floor must be gone (accepts 0.0–0.4 now).
  if position('0.5' in cdef) > 0 then
    raise exception 'CR5 FAIL — constraint still references the 0.5 floor: %', cdef;
  end if;

  -- Lower bound is 0 → 0.0 and 4.7 accepted; -0.1 rejected.
  if cdef !~ '>=\s*\(?0(\.0)?\)?' then
    raise exception 'CR5 FAIL — lower bound is not 0: %', cdef;
  end if;

  -- Upper bound retained at 5.0 → 5.1 rejected.
  if cdef !~ '<=\s*\(?5(\.0)?\)?' then
    raise exception 'CR5 FAIL — does not cap at <= 5.0: %', cdef;
  end if;

  raise notice 'db-assert-rating-scale OK — ratings_rating_value_check = %', cdef;
end $$;
