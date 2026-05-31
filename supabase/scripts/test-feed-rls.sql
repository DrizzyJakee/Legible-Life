-- Phase 5 feed + interaction proofs. Backs ACCEPTANCE P5b, P5c, P5f, P5g, P5i,
-- P5j, P5k, P5l, P5m. Runs inside a transaction that is ROLLED BACK.
--
-- Graph + content built as superuser (RLS bypassed) so the 0019 rating
-- write-path trigger creates the activity_events and the 0024 notification +
-- depth triggers fire and can be observed. The comment-visibility check (P5j)
-- switches to `set role authenticated` + a jwt-claim sub to exercise the 0023
-- comments_select_visible RLS policy. The feed_*/post_* functions are
-- SECURITY DEFINER and take the viewer as a parameter, so they are called
-- directly with the viewer id.
--
-- Fixtures: A(1) B(2) C(3) D(4) K(6). A<->B friends; A follows K; C blocks A.
-- Ratings (→ activity_events via 0019): B/I1 friends-review, B/I2 public,
-- B/I3 private, D/I2 public, K/I1 public, K/I2 friends, C/I1 public.

begin;

insert into auth.users (
  id, instance_id, aud, role, email, encrypted_password,
  email_confirmed_at, created_at, updated_at,
  raw_app_meta_data, raw_user_meta_data, is_super_admin
) values
  ('ffff0001-0000-4000-8000-000000000001', '00000000-0000-0000-0000-000000000000',
   'authenticated', 'authenticated', 'feed_a@legiblelife.dev', 'x', now(), now(), now(),
   '{}'::jsonb, '{}'::jsonb, false),
  ('ffff0001-0000-4000-8000-000000000002', '00000000-0000-0000-0000-000000000000',
   'authenticated', 'authenticated', 'feed_b@legiblelife.dev', 'x', now(), now(), now(),
   '{}'::jsonb, '{}'::jsonb, false),
  ('ffff0001-0000-4000-8000-000000000003', '00000000-0000-0000-0000-000000000000',
   'authenticated', 'authenticated', 'feed_c@legiblelife.dev', 'x', now(), now(), now(),
   '{}'::jsonb, '{}'::jsonb, false),
  ('ffff0001-0000-4000-8000-000000000004', '00000000-0000-0000-0000-000000000000',
   'authenticated', 'authenticated', 'feed_d@legiblelife.dev', 'x', now(), now(), now(),
   '{}'::jsonb, '{}'::jsonb, false),
  ('ffff0001-0000-4000-8000-000000000006', '00000000-0000-0000-0000-000000000000',
   'authenticated', 'authenticated', 'feed_k@legiblelife.dev', 'x', now(), now(), now(),
   '{}'::jsonb, '{}'::jsonb, false);

insert into profiles (id, username, display_name) values
  ('ffff0001-0000-4000-8000-000000000001', 'feed_a', 'Ann'),
  ('ffff0001-0000-4000-8000-000000000002', 'feed_b', 'Bob'),
  ('ffff0001-0000-4000-8000-000000000003', 'feed_c', 'Cara'),
  ('ffff0001-0000-4000-8000-000000000004', 'feed_d', 'Dan'),
  ('ffff0001-0000-4000-8000-000000000006', 'feed_k', 'Kit');

insert into items (id, category, title, subtitle, source) values
  ('ffff0002-0000-4000-8000-00000000000a', 'movie', 'Feed Movie One', 'X', 'user_created'),
  ('ffff0002-0000-4000-8000-00000000000b', 'movie', 'Feed Movie Two', 'Y', 'user_created'),
  ('ffff0002-0000-4000-8000-00000000000c', 'book', 'Feed Book Three', 'Z', 'user_created');

-- graph
insert into friendships (requester_id, addressee_id, status)
values ('ffff0001-0000-4000-8000-000000000001', 'ffff0001-0000-4000-8000-000000000002', 'accepted');
insert into follows (follower_id, following_id)
values ('ffff0001-0000-4000-8000-000000000001', 'ffff0001-0000-4000-8000-000000000006'); -- A -> K
insert into blocks (blocker_id, blocked_id)
values ('ffff0001-0000-4000-8000-000000000003', 'ffff0001-0000-4000-8000-000000000001'); -- C blocks A

