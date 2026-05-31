-- Asserts the Phase 1 schema is fully landed after `supabase db reset`.
-- Backs ACCEPTANCE P1i, P1j, P1k.
--
-- Strategy: count expected tables, indexes, and RLS-enabled tables. Raise
-- exceptions with descriptive messages when counts are below target so the
-- failing assertion shows up in `psql` exit status and the verifier evidence.

do $$
declare
  expected_tables text[] := array[
    'profiles', 'friendships', 'follows',
    'items', 'media_assets', 'media_attachments',
    'ratings', 'tags', 'rating_tags',
    'rankings', 'ranking_items',
    'activity_events',
    'comments', 'reactions', 'saves',
    'item_stats', 'user_stats',
    'accolades', 'user_accolades',
    'notifications'
  ];
  expected_indexes text[] := array[
    'profiles_username_trgm_idx', 'profiles_display_name_trgm_idx',
    'friendships_requester_idx', 'friendships_addressee_idx', 'follows_following_idx',
    'items_title_trgm_idx', 'items_category_idx', 'items_metadata_gin_idx',
    'media_assets_owner_idx', 'media_attachments_target_idx', 'media_attachments_asset_idx',
    'ratings_user_created_idx', 'ratings_item_idx', 'ratings_visibility_idx',
    'rankings_user_created_idx', 'rankings_title_trgm_idx', 'ranking_items_ranking_position_idx',
    'activity_actor_created_idx', 'activity_visibility_created_idx',
    'activity_item_idx', 'activity_ranking_idx',
    'comments_target_idx', 'reactions_target_idx', 'saves_user_idx',
    'notifications_recipient_created_idx', 'notifications_unread_idx'
  ];
  rls_required_tables text[] := array[
    'ratings', 'rankings', 'ranking_items',
    'activity_events', 'comments', 'saves',
    'media_assets', 'media_attachments'
  ];
  t text;
  i text;
  table_count int;
  index_count int;
  rls_count int;
  missing_tables text[] := array[]::text[];
  missing_indexes text[] := array[]::text[];
  rls_off text[] := array[]::text[];
begin
  -- Tables
  foreach t in array expected_tables loop
    select count(*) into table_count
      from information_schema.tables
      where table_schema = 'public' and table_name = t;
    if table_count = 0 then
      missing_tables := array_append(missing_tables, t);
    end if;
  end loop;
  if array_length(missing_tables, 1) is not null then
    raise exception 'P1i FAIL — missing tables: %', array_to_string(missing_tables, ', ');
  end if;
  raise notice 'P1i PASS — all % expected tables present', array_length(expected_tables, 1);

  -- Indexes
  foreach i in array expected_indexes loop
    select count(*) into index_count
      from pg_indexes
      where schemaname = 'public' and indexname = i;
    if index_count = 0 then
      missing_indexes := array_append(missing_indexes, i);
    end if;
  end loop;
  if array_length(missing_indexes, 1) is not null then
    raise exception 'P1j FAIL — missing indexes: %', array_to_string(missing_indexes, ', ');
  end if;
  raise notice 'P1j PASS — all % expected indexes present', array_length(expected_indexes, 1);

  -- RLS enabled
  foreach t in array rls_required_tables loop
    select count(*) into rls_count
      from pg_tables
      where schemaname = 'public' and tablename = t and rowsecurity = true;
    if rls_count = 0 then
      rls_off := array_append(rls_off, t);
    end if;
  end loop;
  if array_length(rls_off, 1) is not null then
    raise exception 'P1k FAIL — RLS not enabled on: %', array_to_string(rls_off, ', ');
  end if;
  raise notice 'P1k PASS — RLS enabled on all % visibility-sensitive tables', array_length(rls_required_tables, 1);

  -- Forward-compat columns on rankings (SPEC §"Decisions locked at /scope-feature" #2).
  -- These must land in Phase 1 so Phase 7 ("Make My Version" + Featured-by-Legible
  -- rail) stays additive.
  if not exists (
    select 1 from information_schema.columns
    where table_schema = 'public' and table_name = 'rankings'
      and column_name = 'featured_by_legible'
  ) then
    raise exception 'P1i FAIL — rankings.featured_by_legible (Phase 7 forward-compat column) missing';
  end if;
  if not exists (
    select 1 from information_schema.columns
    where table_schema = 'public' and table_name = 'rankings'
      and column_name = 'source_ranking_id'
  ) then
    raise exception 'P1i FAIL — rankings.source_ranking_id (Phase 7 forward-compat column) missing';
  end if;
  raise notice 'PASS — rankings forward-compat columns present (featured_by_legible, source_ranking_id)';

  raise notice 'db-assert-schema OK';
end $$;
