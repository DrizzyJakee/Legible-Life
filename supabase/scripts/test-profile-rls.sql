-- Phase 8 profile-read RLS + behavior proofs (ACCEPTANCE P8c/P8e/P8f/P8h).
-- Self-contained BEGIN…ROLLBACK fixtures (the test-lists-rls pattern). Covers:
--   P8h  — profile_top5 fallback / profile_activity / profile_lists are
--          can_view-scoped: a non-friend never sees friends/private; owner sees all.
--   P8e  — curated Top 5 wins over the fallback, is always shown (even a private
--          pick), but its rating_value is can_view-gated (NULL to a non-viewer).
--   P8e  — profile_top_items is owner-only writable (RLS with_check auth.uid()=user_id).
--
-- Fixtures: A(01) owner, B(02) A's accepted friend, C(03) stranger.
-- A's movies: mPub(public 5.0), mFr(friends 4.5), mPriv(private 4.0) — the
-- ratings_sync_activity trigger emits a 'rated' event per rating (visibility
-- mirrored). A's lists: lPub(public), lFr(friends), lPriv(private).

\set ON_ERROR_STOP on

begin;

insert into auth.users (id, instance_id, aud, role, email, encrypted_password,
  email_confirmed_at, created_at, updated_at, raw_app_meta_data, raw_user_meta_data, is_super_admin)
values
  ('f8a00001-0000-4000-8000-000000000001','00000000-0000-0000-0000-000000000000','authenticated','authenticated','prof_a@legiblelife.dev','x',now(),now(),now(),'{}'::jsonb,'{}'::jsonb,false),
  ('f8a00001-0000-4000-8000-000000000002','00000000-0000-0000-0000-000000000000','authenticated','authenticated','prof_b@legiblelife.dev','x',now(),now(),now(),'{}'::jsonb,'{}'::jsonb,false),
  ('f8a00001-0000-4000-8000-000000000003','00000000-0000-0000-0000-000000000000','authenticated','authenticated','prof_c@legiblelife.dev','x',now(),now(),now(),'{}'::jsonb,'{}'::jsonb,false);

insert into profiles (id, username, display_name) values
  ('f8a00001-0000-4000-8000-000000000001','prof_alice','Alice'),
  ('f8a00001-0000-4000-8000-000000000002','prof_bob','Bob'),
  ('f8a00001-0000-4000-8000-000000000003','prof_carol','Carol');

insert into friendships (requester_id, addressee_id, status)
values ('f8a00001-0000-4000-8000-000000000001','f8a00001-0000-4000-8000-000000000002','accepted'); -- A<->B

insert into items (id, category, title, source) values
  ('f8a00002-0000-4000-8000-000000000001','movie','Movie Public','user_created'),
  ('f8a00002-0000-4000-8000-000000000002','movie','Movie Friends','user_created'),
  ('f8a00002-0000-4000-8000-000000000003','movie','Movie Private','user_created'),
  ('f8a00002-0000-4000-8000-000000000004','album','Album X','user_created');

insert into ratings (id, user_id, item_id, rating_value, visibility) values
  ('f8a00003-0000-4000-8000-000000000001','f8a00001-0000-4000-8000-000000000001','f8a00002-0000-4000-8000-000000000001',5.0,'public'),
  ('f8a00003-0000-4000-8000-000000000002','f8a00001-0000-4000-8000-000000000001','f8a00002-0000-4000-8000-000000000002',4.5,'friends'),
  ('f8a00003-0000-4000-8000-000000000003','f8a00001-0000-4000-8000-000000000001','f8a00002-0000-4000-8000-000000000003',4.0,'private');

insert into rankings (id, user_id, title, category, visibility) values
  ('f8a00004-0000-4000-8000-000000000001','f8a00001-0000-4000-8000-000000000001','Alice Public List','movie','public'),
  ('f8a00004-0000-4000-8000-000000000002','f8a00001-0000-4000-8000-000000000001','Alice Friends List','movie','friends'),
  ('f8a00004-0000-4000-8000-000000000003','f8a00001-0000-4000-8000-000000000001','Alice Private List','movie','private');

