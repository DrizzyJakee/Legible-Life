-- Phase 10 push claim proofs (ACCEPTANCE P10h, P10i, P10l).
--
-- Runs inside a transaction that is ROLLED BACK. Proves claim_notification_pushes
-- only ever claims comment / friend_request / accolade_earned (never likes or
-- saves), respects the per-category preference, is idempotent via pushed_at,
-- does not stamp when there is no device token, and that device tokens are
-- owner-scoped under RLS.

\set ON_ERROR_STOP on

begin;

insert into auth.users (
  id, instance_id, aud, role, email, encrypted_password,
  email_confirmed_at, created_at, updated_at,
  raw_app_meta_data, raw_user_meta_data, is_super_admin
) values
  ('ff200001-0000-4000-8000-000000000001', '00000000-0000-0000-0000-000000000000',
   'authenticated', 'authenticated', 'push_r@legiblelife.dev', 'x', now(), now(), now(),
   '{}'::jsonb, '{}'::jsonb, false),
  ('ff200001-0000-4000-8000-000000000002', '00000000-0000-0000-0000-000000000000',
   'authenticated', 'authenticated', 'push_s@legiblelife.dev', 'x', now(), now(), now(),
   '{}'::jsonb, '{}'::jsonb, false),
  ('ff200001-0000-4000-8000-000000000003', '00000000-0000-0000-0000-000000000000',
   'authenticated', 'authenticated', 'push_n@legiblelife.dev', 'x', now(), now(), now(),
   '{}'::jsonb, '{}'::jsonb, false);

insert into profiles (id, username, display_name) values
  ('ff200001-0000-4000-8000-000000000001', 'push_r', 'Pria'),
  ('ff200001-0000-4000-8000-000000000002', 'push_s', 'Sten'),
  ('ff200001-0000-4000-8000-000000000003', 'push_n', 'Nora');

do $$
declare
  v_r uuid := 'ff200001-0000-4000-8000-000000000001';  -- has token + prefs
  v_s uuid := 'ff200001-0000-4000-8000-000000000002';  -- actor
  v_n uuid := 'ff200001-0000-4000-8000-000000000003';  -- eligible but NO token
  v_types text[];
  v_count int;
  v_pending int;
begin
  insert into notification_preferences (user_id) values (v_r);  -- all defaults true
  insert into device_push_tokens (user_id, token, platform)
  values (v_r, 'ExponentPushToken[R1]', 'ios');

  -- One of every relevant type for R. Only the 3 eligible should be claimed.
  insert into notifications (recipient_id, actor_id, type, target_type, target_id) values
    (v_r, v_s, 'comment', 'activity_event', gen_random_uuid()),
    (v_r, v_s, 'like', 'activity_event', gen_random_uuid()),
    (v_r, v_s, 'friend_request', 'profile', v_s),
    (v_r, null, 'accolade_earned', 'accolade', gen_random_uuid()),
    (v_r, v_s, 'save', 'activity_event', gen_random_uuid());

  -- (1) claim returns exactly the three eligible types, never like/save -------
  select array_agg(distinct type order by type), count(*)
    into v_types, v_count
    from claim_notification_pushes(v_r);
  if v_types is distinct from array['accolade_earned', 'comment', 'friend_request']::text[] then
    raise exception 'P10h FAIL — claimed types were % (expected the 3 eligible only)', v_types;
  end if;
  if v_count <> 3 then
    raise exception 'P10h FAIL — expected 3 claimed rows (3 eligible x 1 token), got %', v_count;
  end if;

  -- (2) idempotent: a second claim returns nothing (pushed_at stamped) --------
  select count(*) into v_count from claim_notification_pushes(v_r);
  if v_count <> 0 then
    raise exception 'P10h FAIL — second claim must be empty (pushed_at), got %', v_count;
  end if;
  -- the like + save remain unpushed (never eligible).
  select count(*) into v_pending from notifications
   where recipient_id = v_r and type in ('like', 'save') and pushed_at is null;
  if v_pending <> 2 then
    raise exception 'P10h FAIL — like/save must stay unpushed, pending=%', v_pending;
  end if;

  -- (3) preference gate: disable comments, add fresh comment + friend_request -
  update notification_preferences set push_comments = false where user_id = v_r;
  insert into notifications (recipient_id, actor_id, type, target_type, target_id) values
    (v_r, v_s, 'comment', 'activity_event', gen_random_uuid()),
    (v_r, v_s, 'friend_request', 'profile', v_s);
  select array_agg(distinct type order by type) into v_types
    from claim_notification_pushes(v_r);
  if v_types is distinct from array['friend_request']::text[] then
    raise exception 'P10l FAIL — with push_comments off, only friend_request should claim, got %', v_types;
  end if;
  -- the suppressed comment stays unpushed.
  select count(*) into v_pending from notifications
   where recipient_id = v_r and type = 'comment' and pushed_at is null;
  if v_pending <> 1 then
    raise exception 'P10l FAIL — suppressed comment must stay unpushed, pending=%', v_pending;
  end if;

  -- (4) no device token: eligible rows are NOT stamped (deliver after register)
  insert into notifications (recipient_id, actor_id, type, target_type, target_id)
  values (v_n, v_s, 'friend_request', 'profile', v_s);
  select count(*) into v_count from claim_notification_pushes(v_n);
  if v_count <> 0 then
    raise exception 'P10i FAIL — no-token recipient should claim nothing, got %', v_count;
  end if;
  select count(*) into v_pending from notifications
   where recipient_id = v_n and pushed_at is null;
  if v_pending <> 1 then
    raise exception 'P10i FAIL — no-token eligible row must stay unpushed for later delivery';
  end if;

  raise notice 'test-notifications-push: claim eligibility/pref/idempotent/no-token PASS';
end $$;

-- (5) device tokens are owner-scoped under RLS -------------------------------
do $$
declare
  v_seen int;
begin
  perform set_config('role', 'authenticated', true);
  perform set_config('request.jwt.claims',
    '{"sub":"ff200001-0000-4000-8000-000000000002"}', true);  -- actor S
  select count(*) into v_seen from device_push_tokens
   where user_id = 'ff200001-0000-4000-8000-000000000001';     -- R's token
  perform set_config('role', 'postgres', true);
  if v_seen <> 0 then
    raise exception 'P10i FAIL — a non-owner must not read R''s push tokens, saw %', v_seen;
  end if;

  perform set_config('role', 'authenticated', true);
  perform set_config('request.jwt.claims',
    '{"sub":"ff200001-0000-4000-8000-000000000001"}', true);   -- owner R
  select count(*) into v_seen from device_push_tokens;
  perform set_config('role', 'postgres', true);
  if v_seen <> 1 then
    raise exception 'P10i FAIL — owner R must read own token, saw %', v_seen;
  end if;

  raise notice 'test-notifications-push: token owner-scope RLS PASS';
end $$;

rollback;

\echo 'test-notifications-push OK'
