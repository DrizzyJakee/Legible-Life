-- Phase 6 search visibility proofs. Backs ACCEPTANCE P6m (lists visibility),
-- P6n (blocked both directions), P6o (muted still findable + items/people public
-- catalog). Self-contained BEGIN…ROLLBACK fixtures (the test-feed-rls pattern).
--
-- The search_* functions are SECURITY DEFINER and take the viewer as a parameter,
-- so they are called directly with the viewer id. Visibility lives inside them
-- (search_lists via can_view; search_people via the blocks table); items/people
-- are a public catalog.
--
-- Fixtures: A(1) B(2) C(3) D(4) E(5). A<->B accepted friends; C blocks A;
-- A mutes E. Rankings on 'pizza': B public / B friends / B private / C public.

begin;

insert into auth.users (
  id, instance_id, aud, role, email, encrypted_password,
  email_confirmed_at, created_at, updated_at,
  raw_app_meta_data, raw_user_meta_data, is_super_admin
) values
  ('eeee0001-0000-4000-8000-000000000001', '00000000-0000-0000-0000-000000000000',
   'authenticated', 'authenticated', 'srch_a@legiblelife.dev', 'x', now(), now(), now(),
   '{}'::jsonb, '{}'::jsonb, false),
  ('eeee0001-0000-4000-8000-000000000002', '00000000-0000-0000-0000-000000000000',
   'authenticated', 'authenticated', 'srch_b@legiblelife.dev', 'x', now(), now(), now(),
   '{}'::jsonb, '{}'::jsonb, false),
  ('eeee0001-0000-4000-8000-000000000003', '00000000-0000-0000-0000-000000000000',
   'authenticated', 'authenticated', 'srch_c@legiblelife.dev', 'x', now(), now(), now(),
   '{}'::jsonb, '{}'::jsonb, false),
  ('eeee0001-0000-4000-8000-000000000004', '00000000-0000-0000-0000-000000000000',
   'authenticated', 'authenticated', 'srch_d@legiblelife.dev', 'x', now(), now(), now(),
   '{}'::jsonb, '{}'::jsonb, false),
  ('eeee0001-0000-4000-8000-000000000005', '00000000-0000-0000-0000-000000000000',
   'authenticated', 'authenticated', 'srch_e@legiblelife.dev', 'x', now(), now(), now(),
   '{}'::jsonb, '{}'::jsonb, false);

insert into profiles (id, username, display_name) values
  ('eeee0001-0000-4000-8000-000000000001', 'srch_alice', 'Alice Anderson'),
  ('eeee0001-0000-4000-8000-000000000002', 'srch_bob', 'Bob Brown'),
  ('eeee0001-0000-4000-8000-000000000003', 'srch_carol', 'Carol Carter'),
  ('eeee0001-0000-4000-8000-000000000004', 'srch_dan', 'Dan Davis'),
  ('eeee0001-0000-4000-8000-000000000005', 'srch_emily', 'Emily Evans');

-- graph
insert into friendships (requester_id, addressee_id, status)
values ('eeee0001-0000-4000-8000-000000000001', 'eeee0001-0000-4000-8000-000000000002', 'accepted');
insert into blocks (blocker_id, blocked_id)
values ('eeee0001-0000-4000-8000-000000000003', 'eeee0001-0000-4000-8000-000000000001'); -- C blocks A
insert into mutes (muter_id, muted_id)
values ('eeee0001-0000-4000-8000-000000000001', 'eeee0001-0000-4000-8000-000000000005'); -- A mutes E

-- rankings on the shared term 'pizza'
insert into rankings (id, user_id, title, visibility) values
  ('eeee0004-0000-4000-8000-000000000401', 'eeee0001-0000-4000-8000-000000000002', 'Best Pizza in Brooklyn', 'public'),
  ('eeee0004-0000-4000-8000-000000000402', 'eeee0001-0000-4000-8000-000000000002', 'Friends Pizza Picks', 'friends'),
  ('eeee0004-0000-4000-8000-000000000403', 'eeee0001-0000-4000-8000-000000000002', 'Secret Pizza Stash', 'private'),
  ('eeee0004-0000-4000-8000-000000000404', 'eeee0001-0000-4000-8000-000000000003', 'Carol Pizza Picks', 'public');

-- a public-catalog item for the Titles/public assertion
insert into items (id, category, title, source)
values ('eeee0002-0000-4000-8000-00000000050a', 'restaurant', 'Searchable Sandwich Shop', 'user_created');

-- ---------------------------------------------------------------------------
-- P6m — Lists visibility: a non-friend never sees private/friends-only; an
-- accepted friend sees friends-only; the owner sees own private.
-- ---------------------------------------------------------------------------
do $$
declare
  a_pub int; a_fr int; a_priv int; d_fr int; d_priv int; b_own_priv int;
