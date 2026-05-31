-- Phase 5 schema assertions: the feed/post read layer + interaction-visibility
-- RLS + threading/notification triggers + the FYP flag exist after db:reset.
-- Backs ACCEPTANCE P5u (and the schema side of P5n/P5o). Pure existence checks;
-- behavior is proven by test-feed-rls.sql / test-fyp.sql.

do $$
begin
  -- predicates (0023)
  if not exists (select 1 from pg_proc where proname = 'can_view_target') then
    raise exception 'db-assert-feed FAIL — can_view_target() missing';
  end if;
  if not exists (select 1 from pg_proc where proname = 'target_owner') then
    raise exception 'db-assert-feed FAIL — target_owner() missing';
  end if;

  -- reactions RLS enabled + visibility-aware SELECT + owner modify (0023)
  if not (select relrowsecurity from pg_class where relname = 'reactions') then
    raise exception 'db-assert-feed FAIL — RLS not enabled on reactions';
  end if;
  if not exists (select 1 from pg_policies where tablename = 'reactions' and policyname = 'reactions_select_visible') then
    raise exception 'db-assert-feed FAIL — reactions_select_visible policy missing';
  end if;
  if not exists (select 1 from pg_policies where tablename = 'reactions' and policyname = 'reactions_modify_owner') then
    raise exception 'db-assert-feed FAIL — reactions_modify_owner policy missing';
  end if;

  -- comments SELECT is visibility-aware, not world-readable (0023)
  if not exists (select 1 from pg_policies where tablename = 'comments' and policyname = 'comments_select_visible') then
    raise exception 'db-assert-feed FAIL — comments_select_visible policy missing';
  end if;
  if exists (select 1 from pg_policies where tablename = 'comments' and policyname = 'comments_select_all') then
    raise exception 'db-assert-feed FAIL — world-readable comments_select_all still present';
  end if;

  -- comment idempotency + one-level depth + notification triggers (0024)
  if not exists (
    select 1 from information_schema.columns
    where table_name = 'comments' and column_name = 'client_token'
  ) then
    raise exception 'db-assert-feed FAIL — comments.client_token column missing';
  end if;
  if not exists (select 1 from pg_indexes where indexname = 'comments_user_client_token_uidx') then
    raise exception 'db-assert-feed FAIL — comments_user_client_token_uidx missing';
  end if;
  if not exists (select 1 from pg_trigger where tgname = 'comments_enforce_depth') then
    raise exception 'db-assert-feed FAIL — comments_enforce_depth trigger missing';
  end if;
  if not exists (select 1 from pg_trigger where tgname = 'comments_notify') then
    raise exception 'db-assert-feed FAIL — comments_notify trigger missing';
  end if;
  if not exists (select 1 from pg_trigger where tgname = 'reactions_notify') then
    raise exception 'db-assert-feed FAIL — reactions_notify trigger missing';
  end if;

  -- FYP feature flag (0025)
  if not exists (select 1 from feature_flags where key = 'fyp_ranking') then
    raise exception 'db-assert-feed FAIL — feature_flags fyp_ranking row missing';
  end if;

  -- feed + post read functions (0025)
  if not exists (select 1 from pg_proc where proname = 'feed_friends') then
    raise exception 'db-assert-feed FAIL — feed_friends() missing';
  end if;
  if not exists (select 1 from pg_proc where proname = 'feed_following') then
    raise exception 'db-assert-feed FAIL — feed_following() missing';
  end if;
  if not exists (select 1 from pg_proc where proname = 'feed_fyp') then
    raise exception 'db-assert-feed FAIL — feed_fyp() missing';
  end if;
  if not exists (select 1 from pg_proc where proname = 'post_core') then
    raise exception 'db-assert-feed FAIL — post_core() missing';
  end if;
  if not exists (select 1 from pg_proc where proname = 'post_liked_by') then
    raise exception 'db-assert-feed FAIL — post_liked_by() missing';
  end if;
  if not exists (select 1 from pg_proc where proname = 'post_friend_ratings') then
    raise exception 'db-assert-feed FAIL — post_friend_ratings() missing';
  end if;
  if not exists (select 1 from pg_proc where proname = 'post_comments') then
    raise exception 'db-assert-feed FAIL — post_comments() missing';
  end if;

  raise notice 'db-assert-feed PASS — feed/post functions, interaction RLS, threading+notification triggers, FYP flag all present';
end $$;

\echo 'db-assert-feed OK'
