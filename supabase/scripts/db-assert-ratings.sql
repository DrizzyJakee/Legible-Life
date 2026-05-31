-- Asserts the Phase 3 rating write-path schema is landed after `supabase db
-- reset`. Backs ACCEPTANCE P3r (and the schema half of P3a/P3g/P3h/P3l).
-- Mirrors scripts/db-assert-media.sql: raise exception on a missing object so
-- psql exits non-zero for the verifier.

do $$
declare
  col text;
  fn text;
  tbl text;
  required_event_cols text[] := array[
    'actor_id', 'verb', 'target_type', 'target_id', 'item_id', 'visibility'
  ];
  required_fns text[] := array[
    'recompute_item_stats', 'recompute_user_stats', 'sync_rating_activity'
  ];
  required_stats_tables text[] := array['item_stats', 'user_stats'];
begin
  -- P3a — title + subtitle trigram indexes for the minimal item search.
  if not exists (
    select 1 from pg_indexes
    where schemaname = 'public' and indexname = 'items_title_trgm_idx'
  ) then
    raise exception 'P3a FAIL — items_title_trgm_idx missing';
  end if;
  if not exists (
    select 1 from pg_indexes
    where schemaname = 'public' and indexname = 'items_subtitle_trgm_idx'
  ) then
    raise exception 'P3a FAIL — items_subtitle_trgm_idx missing (migration 0018)';
  end if;
  raise notice 'P3a PASS — title + subtitle trigram indexes present';

  -- P3r — ratings unique (user_id, item_id) constraint (upsert / re-rate key).
  if not exists (
    select 1
    from pg_constraint c
    join pg_class t on t.oid = c.conrelid
    where t.relname = 'ratings'
      and c.contype = 'u'
      and (
        select array_agg(a.attname::text order by a.attname::text)
        from pg_attribute a
        where a.attrelid = c.conrelid and a.attnum = any (c.conkey)
      ) = array['item_id', 'user_id']
  ) then
    raise exception 'P3r FAIL — ratings unique (user_id, item_id) constraint missing';
  end if;
  raise notice 'P3r PASS — ratings unique (user_id, item_id) present';

  -- P3r — activity_events shape (the rating event ledger target).
  foreach col in array required_event_cols loop
    if not exists (
      select 1 from information_schema.columns
      where table_schema = 'public' and table_name = 'activity_events' and column_name = col
    ) then
      raise exception 'P3r FAIL — activity_events.% column missing', col;
    end if;
  end loop;
  raise notice 'P3r PASS — activity_events shape present';

  -- P3r — denormalized stats tables.
  foreach tbl in array required_stats_tables loop
    if not exists (
      select 1 from information_schema.tables
      where table_schema = 'public' and table_name = tbl
    ) then
      raise exception 'P3r FAIL — % table missing', tbl;
    end if;
  end loop;
  raise notice 'P3r PASS — item_stats + user_stats present';

  -- P3r — the write-path functions (migration 0019).
  foreach fn in array required_fns loop
    if not exists (select 1 from pg_proc where proname = fn) then
      raise exception 'P3r FAIL — function %() missing (migration 0019)', fn;
    end if;
  end loop;
  raise notice 'P3r PASS — recompute_item_stats / recompute_user_stats / sync_rating_activity present';

  -- P3r — the AFTER INSERT/UPDATE/DELETE trigger on ratings.
  if not exists (
    select 1
    from pg_trigger tg
    join pg_class t on t.oid = tg.tgrelid
    where t.relname = 'ratings' and tg.tgname = 'ratings_sync_activity' and not tg.tgisinternal
  ) then
    raise exception 'P3r FAIL — ratings_sync_activity trigger missing (migration 0019)';
  end if;
  raise notice 'P3r PASS — ratings_sync_activity trigger present';

  raise notice 'db-assert-ratings OK';
end $$;
