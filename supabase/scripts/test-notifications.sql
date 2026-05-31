-- Phase 10 inbox + producers proofs (ACCEPTANCE P10a, P10b, P10d, P10f).
--
-- Runs inside a transaction that is ROLLED BACK. Graph/notification mutations
-- run as superuser (RLS bypassed) so the 0032 producers fire and we observe
-- them; the recipient-only RLS check switches to `set role authenticated` + a
-- jwt-claim sub to exercise the policy.

\set ON_ERROR_STOP on

begin;

-- Fixtures: R (recipient), X + Y (actors). New ids, no seed collision.
insert into auth.users (
  id, instance_id, aud, role, email, encrypted_password,
  email_confirmed_at, created_at, updated_at,
  raw_app_meta_data, raw_user_meta_data, is_super_admin
) values
  ('ff100001-0000-4000-8000-000000000001', '00000000-0000-0000-0000-000000000000',
   'authenticated', 'authenticated', 'notif_r@legiblelife.dev', 'x', now(), now(), now(),
   '{}'::jsonb, '{}'::jsonb, false),
  ('ff100001-0000-4000-8000-000000000002', '00000000-0000-0000-0000-000000000000',
   'authenticated', 'authenticated', 'notif_x@legiblelife.dev', 'x', now(), now(), now(),
   '{}'::jsonb, '{}'::jsonb, false),
  ('ff100001-0000-4000-8000-000000000003', '00000000-0000-0000-0000-000000000000',
   'authenticated', 'authenticated', 'notif_y@legiblelife.dev', 'x', now(), now(), now(),
   '{}'::jsonb, '{}'::jsonb, false);

insert into profiles (id, username, display_name) values
  ('ff100001-0000-4000-8000-000000000001', 'notif_r', 'Rae'),
  ('ff100001-0000-4000-8000-000000000002', 'notif_x', 'Xan'),
  ('ff100001-0000-4000-8000-000000000003', 'notif_y', 'Yua');

do $$
declare
  v_r uuid := 'ff100001-0000-4000-8000-000000000001';
  v_x uuid := 'ff100001-0000-4000-8000-000000000002';
  v_y uuid := 'ff100001-0000-4000-8000-000000000003';
  v_fid uuid;
  v_ranking uuid;
  v_remix uuid;
  v_n int;
  v_id uuid;
