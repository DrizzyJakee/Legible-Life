-- Phase 10 schema/shape assertions (ACCEPTANCE P10a / P10f / P10i / P10l).
-- Asserts migration 0032: recipient-only RLS on notifications, the pushed_at
-- marker, the inbox read fns, the friendship/follow producers + make_my_version
-- v2, and the push prefs/tokens tables + the claim fn. Read-only.

\set ON_ERROR_STOP on

do $$
begin
  -- RLS enabled on notifications + recipient-only policies.
  if not (select relrowsecurity from pg_class where relname = 'notifications') then
    raise exception 'P10a FAIL — RLS not enabled on notifications';
  end if;
  if not exists (
    select 1 from pg_policies
    where tablename = 'notifications' and policyname = 'notifications_select_own'
  ) then
    raise exception 'P10a FAIL — notifications_select_own policy missing';
  end if;
  if not exists (
    select 1 from pg_policies
    where tablename = 'notifications' and policyname = 'notifications_update_own'
  ) then
    raise exception 'P10a FAIL — notifications_update_own policy missing';
  end if;

  -- pushed_at marker.
  if not exists (
    select 1 from information_schema.columns
    where table_name = 'notifications' and column_name = 'pushed_at'
  ) then
    raise exception 'P10h FAIL — notifications.pushed_at column missing';
  end if;

  -- Read model functions.
  if to_regprocedure('notification_category(text,text)') is null then
    raise exception 'P10d FAIL — notification_category(text,text) missing';
  end if;
  if to_regprocedure(
       'notifications_list(uuid,text,timestamp with time zone,uuid,integer)'
     ) is null then
    raise exception 'P10a FAIL — notifications_list(...) missing';
  end if;
  if to_regprocedure('notifications_unread_count(uuid)') is null then
    raise exception 'P10a FAIL — notifications_unread_count(uuid) missing';
  end if;
  if to_regprocedure('mark_notifications_read(uuid,uuid[])') is null then
    raise exception 'P10b FAIL — mark_notifications_read(uuid,uuid[]) missing';
  end if;
  if to_regprocedure('mark_all_notifications_read(uuid)') is null then
    raise exception 'P10b FAIL — mark_all_notifications_read(uuid) missing';
  end if;
  if to_regprocedure('claim_notification_pushes(uuid)') is null then
    raise exception 'P10h FAIL — claim_notification_pushes(uuid) missing';
  end if;

  -- Producers: triggers + make_my_version v2 still present.
  if not exists (select 1 from pg_trigger where tgname = 'friendships_notify') then
    raise exception 'P10f FAIL — friendships_notify trigger missing';
  end if;
  if not exists (select 1 from pg_trigger where tgname = 'follows_notify') then
    raise exception 'P10f FAIL — follows_notify trigger missing';
  end if;
  if to_regprocedure('make_my_version(uuid,uuid)') is null then
    raise exception 'P10f FAIL — make_my_version(uuid,uuid) missing';
  end if;

  -- Push prefs + tokens tables with owner RLS.
  if to_regclass('public.notification_preferences') is null then
    raise exception 'P10l FAIL — notification_preferences table missing';
  end if;
  if not (select relrowsecurity from pg_class where relname = 'notification_preferences') then
    raise exception 'P10l FAIL — RLS not enabled on notification_preferences';
  end if;
  if to_regclass('public.device_push_tokens') is null then
    raise exception 'P10i FAIL — device_push_tokens table missing';
  end if;
  if not (select relrowsecurity from pg_class where relname = 'device_push_tokens') then
    raise exception 'P10i FAIL — RLS not enabled on device_push_tokens';
  end if;

  -- The category mapper routes the locked tabs correctly.
  if notification_category('like', 'activity_event') <> 'likes'
     or notification_category('comment', 'activity_event') <> 'comments'
     or notification_category('comment', 'ranking') <> 'lists'
     or notification_category('like', 'ranking') <> 'lists'
     or notification_category('follow', 'profile') <> 'follows'
     or notification_category('friend_request', 'profile') <> 'follows'
     or notification_category('friend_accept', 'profile') <> 'follows'
     or notification_category('list_remix', 'ranking') <> 'lists'
     or notification_category('accolade_earned', 'accolade') <> 'accolades' then
    raise exception 'P10d FAIL — notification_category mapping is wrong';
  end if;

  raise notice 'db-assert-notifications: ALL PASS';
end $$;