-- ratings (the 0019 trigger creates one activity_event per rating)
insert into ratings (id, user_id, item_id, rating_value, review_text, visibility) values
  ('ffff0003-0000-4000-8000-000000000301', 'ffff0001-0000-4000-8000-000000000002',
   'ffff0002-0000-4000-8000-00000000000a', 4.5, 'Loved it', 'friends'),     -- B/I1 friends (reviewed)
  ('ffff0003-0000-4000-8000-000000000302', 'ffff0001-0000-4000-8000-000000000002',
   'ffff0002-0000-4000-8000-00000000000b', 4.0, null, 'public'),            -- B/I2 public
  ('ffff0003-0000-4000-8000-000000000303', 'ffff0001-0000-4000-8000-000000000002',
   'ffff0002-0000-4000-8000-00000000000c', 2.0, null, 'private'),           -- B/I3 private
  ('ffff0003-0000-4000-8000-000000000304', 'ffff0001-0000-4000-8000-000000000004',
   'ffff0002-0000-4000-8000-00000000000b', 3.0, null, 'public'),            -- D/I2 public
  ('ffff0003-0000-4000-8000-000000000305', 'ffff0001-0000-4000-8000-000000000006',
   'ffff0002-0000-4000-8000-00000000000a', 5.0, null, 'public'),            -- K/I1 public
  ('ffff0003-0000-4000-8000-000000000306', 'ffff0001-0000-4000-8000-000000000006',
   'ffff0002-0000-4000-8000-00000000000b', 3.5, null, 'friends'),           -- K/I2 friends
  ('ffff0003-0000-4000-8000-000000000307', 'ffff0001-0000-4000-8000-000000000003',
   'ffff0002-0000-4000-8000-00000000000a', 4.0, null, 'public');            -- C/I1 public

-- Give the activity_events deterministic, distinct created_at so keyset
-- pagination (P5g) is observable. B/I1(friends)=t1 (older), B/I2(public)=t2.
update activity_events set created_at = timestamptz '2026-05-20 10:00:00+00'
  where target_type = 'rating' and target_id = 'ffff0003-0000-4000-8000-000000000301';
update activity_events set created_at = timestamptz '2026-05-21 10:00:00+00'
  where target_type = 'rating' and target_id = 'ffff0003-0000-4000-8000-000000000302';

-- ---------------------------------------------------------------------------
-- P5b — Friends feed: A sees B's friends + public posts, not B's private,
-- not the non-friend D's posts.
-- ---------------------------------------------------------------------------
do $$
declare
  ev_b_fr uuid; ev_b_pub uuid; ev_b_priv uuid; ev_d_pub uuid;
  has_fr int; has_pub int; has_priv int; has_d int;
begin
  select id into ev_b_fr from activity_events where target_type='rating' and target_id='ffff0003-0000-4000-8000-000000000301';
  select id into ev_b_pub from activity_events where target_type='rating' and target_id='ffff0003-0000-4000-8000-000000000302';
  select id into ev_b_priv from activity_events where target_type='rating' and target_id='ffff0003-0000-4000-8000-000000000303';
  select id into ev_d_pub from activity_events where target_type='rating' and target_id='ffff0003-0000-4000-8000-000000000304';

  select count(*) into has_fr from feed_friends('ffff0001-0000-4000-8000-000000000001', 30, null, null) where id = ev_b_fr;
  select count(*) into has_pub from feed_friends('ffff0001-0000-4000-8000-000000000001', 30, null, null) where id = ev_b_pub;
  select count(*) into has_priv from feed_friends('ffff0001-0000-4000-8000-000000000001', 30, null, null) where id = ev_b_priv;
  select count(*) into has_d from feed_friends('ffff0001-0000-4000-8000-000000000001', 30, null, null) where id = ev_d_pub;

  if has_fr <> 1 then raise exception 'P5b FAIL — friend B''s friends-rating not in A''s Friends feed'; end if;
  if has_pub <> 1 then raise exception 'P5b FAIL — friend B''s public rating not in A''s Friends feed'; end if;
  if has_priv <> 0 then raise exception 'P5b FAIL — B''s PRIVATE rating leaked into A''s Friends feed'; end if;
  if has_d <> 0 then raise exception 'P5b FAIL — non-friend D''s post appeared in A''s Friends feed'; end if;
  raise notice 'P5b PASS — Friends feed = accepted-friend friends/public posts, no private, no non-friends';