begin
  -- (1) category mapping per (type, target_type) -----------------------------
  if notification_category('comment', 'ranking') <> 'lists' then
    raise exception 'P10d FAIL — list-comment must map to lists';
  end if;
  if notification_category('comment', 'activity_event') <> 'comments' then
    raise exception 'P10d FAIL — rating-comment must map to comments';
  end if;
  if notification_category('like', 'activity_event') <> 'likes'
     or notification_category('follow', 'profile') <> 'follows'
     or notification_category('accolade_earned', 'accolade') <> 'accolades' then
    raise exception 'P10d FAIL — base category mapping wrong';
  end if;

  -- (2) producer: friend_request (X -> R) ------------------------------------
  insert into friendships (requester_id, addressee_id, status)
  values (v_x, v_r, 'pending') returning id into v_fid;
  select count(*) into v_n from notifications
   where recipient_id = v_r and actor_id = v_x and type = 'friend_request';
  if v_n <> 1 then
    raise exception 'P10f FAIL — expected exactly 1 friend_request to R, got %', v_n;
  end if;

  -- (2b) producer: friend_accept (R accepts -> notifies requester X) ----------
  update friendships set status = 'accepted' where id = v_fid;
  select count(*) into v_n from notifications
   where recipient_id = v_x and actor_id = v_r and type = 'friend_accept';
  if v_n <> 1 then
    raise exception 'P10f FAIL — expected exactly 1 friend_accept to X, got %', v_n;
  end if;

  -- (2c) producer: follow (X -> R) -------------------------------------------
  insert into follows (follower_id, following_id) values (v_x, v_r);
  select count(*) into v_n from notifications
   where recipient_id = v_r and actor_id = v_x and type = 'follow';
  if v_n <> 1 then
    raise exception 'P10f FAIL — expected exactly 1 follow to R, got %', v_n;
  end if;

  -- (2d) self-follow does NOT notify -----------------------------------------
  insert into follows (follower_id, following_id) values (v_y, v_y);
  select count(*) into v_n from notifications
   where recipient_id = v_y and type = 'follow';
  if v_n <> 0 then
    raise exception 'P10f FAIL — self-follow must not notify, got %', v_n;
  end if;

  -- (2e) producer: list_remix (X remixes R's public list -> notifies R) ------
  insert into rankings (user_id, title, description, category, visibility)
  values (v_r, 'R Top Movies', null, 'movies', 'public') returning id into v_ranking;
  insert into ranking_items (ranking_id, item_id, position, note)
  values (v_ranking, 'b001b001-0001-4001-8001-000000000001', 1, null);
  v_remix := make_my_version(v_x, v_ranking);
  select count(*) into v_n from notifications
   where recipient_id = v_r and actor_id = v_x and type = 'list_remix';
  if v_n <> 1 then
    raise exception 'P10f FAIL — expected exactly 1 list_remix to R, got %', v_n;
  end if;
  -- self-remix does not notify.
  perform make_my_version(v_r, v_ranking);
  select count(*) into v_n from notifications
   where recipient_id = v_r and type = 'list_remix';
  if v_n <> 1 then
    raise exception 'P10f FAIL — self-remix must not add a list_remix, got %', v_n;
  end if;

  -- (3) unread count ---------------------------------------------------------
  -- R now has: friend_request (unread), follow (unread), list_remix (unread).
  -- friend_accept went to X, not R. Add a read row + recount.
  insert into notifications (recipient_id, actor_id, type, target_type, target_id, read_at)
  values (v_r, v_y, 'like', 'activity_event', gen_random_uuid(), now());
  select notifications_unread_count(v_r) into v_n;
  if v_n <> 3 then
    raise exception 'P10b FAIL — expected unread_count 3 for R, got %', v_n;
  end if;

  -- (4) mark one read, then re-mark is a no-op -------------------------------
  select id into v_id from notifications
   where recipient_id = v_r and type = 'follow' limit 1;
  if mark_notifications_read(v_r, array[v_id]) <> 1 then
    raise exception 'P10b FAIL — mark_notifications_read should affect 1 row';
  end if;
  if mark_notifications_read(v_r, array[v_id]) <> 0 then
    raise exception 'P10b FAIL — re-marking an already-read row must be a no-op';
  end if;
  select notifications_unread_count(v_r) into v_n;
  if v_n <> 2 then
    raise exception 'P10b FAIL — unread_count should be 2 after one mark, got %', v_n;
  end if;

  -- (4b) mark all read -> zero unread ----------------------------------------
  perform mark_all_notifications_read(v_r);
  select notifications_unread_count(v_r) into v_n;
  if v_n <> 0 then
    raise exception 'P10b FAIL — mark_all should zero the unread count, got %', v_n;
  end if;

  -- (5) notifications_list tab filter ----------------------------------------
  -- 'follows' tab returns only friend_request + follow for R (2 rows).
  select count(*) into v_n
    from notifications_list(v_r, 'follows', null, null, 50);
  if v_n <> 2 then
    raise exception 'P10a FAIL — follows tab should list 2 rows for R, got %', v_n;
  end if;
  -- 'lists' tab returns the list_remix (1 row).
  select count(*) into v_n
    from notifications_list(v_r, 'lists', null, null, 50);
  if v_n <> 1 then
    raise exception 'P10a FAIL — lists tab should list 1 row for R, got %', v_n;
  end if;
  -- 'all' tab returns every row for R (friend_request, follow, list_remix, like) = 4.
  select count(*) into v_n
    from notifications_list(v_r, 'all', null, null, 50);
  if v_n <> 4 then
    raise exception 'P10a FAIL — all tab should list 4 rows for R, got %', v_n;
  end if;

  raise notice 'test-notifications: producers + inbox PASS';
end $$;

-- (6) recipient-only RLS: actor X cannot read R's notifications --------------
do $$
declare
  v_seen int;
begin
  perform set_config('role', 'authenticated', true);
  perform set_config('request.jwt.claims',
    '{"sub":"ff100001-0000-4000-8000-000000000002"}', true);
  select count(*) into v_seen from notifications
   where recipient_id = 'ff100001-0000-4000-8000-000000000001';
  perform set_config('role', 'postgres', true);
  if v_seen <> 0 then
    raise exception 'P10a FAIL — actor X must not read R''s notifications via RLS, saw %', v_seen;
  end if;

  -- And R sees their own rows.
  perform set_config('role', 'authenticated', true);
  perform set_config('request.jwt.claims',
    '{"sub":"ff100001-0000-4000-8000-000000000001"}', true);
  select count(*) into v_seen from notifications;
  perform set_config('role', 'postgres', true);
  if v_seen < 1 then
    raise exception 'P10a FAIL — recipient R must read own notifications, saw %', v_seen;
  end if;

  raise notice 'test-notifications: recipient-only RLS PASS';
end $$;

rollback;

\echo 'test-notifications OK'
