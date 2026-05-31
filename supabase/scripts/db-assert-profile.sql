-- Phase 8 schema/shape assertions (ACCEPTANCE P8b / P8t). Asserts migration 0030
-- objects exist: profiles.taste_tags, the profile_top_items curation table + its
-- constraints + RLS, and the four can_view-scoped read functions. Read-only.

\set ON_ERROR_STOP on

do $$
declare v_rls boolean;
begin
  -- taste_tags column (text[]).
  if not exists (
    select 1 from information_schema.columns
    where table_name = 'profiles' and column_name = 'taste_tags' and data_type = 'ARRAY'
  ) then
    raise exception 'P8b FAIL — profiles.taste_tags text[] column missing';
  end if;

  -- profile_top_items table.
  if not exists (
    select 1 from information_schema.tables where table_name = 'profile_top_items'
  ) then
    raise exception 'P8b FAIL — profile_top_items table missing';
  end if;

  -- PK (user_id, surface, position) + unique (user_id, surface, item_id).
  if not exists (
    select 1 from pg_constraint where conrelid = 'profile_top_items'::regclass and contype = 'p'
  ) then
    raise exception 'P8b FAIL — profile_top_items primary key missing';
  end if;
  if not exists (
    select 1 from pg_constraint where conrelid = 'profile_top_items'::regclass and contype = 'u'
  ) then
    raise exception 'P8b FAIL — profile_top_items unique(user,surface,item) missing';
  end if;

  -- surface + position CHECK constraints.
  if not exists (
    select 1 from pg_constraint
    where conrelid = 'profile_top_items'::regclass and contype = 'c'
      and pg_get_constraintdef(oid) like '%surface%'
  ) then
    raise exception 'P8b FAIL — profile_top_items surface CHECK missing';
  end if;
  if not exists (
    select 1 from pg_constraint
    where conrelid = 'profile_top_items'::regclass and contype = 'c'
      and pg_get_constraintdef(oid) ilike '%position%'
  ) then
    raise exception 'P8b FAIL — profile_top_items position CHECK missing';
  end if;

  -- RLS enabled + owner-write policy.
  select relrowsecurity into v_rls from pg_class where oid = 'profile_top_items'::regclass;
  if not coalesce(v_rls, false) then
    raise exception 'P8b FAIL — RLS not enabled on profile_top_items';
  end if;
  if not exists (
    select 1 from pg_policies where tablename = 'profile_top_items' and policyname = 'profile_top_items_modify'
  ) then
    raise exception 'P8b FAIL — profile_top_items owner-write policy missing';
  end if;

  -- The four read functions (the profile-identity derivations).
  if not exists (select 1 from pg_proc where proname = 'profile_top5') then
    raise exception 'P8d FAIL — profile_top5() missing';
  end if;
  if not exists (select 1 from pg_proc where proname = 'profile_top_genres') then
    raise exception 'P8g FAIL — profile_top_genres() missing';
  end if;
  if not exists (select 1 from pg_proc where proname = 'profile_lists') then
    raise exception 'P8h FAIL — profile_lists() missing';
  end if;
  if not exists (select 1 from pg_proc where proname = 'profile_activity') then
    raise exception 'P8h FAIL — profile_activity() missing';
  end if;

  raise notice 'db-assert-profile PASS — taste_tags + profile_top_items + RLS + 4 read fns present';
end $$;

\echo 'db-assert-profile OK'