begin
  -- A is B's accepted friend: sees B public + B friends, not B private.
  select count(*) into a_pub  from search_lists('eeee0001-0000-4000-8000-000000000001','pizza',50) where id='eeee0004-0000-4000-8000-000000000401';
  select count(*) into a_fr   from search_lists('eeee0001-0000-4000-8000-000000000001','pizza',50) where id='eeee0004-0000-4000-8000-000000000402';
  select count(*) into a_priv from search_lists('eeee0001-0000-4000-8000-000000000001','pizza',50) where id='eeee0004-0000-4000-8000-000000000403';
  if a_pub  <> 1 then raise exception 'P6m FAIL — friend A cannot see B public list'; end if;
  if a_fr   <> 1 then raise exception 'P6m FAIL — friend A cannot see B friends-only list'; end if;
  if a_priv <> 0 then raise exception 'P6m FAIL — B PRIVATE list leaked to friend A'; end if;

  -- D is a stranger to B: public only, never friends/private.
  select count(*) into d_fr   from search_lists('eeee0001-0000-4000-8000-000000000004','pizza',50) where id='eeee0004-0000-4000-8000-000000000402';
  select count(*) into d_priv from search_lists('eeee0001-0000-4000-8000-000000000004','pizza',50) where id='eeee0004-0000-4000-8000-000000000403';
  if d_fr   <> 0 then raise exception 'P6m FAIL — stranger D saw B friends-only list'; end if;
  if d_priv <> 0 then raise exception 'P6m FAIL — stranger D saw B private list'; end if;

  -- owner B sees own private.
  select count(*) into b_own_priv from search_lists('eeee0001-0000-4000-8000-000000000002','pizza',50) where id='eeee0004-0000-4000-8000-000000000403';
  if b_own_priv <> 1 then raise exception 'P6m FAIL — owner B cannot see own private list'; end if;

  raise notice 'P6m PASS — Lists search: private hidden, friends-only to friends, owner sees own';
end $$;

-- ---------------------------------------------------------------------------
-- P6n — blocked excluded BOTH directions across People + Lists.
-- ---------------------------------------------------------------------------
do $$
declare
  a_sees_c_list int; a_sees_c_person int; c_sees_a_person int;
begin
  -- C blocked A: A sees neither C's public list nor C's profile.
  select count(*) into a_sees_c_list   from search_lists('eeee0001-0000-4000-8000-000000000001','pizza',50) where id='eeee0004-0000-4000-8000-000000000404';
  select count(*) into a_sees_c_person from search_people('eeee0001-0000-4000-8000-000000000001','carol',50) where id='eeee0001-0000-4000-8000-000000000003';
  if a_sees_c_list   <> 0 then raise exception 'P6n FAIL — blocked: A saw blocker C''s public list'; end if;
  if a_sees_c_person <> 0 then raise exception 'P6n FAIL — blocked: A saw blocker C''s profile'; end if;

  -- the other direction: C does not see A's profile either.
  select count(*) into c_sees_a_person from search_people('eeee0001-0000-4000-8000-000000000003','alice',50) where id='eeee0001-0000-4000-8000-000000000001';
  if c_sees_a_person <> 0 then raise exception 'P6n FAIL — blocked: blocker C saw blocked A''s profile'; end if;

  raise notice 'P6n PASS — blocked users excluded both directions in People + Lists';
end $$;

-- ---------------------------------------------------------------------------
-- P6o — muted users still findable (mute is feed-only); items + people are a
-- public catalog any viewer can search.
-- ---------------------------------------------------------------------------
do $$
declare
  a_sees_muted_e int; d_sees_item int; a_sees_b int;
begin
  -- A muted E, but search still finds E (mute does not hide from search).
  select count(*) into a_sees_muted_e from search_people('eeee0001-0000-4000-8000-000000000001','emily',50) where id='eeee0001-0000-4000-8000-000000000005';
  if a_sees_muted_e <> 1 then raise exception 'P6o FAIL — muted user E not findable in search (mute should be feed-only)'; end if;

  -- a plain (non-blocked) person is found.
  select count(*) into a_sees_b from search_people('eeee0001-0000-4000-8000-000000000001','bob',50) where id='eeee0001-0000-4000-8000-000000000002';
  if a_sees_b <> 1 then raise exception 'P6o FAIL — B not findable by name in People search'; end if;

  -- items are a public catalog: a stranger D finds the item.
  select count(*) into d_sees_item from search_titles('eeee0001-0000-4000-8000-000000000004','sandwich',50) where id='eeee0002-0000-4000-8000-00000000050a';
  if d_sees_item <> 1 then raise exception 'P6o FAIL — public-catalog item not found in Titles search'; end if;

  raise notice 'P6o PASS — muted still findable; items/people are a public catalog';
end $$;

rollback;

\echo 'test-search-rls OK'
