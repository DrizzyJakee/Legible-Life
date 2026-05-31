-- Phase 7 schema/RLS-shape assertions (ACCEPTANCE P7h / P7l / P7w). Asserts the
-- migration 0028/0029 objects exist and the rewritten SELECT policies actually
-- reference can_view (the friends-visibility rewrite, not the baseline
-- public-or-owner). Read-only; no fixtures.

\set ON_ERROR_STOP on

do $$
declare
  v_qual text;
begin
  -- 0028: tombstone snapshot column.
  if not exists (
    select 1 from information_schema.columns
    where table_name = 'rankings' and column_name = 'source_ranking_title'
  ) then
    raise exception 'P7 FAIL — rankings.source_ranking_title column missing';
  end if;

  -- 0028: rankings SELECT policy rewritten to can_view.
  select qual into v_qual from pg_policies
    where tablename = 'rankings' and policyname = 'rankings_select_visible';
  if v_qual is null then
    raise exception 'P7h FAIL — rankings_select_visible policy missing';
  end if;
  if v_qual not like '%can_view%' then
    raise exception 'P7h FAIL — rankings SELECT policy does not reference can_view (got: %)', v_qual;
  end if;

  -- 0028: ranking_items SELECT policy rewritten to can_view (via parent).
  select qual into v_qual from pg_policies
    where tablename = 'ranking_items' and policyname = 'ranking_items_select_visible';
  if v_qual is null then
    raise exception 'P7h FAIL — ranking_items_select_visible policy missing';
  end if;
  if v_qual not like '%can_view%' then
    raise exception 'P7h FAIL — ranking_items SELECT policy does not reference can_view';
  end if;

  -- 0028: the created_list trigger.
  if not exists (
    select 1 from pg_trigger where tgname = 'rankings_sync_activity'
  ) then
    raise exception 'P7b FAIL — rankings_sync_activity trigger missing';
  end if;

  -- 0029: the four functions.
  if not exists (select 1 from pg_proc where proname = 'reorder_ranking') then
    raise exception 'P7d FAIL — reorder_ranking() missing';
  end if;
  if not exists (select 1 from pg_proc where proname = 'make_my_version') then
    raise exception 'P7i FAIL — make_my_version() missing';
  end if;
  if not exists (select 1 from pg_proc where proname = 'rankings_hub') then
    raise exception 'P7k FAIL — rankings_hub() missing';
  end if;
  if not exists (select 1 from pg_proc where proname = 'featured_legible_lists') then
    raise exception 'P7l FAIL — featured_legible_lists() missing';
  end if;
  if not exists (select 1 from pg_proc where proname = 'list_save_source') then
    raise exception 'P7m FAIL — list_save_source() missing';
  end if;

  -- featured_by_legible flag is present + readable (the editorial rail source).
  if not exists (
    select 1 from information_schema.columns
    where table_name = 'rankings' and column_name = 'featured_by_legible'
  ) then
    raise exception 'P7l FAIL — rankings.featured_by_legible column missing';
  end if;

  raise notice 'db-assert-lists PASS — RLS rewrite + trigger + reorder/hub/featured/make_my_version present';
end $$;

\echo 'db-assert-lists OK'