end $$;

-- ---------------------------------------------------------------------------
-- P5c — Following feed: A sees followed K's PUBLIC posts only.
-- ---------------------------------------------------------------------------
do $$
declare
  ev_k_pub uuid; ev_k_fr uuid; ev_d_pub uuid; ev_b_pub uuid;
  has_kpub int; has_kfr int; has_d int; has_b int;
begin
  select id into ev_k_pub from activity_events where target_type='rating' and target_id='ffff0003-0000-4000-8000-000000000305';
  select id into ev_k_fr from activity_events where target_type='rating' and target_id='ffff0003-0000-4000-8000-000000000306';
  select id into ev_d_pub from activity_events where target_type='rating' and target_id='ffff0003-0000-4000-8000-000000000304';
  select id into ev_b_pub from activity_events where target_type='rating' and target_id='ffff0003-0000-4000-8000-000000000302';

  select count(*) into has_kpub from feed_following('ffff0001-0000-4000-8000-000000000001', 30, null, null) where id = ev_k_pub;
  select count(*) into has_kfr from feed_following('ffff0001-0000-4000-8000-000000000001', 30, null, null) where id = ev_k_fr;
  select count(*) into has_d from feed_following('ffff0001-0000-4000-8000-000000000001', 30, null, null) where id = ev_d_pub;
  select count(*) into has_b from feed_following('ffff0001-0000-4000-8000-000000000001', 30, null, null) where id = ev_b_pub;

  if has_kpub <> 1 then raise exception 'P5c FAIL — followed K''s public post not in A''s Following feed'; end if;
  if has_kfr <> 0 then raise exception 'P5c FAIL — K''s friends post leaked into A''s Following feed (should be public-only)'; end if;
  if has_d <> 0 then raise exception 'P5c FAIL — non-followed D appeared in A''s Following feed'; end if;
  if has_b <> 0 then raise exception 'P5c FAIL — friend-but-not-followed B appeared in A''s Following feed'; end if;
  raise notice 'P5c PASS — Following feed = public posts from followed accounts only';
end $$;

-- ---------------------------------------------------------------------------
-- P5f — privacy: can_view ties + blocked-author exclusion from FYP.
-- ---------------------------------------------------------------------------
do $$
declare
  ev_c_pub uuid; ev_b_priv uuid; has_c int; has_priv int;
  cv_friend boolean; cv_stranger boolean; cv_blocked boolean;
begin
  select id into ev_c_pub from activity_events where target_type='rating' and target_id='ffff0003-0000-4000-8000-000000000307';
  select id into ev_b_priv from activity_events where target_type='rating' and target_id='ffff0003-0000-4000-8000-000000000303';

  -- blocked author C's PUBLIC post is excluded from A's FYP (C blocked A).
  select count(*) into has_c from feed_fyp('ffff0001-0000-4000-8000-000000000001', 50, null, null) where id = ev_c_pub;
  if has_c <> 0 then raise exception 'P5f FAIL — blocked author C''s public post appeared in A''s FYP'; end if;

  -- a private post never appears in FYP.
  select count(*) into has_priv from feed_fyp('ffff0001-0000-4000-8000-000000000001', 50, null, null) where id = ev_b_priv;
  if has_priv <> 0 then raise exception 'P5f FAIL — a private post appeared in FYP'; end if;

  -- can_view ties: friend sees friends; stranger does not; blocked sees nothing.
  select can_view('ffff0001-0000-4000-8000-000000000001','ffff0001-0000-4000-8000-000000000002','friends') into cv_friend;
  select can_view('ffff0001-0000-4000-8000-000000000004','ffff0001-0000-4000-8000-000000000002','friends') into cv_stranger;
  select can_view('ffff0001-0000-4000-8000-000000000001','ffff0001-0000-4000-8000-000000000003','public') into cv_blocked;
  if not cv_friend then raise exception 'P5f FAIL — accepted friend A cannot see B friends content'; end if;
  if cv_stranger then raise exception 'P5f FAIL — stranger D can see B friends content'; end if;
  if cv_blocked then raise exception 'P5f FAIL — blocked viewer A can see blocker C public content'; end if;
  raise notice 'P5f PASS — feed privacy via can_view; blocked author excluded; private never public';