-- ---------------------------------------------------------------------------
-- P8h — profile_top5 fallback (uncurated 'movies') is can_view-scoped.
-- ---------------------------------------------------------------------------
do $$
declare c_movies int; b_movies int; a_movies int;
begin
  select count(*) into c_movies from profile_top5('f8a00001-0000-4000-8000-000000000003','f8a00001-0000-4000-8000-000000000001') where surface='movies';
  select count(*) into b_movies from profile_top5('f8a00001-0000-4000-8000-000000000002','f8a00001-0000-4000-8000-000000000001') where surface='movies';
  select count(*) into a_movies from profile_top5('f8a00001-0000-4000-8000-000000000001','f8a00001-0000-4000-8000-000000000001') where surface='movies';
  if c_movies <> 1 then raise exception 'P8h FAIL — stranger sees % movie picks (expected 1 public)', c_movies; end if;
  if b_movies <> 2 then raise exception 'P8h FAIL — friend sees % movie picks (expected 2 public+friends)', b_movies; end if;
  if a_movies <> 3 then raise exception 'P8h FAIL — owner sees % movie picks (expected 3)', a_movies; end if;
  raise notice 'P8h PASS — Top 5 fallback can_view-scoped (stranger 1, friend 2, owner 3)';
end $$;

-- ---------------------------------------------------------------------------
-- P8e — curated Top 5 wins + is always shown; rating_value is can_view-gated.
-- A curates 'movies' = [mPriv, mPub]. mPriv is private: a stranger still sees the
-- curated PICK, but its rating_value must be NULL (no private-rating-score leak).
-- ---------------------------------------------------------------------------
insert into profile_top_items (user_id, surface, item_id, position) values
  ('f8a00001-0000-4000-8000-000000000001','movies','f8a00002-0000-4000-8000-000000000003',1),
  ('f8a00001-0000-4000-8000-000000000001','movies','f8a00002-0000-4000-8000-000000000001',2);

do $$
declare
  c_count int; c_curated boolean; c_priv_rv numeric; c_pub_rv numeric; a_priv_rv numeric;
begin
  select count(*) into c_count from profile_top5('f8a00001-0000-4000-8000-000000000003','f8a00001-0000-4000-8000-000000000001') where surface='movies';
  select bool_and(curated) into c_curated from profile_top5('f8a00001-0000-4000-8000-000000000003','f8a00001-0000-4000-8000-000000000001') where surface='movies';
  if c_count <> 2 or not c_curated then
    raise exception 'P8e FAIL — curated movies not returned to stranger (count=%, curated=%)', c_count, c_curated;
  end if;
  -- the private curated pick: shown, but rating_value gated to NULL for the stranger.
  select rating_value into c_priv_rv from profile_top5('f8a00001-0000-4000-8000-000000000003','f8a00001-0000-4000-8000-000000000001')
    where surface='movies' and item_id='f8a00002-0000-4000-8000-000000000003';
  select rating_value into c_pub_rv from profile_top5('f8a00001-0000-4000-8000-000000000003','f8a00001-0000-4000-8000-000000000001')
    where surface='movies' and item_id='f8a00002-0000-4000-8000-000000000001';
  if c_priv_rv is not null then raise exception 'P8e FAIL — private rating_value leaked to stranger via a curated pick (got %)', c_priv_rv; end if;
  if c_pub_rv is distinct from 5.0 then raise exception 'P8e FAIL — public curated pick lost its rating_value (got %)', c_pub_rv; end if;
  -- the owner sees the private pick's rating_value.
  select rating_value into a_priv_rv from profile_top5('f8a00001-0000-4000-8000-000000000001','f8a00001-0000-4000-8000-000000000001')
    where surface='movies' and item_id='f8a00002-0000-4000-8000-000000000003';
  if a_priv_rv is distinct from 4.0 then raise exception 'P8e FAIL — owner cannot see own private rating_value (got %)', a_priv_rv; end if;
  raise notice 'P8e PASS — curated Top 5 wins + always shown; rating_value can_view-gated';
end $$;

