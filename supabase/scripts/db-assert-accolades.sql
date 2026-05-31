-- Phase 9 schema/shape assertions (ACCEPTANCE P9b / P9g). Asserts migration 0031
-- + the seeded definitions: accolades.family present + backfilled, the 7 K1
-- definitions (Movie Critic L1+L2 + 5 single-level families) with level tables,
-- and the engine + read functions. Read-only.

\set ON_ERROR_STOP on

do $$
begin
  -- family column.
  if not exists (
    select 1 from information_schema.columns
    where table_name = 'accolades' and column_name = 'family'
  ) then
    raise exception 'P9b FAIL — accolades.family column missing';
  end if;

  -- every seeded definition has a family (backfill / seed-set).
  if exists (select 1 from accolades where family is null) then
    raise exception 'P9b FAIL — some accolades rows have a null family';
  end if;

  -- the seven K1 definitions exist (Movie Critic L1 + L2 + 5 others).
  if (select count(*) from accolades) < 7 then
    raise exception 'P9b FAIL — expected >= 7 accolade definitions, got %',
      (select count(*) from accolades);
  end if;
  if not exists (select 1 from accolades where key = 'movie_critic_l1' and level = 1) then
    raise exception 'P9b FAIL — movie_critic_l1 missing';
  end if;
  if not exists (select 1 from accolades where key = 'movie_critic_l2' and level = 2) then
    raise exception 'P9b FAIL — movie_critic_l2 missing (K1 requires Movie Critic L1/L2)';
  end if;
  if (select count(distinct level) from accolades where family = 'movie_critic') <> 2 then
    raise exception 'P9b FAIL — movie_critic must have a 2-level level table';
  end if;

  -- every rule declares a requirements[] + an xp_threshold (level table mapping).
  if exists (
    select 1 from accolades
    where jsonb_typeof(rule->'requirements') is distinct from 'array'
       or (rule->>'xp_threshold') is null
  ) then
    raise exception 'P9b FAIL — a rule is missing requirements[] or xp_threshold';
  end if;

  -- the engine + read functions exist.
  if to_regprocedure('recalculate_accolades(uuid)') is null then
    raise exception 'P9b FAIL — recalculate_accolades(uuid) missing';
  end if;
  if to_regprocedure('accolade_overview(uuid,uuid)') is null then
    raise exception 'P9g FAIL — accolade_overview(uuid,uuid) missing';
  end if;
  if to_regprocedure('accolade_detail(uuid,uuid,text)') is null then
    raise exception 'P9b FAIL — accolade_detail(uuid,uuid,text) missing';
  end if;
  if to_regprocedure('accolade_percentiles(uuid)') is null then
    raise exception 'P9b FAIL — accolade_percentiles(uuid) missing';
  end if;
  if to_regprocedure('accolade_requirement_count(uuid,jsonb)') is null then
    raise exception 'P9b FAIL — accolade_requirement_count(uuid,jsonb) missing';
  end if;

  raise notice 'db-assert-accolades: ALL PASS';
end $$;