end $$;

-- ---------------------------------------------------------------------------
-- P5g — opaque-cursor pagination over A's Friends feed: page2 excludes page1's
-- item, and a newer insert between pages does not shift / duplicate page2.
-- ---------------------------------------------------------------------------
do $$
declare
  p1_id uuid; p1_ts timestamptz; p2_id uuid; p2_id_after uuid; ev_b_pub uuid;
begin
  select id into ev_b_pub from activity_events where target_type='rating' and target_id='ffff0003-0000-4000-8000-000000000302';

  select id, created_at into p1_id, p1_ts
    from feed_friends('ffff0001-0000-4000-8000-000000000001', 1, null, null);
  if p1_id <> ev_b_pub then raise exception 'P5g FAIL — page1 should be the newest item (B public @ t2)'; end if;

  select id into p2_id from feed_friends('ffff0001-0000-4000-8000-000000000001', 1, p1_ts, p1_id);
  if p2_id is null then raise exception 'P5g FAIL — page2 returned no row'; end if;
  if p2_id = p1_id then raise exception 'P5g FAIL — page2 duplicated page1''s item'; end if;

  -- insert a NEWER B public-ish post (use I3 re-rated? B already rated I3 private;
  -- instead insert via a fresh item to avoid the unique(user,item)). Use K? No —
  -- must be in A's friends feed, so author = B. Add a new item + B rating.
  insert into items (id, category, title, source)
    values ('ffff0002-0000-4000-8000-00000000000d', 'movie', 'Feed Movie Four', 'user_created');
  insert into ratings (id, user_id, item_id, rating_value, visibility)
    values ('ffff0003-0000-4000-8000-000000000308', 'ffff0001-0000-4000-8000-000000000002',
            'ffff0002-0000-4000-8000-00000000000d', 4.0, 'public');
  update activity_events set created_at = timestamptz '2026-05-22 10:00:00+00'
    where target_type='rating' and target_id='ffff0003-0000-4000-8000-000000000308';

  -- page2 with the ORIGINAL page1 cursor must be unchanged (newer item excluded
  -- by the keyset (created_at,id) < cursor).
  select id into p2_id_after from feed_friends('ffff0001-0000-4000-8000-000000000001', 1, p1_ts, p1_id);
  if p2_id_after <> p2_id then raise exception 'P5g FAIL — a newer insert shifted page2 (cursor not stable)'; end if;
  raise notice 'P5g PASS — keyset pagination: page2 excludes page1, stable under a newer insert';
end $$;

-- ---------------------------------------------------------------------------
-- P5k + P5i — exactly one notification per like/comment on someone else's post,
-- none for self; duplicate like/comment (idempotent) create no extra rows and
-- no extra notification.
-- ---------------------------------------------------------------------------
do $$
declare
  ev_b_pub uuid; like_dup_ok boolean := false; comment_dup_ok boolean := false;
  n_like int; n_comment int; n_self int; r_count int; c_count int;