-- ---------------------------------------------------------------------------
-- P8h — profile_activity is can_view-scoped (post-verb events: 3 rated + 3 list).
--   public: mPub rating + lPub list = 2 ; friends: +mFr +lFr = 4 ; all = 6.
-- ---------------------------------------------------------------------------
do $$
declare c_acts int; b_acts int; a_acts int;
begin
  select count(*) into c_acts from profile_activity('f8a00001-0000-4000-8000-000000000003','f8a00001-0000-4000-8000-000000000001',50,null,null);
  select count(*) into b_acts from profile_activity('f8a00001-0000-4000-8000-000000000002','f8a00001-0000-4000-8000-000000000001',50,null,null);
  select count(*) into a_acts from profile_activity('f8a00001-0000-4000-8000-000000000001','f8a00001-0000-4000-8000-000000000001',50,null,null);
  if c_acts <> 2 then raise exception 'P8h FAIL — stranger sees % activity (expected 2 public)', c_acts; end if;
  if b_acts <> 4 then raise exception 'P8h FAIL — friend sees % activity (expected 4 public+friends)', b_acts; end if;
  if a_acts <> 6 then raise exception 'P8h FAIL — owner sees % activity (expected 6)', a_acts; end if;
  raise notice 'P8h PASS — profile_activity can_view-scoped (stranger 2, friend 4, owner 6)';
end $$;

-- ---------------------------------------------------------------------------
-- P8h — profile_lists is can_view-scoped.
-- ---------------------------------------------------------------------------
do $$
declare c_lists int; b_lists int; a_lists int;
begin
  select count(*) into c_lists from profile_lists('f8a00001-0000-4000-8000-000000000003','f8a00001-0000-4000-8000-000000000001');
  select count(*) into b_lists from profile_lists('f8a00001-0000-4000-8000-000000000002','f8a00001-0000-4000-8000-000000000001');
  select count(*) into a_lists from profile_lists('f8a00001-0000-4000-8000-000000000001','f8a00001-0000-4000-8000-000000000001');
  if c_lists <> 1 then raise exception 'P8h FAIL — stranger sees % lists (expected 1 public)', c_lists; end if;
  if b_lists <> 2 then raise exception 'P8h FAIL — friend sees % lists (expected 2)', b_lists; end if;
  if a_lists <> 3 then raise exception 'P8h FAIL — owner sees % lists (expected 3)', a_lists; end if;
  raise notice 'P8h PASS — profile_lists can_view-scoped (stranger 1, friend 2, owner 3)';
end $$;

-- ---------------------------------------------------------------------------
-- P8e — profile_top_items is owner-only writable (RLS with_check auth.uid()=user_id).
-- ---------------------------------------------------------------------------
do $$
declare c_threw boolean := false; c_rows int; a_rows int;
begin
  -- stranger C attempts to write a Top-5 pick for A -> RLS rejects.
  perform set_config('role','authenticated',true);
  perform set_config('request.jwt.claims','{"sub":"f8a00001-0000-4000-8000-000000000003"}',true);
  begin
    insert into profile_top_items (user_id, surface, item_id, position)
    values ('f8a00001-0000-4000-8000-000000000001','albums','f8a00002-0000-4000-8000-000000000004',1);
  exception when others then c_threw := true;
  end;
  -- owner A writes their own pick -> allowed.
  perform set_config('request.jwt.claims','{"sub":"f8a00001-0000-4000-8000-000000000001"}',true);
  insert into profile_top_items (user_id, surface, item_id, position)
  values ('f8a00001-0000-4000-8000-000000000001','albums','f8a00002-0000-4000-8000-000000000004',1);
  perform set_config('role','postgres',true);

  if not c_threw then raise exception 'P8e FAIL — stranger wrote a Top-5 pick for another user'; end if;
  select count(*) into c_rows from profile_top_items
    where user_id='f8a00001-0000-4000-8000-000000000001' and surface='albums';
  if c_rows <> 1 then raise exception 'P8e FAIL — owner write did not persist (rows=%)', c_rows; end if;
  raise notice 'P8e PASS — profile_top_items owner-only writable';
end $$;

rollback;

\echo 'test-profile-rls OK'
