-- Asserts the Phase 4 accounts-&-social-graph schema is landed after `supabase
-- db reset`. Backs ACCEPTANCE P4v (and the schema half of P4h/P4l/P4n).
-- Mirrors scripts/db-assert-ratings.sql: raise exception on a missing object so
-- psql exits non-zero for the verifier.

do $$
declare
  tbl text;
  idx text;
  fn text;
  required_tables text[] := array['blocks', 'mutes'];
  required_indexes text[] := array[
    'blocks_blocked_idx', 'mutes_muter_idx', 'friendships_pair_uidx'
  ];
  required_fns text[] := array[
    'enforce_block_cleanup', 'reject_friendship_when_blocked',
    'reject_follow_when_blocked', 'are_friends', 'can_view', 'friend_suggestions'
  ];
begin
  -- P4l / P4m — block + mute tables.
  foreach tbl in array required_tables loop
    if not exists (
      select 1 from information_schema.tables
      where table_schema = 'public' and table_name = tbl
    ) then
      raise exception 'P4v FAIL — % table missing (migration 0020)', tbl;
    end if;
  end loop;
  raise notice 'P4v PASS — blocks + mutes tables present';

  -- P4h — canonical-pair guard + the reverse-lookup indexes.
  foreach idx in array required_indexes loop
    if not exists (
      select 1 from pg_indexes where schemaname = 'public' and indexname = idx
    ) then
      raise exception 'P4v FAIL — index % missing', idx;
    end if;
  end loop;
  raise notice 'P4v PASS — friendships_pair_uidx + blocks/mutes indexes present';

  -- P4h / P4l / P4j / P4n — functions.
  foreach fn in array required_fns loop
    if not exists (select 1 from pg_proc where proname = fn) then
      raise exception 'P4v FAIL — function %() missing', fn;
    end if;
  end loop;
  raise notice 'P4v PASS — block triggers + are_friends/can_view/friend_suggestions present';

  -- P4l — block triggers wired.
  if not exists (
    select 1 from pg_trigger tg join pg_class t on t.oid = tg.tgrelid
    where t.relname = 'blocks' and tg.tgname = 'blocks_enforce_cleanup' and not tg.tgisinternal
  ) then
    raise exception 'P4v FAIL — blocks_enforce_cleanup trigger missing (migration 0021)';
  end if;
  if not exists (
    select 1 from pg_trigger tg join pg_class t on t.oid = tg.tgrelid
    where t.relname = 'friendships' and tg.tgname = 'friendships_reject_when_blocked'
      and not tg.tgisinternal
  ) then
    raise exception 'P4v FAIL — friendships_reject_when_blocked trigger missing';
  end if;
  if not exists (
    select 1 from pg_trigger tg join pg_class t on t.oid = tg.tgrelid
    where t.relname = 'follows' and tg.tgname = 'follows_reject_when_blocked'
      and not tg.tgisinternal
  ) then
    raise exception 'P4v FAIL — follows_reject_when_blocked trigger missing';
  end if;
  raise notice 'P4v PASS — block cleanup + prevent-edge triggers wired';

  -- P4n — the friend-aware RLS rewrite replaced the Phase-1 public-or-owner
  -- SELECT policies with can_view-based ones.
  if not exists (
    select 1 from pg_policies
    where schemaname = 'public' and tablename = 'ratings' and policyname = 'ratings_select_visible'
  ) then
    raise exception 'P4v FAIL — ratings_select_visible policy missing (migration 0022)';
  end if;
  if exists (
    select 1 from pg_policies
    where schemaname = 'public' and tablename = 'ratings'
      and policyname = 'ratings_select_public_or_owner'
  ) then
    raise exception 'P4v FAIL — stale ratings_select_public_or_owner policy still present';
  end if;
  if not exists (
    select 1 from pg_policies
    where schemaname = 'public' and tablename = 'activity_events'
      and policyname = 'activity_events_select_visible'
  ) then
    raise exception 'P4v FAIL — activity_events_select_visible policy missing (migration 0022)';
  end if;
  raise notice 'P4v PASS — friend-aware RLS rewrite (ratings + activity_events) in place';

  raise notice 'db-assert-social OK';
end $$;