begin
  select id into ev_b_pub from activity_events where target_type='rating' and target_id='ffff0003-0000-4000-8000-000000000302';

  -- A likes B's public post -> 1 reaction + 1 'like' notification to B.
  insert into reactions (user_id, target_type, target_id, reaction_type)
    values ('ffff0001-0000-4000-8000-000000000001', 'activity_event', ev_b_pub, 'like');
  -- duplicate like -> unique violation (idempotent).
  begin
    insert into reactions (user_id, target_type, target_id, reaction_type)
      values ('ffff0001-0000-4000-8000-000000000001', 'activity_event', ev_b_pub, 'like');
    like_dup_ok := true;
  exception when unique_violation then like_dup_ok := false;
  end;
  if like_dup_ok then raise exception 'P5i FAIL — duplicate like created a second reactions row'; end if;
  select count(*) into r_count from reactions
    where user_id='ffff0001-0000-4000-8000-000000000001' and target_type='activity_event' and target_id=ev_b_pub and reaction_type='like';
  if r_count <> 1 then raise exception 'P5i FAIL — expected exactly one like row, got %', r_count; end if;

  -- A comments on B's public post (client_token T) -> 1 comment + 1 'comment' notification.
  insert into comments (user_id, target_type, target_id, body, client_token)
    values ('ffff0001-0000-4000-8000-000000000001', 'activity_event', ev_b_pub, 'nice', 'ffff0004-0000-4000-8000-0000000000c1');
  -- duplicate comment with the same client_token -> unique violation (idempotent).
  begin
    insert into comments (user_id, target_type, target_id, body, client_token)
      values ('ffff0001-0000-4000-8000-000000000001', 'activity_event', ev_b_pub, 'nice', 'ffff0004-0000-4000-8000-0000000000c1');
    comment_dup_ok := true;
  exception when unique_violation then comment_dup_ok := false;
  end;
  if comment_dup_ok then raise exception 'P5i FAIL — duplicate client_token created a second comment'; end if;
  select count(*) into c_count from comments
    where user_id='ffff0001-0000-4000-8000-000000000001' and target_type='activity_event' and target_id=ev_b_pub and deleted_at is null;
  if c_count <> 1 then raise exception 'P5i FAIL — expected exactly one comment row, got %', c_count; end if;

  -- B likes own post (self) -> NO notification.
  insert into reactions (user_id, target_type, target_id, reaction_type)
    values ('ffff0001-0000-4000-8000-000000000002', 'activity_event', ev_b_pub, 'like');

  -- exactly one 'like' + one 'comment' notification to B from actor A.
  select count(*) into n_like from notifications
    where recipient_id='ffff0001-0000-4000-8000-000000000002' and actor_id='ffff0001-0000-4000-8000-000000000001'
      and type='like' and target_id=ev_b_pub;
  select count(*) into n_comment from notifications
    where recipient_id='ffff0001-0000-4000-8000-000000000002' and actor_id='ffff0001-0000-4000-8000-000000000001'
      and type='comment' and target_id=ev_b_pub;
  select count(*) into n_self from notifications
    where recipient_id='ffff0001-0000-4000-8000-000000000002' and actor_id='ffff0001-0000-4000-8000-000000000002';

  if n_like <> 1 then raise exception 'P5k FAIL — expected 1 like notification to B, got %', n_like; end if;
  if n_comment <> 1 then raise exception 'P5k FAIL — expected 1 comment notification to B, got %', n_comment; end if;
  if n_self <> 0 then raise exception 'P5k FAIL — a self-action created a notification (got %)', n_self; end if;
  raise notice 'P5i+P5k PASS — like/comment idempotent (one row each); exactly one notification per others'' action; none for self';
end $$;

-- ---------------------------------------------------------------------------
-- P5l — saving the item from a friend's post records the discovery-loop source.
-- ---------------------------------------------------------------------------
do $$
declare ev_b_pub uuid; src_user uuid; src_act uuid;
begin
  select id into ev_b_pub from activity_events where target_type='rating' and target_id='ffff0003-0000-4000-8000-000000000302';
  insert into saves (user_id, target_type, target_id, source_user_id, source_activity_id)
    values ('ffff0001-0000-4000-8000-000000000001', 'item', 'ffff0002-0000-4000-8000-00000000000b',
            'ffff0001-0000-4000-8000-000000000002', ev_b_pub);
  select source_user_id, source_activity_id into src_user, src_act from saves
    where user_id='ffff0001-0000-4000-8000-000000000001' and target_type='item' and target_id='ffff0002-0000-4000-8000-00000000000b';
  if src_user <> 'ffff0001-0000-4000-8000-000000000002' then raise exception 'P5l FAIL — source_user_id not recorded'; end if;
  if src_act <> ev_b_pub then raise exception 'P5l FAIL — source_activity_id not recorded'; end if;
  raise notice 'P5l PASS — save records source_user_id + source_activity_id (discovery loop)';
end $$;

-- ---------------------------------------------------------------------------
-- P5j — comments one level deep + comment visibility scoped to the post.
-- ---------------------------------------------------------------------------
do $$
declare
  ev_b_pub uuid; ev_b_fr uuid; c_top uuid; c_reply uuid; reply2_ok boolean := false;
  vis_friend int; vis_stranger int;
begin
  select id into ev_b_pub from activity_events where target_type='rating' and target_id='ffff0003-0000-4000-8000-000000000302';
  select id into ev_b_fr from activity_events where target_type='rating' and target_id='ffff0003-0000-4000-8000-000000000301';

  -- top-level comment by A on B's public post.
  insert into comments (id, user_id, target_type, target_id, body)
    values ('ffff0005-0000-4000-8000-000000000001', 'ffff0001-0000-4000-8000-000000000001', 'activity_event', ev_b_pub, 'top')
    returning id into c_top;
  -- a one-level reply is allowed.
  insert into comments (id, user_id, target_type, target_id, body, parent_comment_id)
    values ('ffff0005-0000-4000-8000-000000000002', 'ffff0001-0000-4000-8000-000000000001', 'comment', c_top, 'reply', c_top)
    returning id into c_reply;
  -- a reply-to-a-reply is rejected by the depth guard.
  begin
    insert into comments (user_id, target_type, target_id, body, parent_comment_id)
      values ('ffff0001-0000-4000-8000-000000000001', 'comment', c_reply, 'reply2', c_reply);
    reply2_ok := true;
  exception when others then reply2_ok := false;
  end;
  if reply2_ok then raise exception 'P5j FAIL — a reply-to-a-reply was allowed (depth > 1)'; end if;

  -- comment visibility: B comments on its own FRIENDS post; A (friend) can read
  -- it through RLS, D (stranger) cannot.
  insert into comments (id, user_id, target_type, target_id, body)
    values ('ffff0005-0000-4000-8000-000000000003', 'ffff0001-0000-4000-8000-000000000002', 'activity_event', ev_b_fr, 'fr-comment');

  perform set_config('role', 'authenticated', true);
  perform set_config('request.jwt.claims', '{"sub":"ffff0001-0000-4000-8000-000000000001"}', true);
  select count(*) into vis_friend from comments where id = 'ffff0005-0000-4000-8000-000000000003';
  perform set_config('request.jwt.claims', '{"sub":"ffff0001-0000-4000-8000-000000000004"}', true);
  select count(*) into vis_stranger from comments where id = 'ffff0005-0000-4000-8000-000000000003';
  perform set_config('role', 'postgres', true);

  if vis_friend <> 1 then raise exception 'P5j FAIL — friend A cannot read a comment on B''s friends post'; end if;
  if vis_stranger <> 0 then raise exception 'P5j FAIL — stranger D can read a comment on B''s friends post'; end if;
  raise notice 'P5j PASS — replies one level deep; comment reads scoped to post visibility';
end $$;

-- ---------------------------------------------------------------------------
-- P5m — per-comment heart toggle: a reaction on a comment is created/removed and
-- post_comments reflects the count + the viewer's reacted state.
-- ---------------------------------------------------------------------------
do $$
declare rc_on int; vr_on boolean; rc_off int;
begin
  -- A hearts the top-level comment (c_top from P5j).
  insert into reactions (user_id, target_type, target_id, reaction_type)
    values ('ffff0001-0000-4000-8000-000000000001', 'comment', 'ffff0005-0000-4000-8000-000000000001', 'like');
  select reaction_count, viewer_reacted into rc_on, vr_on
    from post_comments('ffff0001-0000-4000-8000-000000000001',
      (select id from activity_events where target_type='rating' and target_id='ffff0003-0000-4000-8000-000000000302'))
    where id = 'ffff0005-0000-4000-8000-000000000001';
  if rc_on <> 1 or not vr_on then raise exception 'P5m FAIL — comment heart not reflected (count=%, reacted=%)', rc_on, vr_on; end if;

  -- toggle off.
  delete from reactions where user_id='ffff0001-0000-4000-8000-000000000001'
    and target_type='comment' and target_id='ffff0005-0000-4000-8000-000000000001' and reaction_type='like';
  select reaction_count into rc_off
    from post_comments('ffff0001-0000-4000-8000-000000000001',
      (select id from activity_events where target_type='rating' and target_id='ffff0003-0000-4000-8000-000000000302'))
    where id = 'ffff0005-0000-4000-8000-000000000001';
  if rc_off <> 0 then raise exception 'P5m FAIL — comment heart not removed on toggle-off (count=%)', rc_off; end if;
  raise notice 'P5m PASS — per-comment heart toggles a reactions row; post_comments reflects the count';
end $$;

rollback;

\echo 'test-feed-rls OK'
