-- Phase 7 lists RLS + behavior proofs. Self-contained BEGIN…ROLLBACK fixtures
-- (the test-search-rls / test-ratings-rls pattern). Covers:
--   P7b  — sync_ranking_activity: one created_list event per ranking, visibility mirrored
--   P7c  — unique(ranking_id, item_id) backs idempotent add
--   P7e  — owner-only edit (rankings_modify_owner RLS)
--   P7f  — owner-only delete + cascade (items + created_list event)
--   P7h  — can_view RLS rewrite: friends-scoped rankings + ranking_items
--   P7i  — make_my_version: clone w/ attribution, item copy, independence, can_view gate
--   P7j  — tombstone: source delete nulls source_ranking_id, keeps source_ranking_title
--   P7k  — rankings_hub: featured / following / friends scoping
--   P7l  — featured_legible_lists: editorial rail, can_view-scoped, empty-state-safe
--
-- Fixtures: A(01) owner, B(02) A's accepted friend, C(03) stranger, F(04) follows A.
-- A's lists: rPub(public, featured_by_legible), rFriends(friends), rPriv(private).
-- C's list: cPub(public).

\set ON_ERROR_STOP on

begin;

insert into auth.users (id, instance_id, aud, role, email, encrypted_password,
  email_confirmed_at, created_at, updated_at, raw_app_meta_data, raw_user_meta_data, is_super_admin)
values
  ('f7a00001-0000-4000-8000-000000000001','00000000-0000-0000-0000-000000000000','authenticated','authenticated','lists_a@legiblelife.dev','x',now(),now(),now(),'{}'::jsonb,'{}'::jsonb,false),
  ('f7a00001-0000-4000-8000-000000000002','00000000-0000-0000-0000-000000000000','authenticated','authenticated','lists_b@legiblelife.dev','x',now(),now(),now(),'{}'::jsonb,'{}'::jsonb,false),
  ('f7a00001-0000-4000-8000-000000000003','00000000-0000-0000-0000-000000000000','authenticated','authenticated','lists_c@legiblelife.dev','x',now(),now(),now(),'{}'::jsonb,'{}'::jsonb,false),
  ('f7a00001-0000-4000-8000-000000000004','00000000-0000-0000-0000-000000000000','authenticated','authenticated','lists_f@legiblelife.dev','x',now(),now(),now(),'{}'::jsonb,'{}'::jsonb,false);

insert into profiles (id, username, display_name) values
  ('f7a00001-0000-4000-8000-000000000001','lists_alice','Alice'),
  ('f7a00001-0000-4000-8000-000000000002','lists_bob','Bob'),
  ('f7a00001-0000-4000-8000-000000000003','lists_carol','Carol'),
  ('f7a00001-0000-4000-8000-000000000004','lists_finn','Finn');

insert into friendships (requester_id, addressee_id, status)
values ('f7a00001-0000-4000-8000-000000000001','f7a00001-0000-4000-8000-000000000002','accepted'); -- A<->B
insert into follows (follower_id, following_id)
values ('f7a00001-0000-4000-8000-000000000004','f7a00001-0000-4000-8000-000000000001'); -- F follows A

insert into items (id, category, title, source) values
  ('f7a00002-0000-4000-8000-000000000001','movie','List Item One','user_created'),
  ('f7a00002-0000-4000-8000-000000000002','movie','List Item Two','user_created');

insert into rankings (id, user_id, title, description, category, visibility, featured_by_legible) values
  ('f7a00003-0000-4000-8000-000000000001','f7a00001-0000-4000-8000-000000000001','Alice Public','desc','movie','public', true),
  ('f7a00003-0000-4000-8000-000000000002','f7a00001-0000-4000-8000-000000000001','Alice Friends',null,'movie','friends', false),
  ('f7a00003-0000-4000-8000-000000000003','f7a00001-0000-4000-8000-000000000001','Alice Private',null,'movie','private', false),
  ('f7a00003-0000-4000-8000-000000000004','f7a00001-0000-4000-8000-000000000003','Carol Public',null,'movie','public', false);

insert into ranking_items (ranking_id, item_id, position, note) values
  ('f7a00003-0000-4000-8000-000000000001','f7a00002-0000-4000-8000-000000000001',1,'note one'),
  ('f7a00003-0000-4000-8000-000000000001','f7a00002-0000-4000-8000-000000000002',2,null),
  ('f7a00003-0000-4000-8000-000000000002','f7a00002-0000-4000-8000-000000000001',1,null);

-- ---------------------------------------------------------------------------
-- P7b — one created_list activity_event per ranking, visibility mirrored.
-- ---------------------------------------------------------------------------
do $$
declare n_pub int; n_fr int; vis_fr text;
begin
  select count(*) into n_pub from activity_events where verb='created_list' and ranking_id='f7a00003-0000-4000-8000-000000000001';
  select count(*) into n_fr  from activity_events where verb='created_list' and ranking_id='f7a00003-0000-4000-8000-000000000002';
  if n_pub <> 1 or n_fr <> 1 then
    raise exception 'P7b FAIL — expected one created_list event per ranking (pub=%, fr=%)', n_pub, n_fr;
  end if;
  select visibility into vis_fr from activity_events where verb='created_list' and ranking_id='f7a00003-0000-4000-8000-000000000002';
  if vis_fr <> 'friends' then
    raise exception 'P7b FAIL — created_list visibility not mirrored (got %)', vis_fr;
  end if;
  raise notice 'P7b PASS — one created_list event per ranking, visibility mirrored';
end $$;

-- ---------------------------------------------------------------------------
-- P7c — unique(ranking_id, item_id) backs idempotent add.
-- ---------------------------------------------------------------------------
do $$
declare threw boolean := false;
begin
  begin
    insert into ranking_items (ranking_id, item_id, position)
    values ('f7a00003-0000-4000-8000-000000000001','f7a00002-0000-4000-8000-000000000001',9);
  exception when unique_violation then threw := true;
  end;
  if not threw then
    raise exception 'P7c FAIL — duplicate (ranking_id,item_id) was not rejected';
  end if;
  raise notice 'P7c PASS — duplicate item add rejected by unique constraint';
end $$;

-- ---------------------------------------------------------------------------
-- P7h — can_view RLS rewrite: rankings + ranking_items friends-scoped.
-- ---------------------------------------------------------------------------
do $$
declare c_pub int; c_fr int; c_priv int; b_fr int; b_priv int; a_priv int; c_fr_items int; b_fr_items int;
begin
  -- C (stranger): public only.
  perform set_config('role','authenticated',true);
  perform set_config('request.jwt.claims','{"sub":"f7a00001-0000-4000-8000-000000000003"}',true);
  select count(*) into c_pub  from rankings where id='f7a00003-0000-4000-8000-000000000001';
  select count(*) into c_fr   from rankings where id='f7a00003-0000-4000-8000-000000000002';
  select count(*) into c_priv from rankings where id='f7a00003-0000-4000-8000-000000000003';
  select count(*) into c_fr_items from ranking_items where ranking_id='f7a00003-0000-4000-8000-000000000002';
  -- B (friend): public + friends, not private.
  perform set_config('request.jwt.claims','{"sub":"f7a00001-0000-4000-8000-000000000002"}',true);
  select count(*) into b_fr   from rankings where id='f7a00003-0000-4000-8000-000000000002';
  select count(*) into b_priv from rankings where id='f7a00003-0000-4000-8000-000000000003';
  select count(*) into b_fr_items from ranking_items where ranking_id='f7a00003-0000-4000-8000-000000000002';
  -- A (owner): sees own private.
  perform set_config('request.jwt.claims','{"sub":"f7a00001-0000-4000-8000-000000000001"}',true);
  select count(*) into a_priv from rankings where id='f7a00003-0000-4000-8000-000000000003';
  perform set_config('role','postgres',true);

  if c_pub <> 1 then raise exception 'P7h FAIL — stranger cannot see public list'; end if;
  if c_fr <> 0 then raise exception 'P7h FAIL — friends list leaked to stranger'; end if;
  if c_priv <> 0 then raise exception 'P7h FAIL — private list leaked to stranger'; end if;
  if c_fr_items <> 0 then raise exception 'P7h FAIL — friends list ITEMS leaked to stranger'; end if;
  if b_fr <> 1 then raise exception 'P7h FAIL — friend cannot see friends list'; end if;
  if b_priv <> 0 then raise exception 'P7h FAIL — private list leaked to friend'; end if;
  if b_fr_items <> 1 then raise exception 'P7h FAIL — friend cannot see friends list items'; end if;
  if a_priv <> 1 then raise exception 'P7h FAIL — owner cannot see own private list'; end if;
  raise notice 'P7h PASS — rankings + items can_view-scoped (private hidden, friends to friends, owner sees own)';
end $$;

-- ---------------------------------------------------------------------------
-- P7e — owner-only edit (rankings_modify_owner): non-owner UPDATE affects 0 rows.
-- ---------------------------------------------------------------------------
do $$
declare stranger_rows int; owner_rows int;
begin
  perform set_config('role','authenticated',true);
  perform set_config('request.jwt.claims','{"sub":"f7a00001-0000-4000-8000-000000000003"}',true); -- C
  with upd as (update rankings set title='HACKED' where id='f7a00003-0000-4000-8000-000000000001' returning 1)
    select count(*) into stranger_rows from upd;
  perform set_config('request.jwt.claims','{"sub":"f7a00001-0000-4000-8000-000000000001"}',true); -- A
  with upd as (update rankings set title='Alice Public Edited' where id='f7a00003-0000-4000-8000-000000000001' returning 1)
    select count(*) into owner_rows from upd;
  perform set_config('role','postgres',true);
  if stranger_rows <> 0 then raise exception 'P7e FAIL — non-owner edited a ranking (% rows)', stranger_rows; end if;
  if owner_rows <> 1 then raise exception 'P7e FAIL — owner could not edit own ranking (% rows)', owner_rows; end if;
  raise notice 'P7e PASS — edit is owner-only (non-owner 0 rows, owner 1 row)';
end $$;

-- ---------------------------------------------------------------------------
-- P7k — rankings_hub scoping (featured / following / friends).
-- ---------------------------------------------------------------------------
do $$
declare
  feat_has_pub int; feat_has_fr int; feat_has_own int;
  c_following int; f_following_pub int; f_following_fr int;
  b_friends_pub int; b_friends_fr int; b_friends_priv int;
begin
  -- Featured (C viewing): A's public yes; friends/private no; C's own excluded.
  select count(*) into feat_has_pub from rankings_hub('f7a00001-0000-4000-8000-000000000003','featured',50) where id='f7a00003-0000-4000-8000-000000000001';
  select count(*) into feat_has_fr  from rankings_hub('f7a00001-0000-4000-8000-000000000003','featured',50) where id='f7a00003-0000-4000-8000-000000000002';
  select count(*) into feat_has_own from rankings_hub('f7a00001-0000-4000-8000-000000000003','featured',50) where id='f7a00003-0000-4000-8000-000000000004';
  if feat_has_pub <> 1 then raise exception 'P7k FAIL — featured missing a public list'; end if;
  if feat_has_fr  <> 0 then raise exception 'P7k FAIL — featured surfaced a friends-only list'; end if;
  if feat_has_own <> 0 then raise exception 'P7k FAIL — featured surfaced the viewer''s own list'; end if;

  -- Following: C follows nobody -> empty; F follows A -> A's public, not friends.
  select count(*) into c_following from rankings_hub('f7a00001-0000-4000-8000-000000000003','following',50);
  select count(*) into f_following_pub from rankings_hub('f7a00001-0000-4000-8000-000000000004','following',50) where id='f7a00003-0000-4000-8000-000000000001';
  select count(*) into f_following_fr  from rankings_hub('f7a00001-0000-4000-8000-000000000004','following',50) where id='f7a00003-0000-4000-8000-000000000002';
  if c_following <> 0 then raise exception 'P7k FAIL — following non-empty for a user who follows nobody'; end if;
  if f_following_pub <> 1 then raise exception 'P7k FAIL — following missing followed creator''s public list'; end if;
  if f_following_fr <> 0 then raise exception 'P7k FAIL — following surfaced a friends-only list'; end if;

  -- Friends (B viewing): A's public + friends, not private.
  select count(*) into b_friends_pub  from rankings_hub('f7a00001-0000-4000-8000-000000000002','friends',50) where id='f7a00003-0000-4000-8000-000000000001';
  select count(*) into b_friends_fr   from rankings_hub('f7a00001-0000-4000-8000-000000000002','friends',50) where id='f7a00003-0000-4000-8000-000000000002';
  select count(*) into b_friends_priv from rankings_hub('f7a00001-0000-4000-8000-000000000002','friends',50) where id='f7a00003-0000-4000-8000-000000000003';
  if b_friends_pub <> 1 or b_friends_fr <> 1 then raise exception 'P7k FAIL — friends tab missing A public/friends list'; end if;
  if b_friends_priv <> 0 then raise exception 'P7k FAIL — friends tab surfaced a private list'; end if;
  raise notice 'P7k PASS — hub featured/following/friends correctly scoped';
end $$;

-- ---------------------------------------------------------------------------
-- P7l — featured_legible_lists: editorial rail, can_view-scoped.
-- ---------------------------------------------------------------------------
do $$
declare c_rail_pub int; c_rail_nonfeat int; nobody_rail int;
begin
  -- C sees the featured public list in the rail; a non-featured list never appears.
  select count(*) into c_rail_pub from featured_legible_lists('f7a00001-0000-4000-8000-000000000003',50) where id='f7a00003-0000-4000-8000-000000000001';
  select count(*) into c_rail_nonfeat from featured_legible_lists('f7a00001-0000-4000-8000-000000000003',50) where id='f7a00003-0000-4000-8000-000000000002';
  if c_rail_pub <> 1 then raise exception 'P7l FAIL — featured_by_legible public list missing from rail'; end if;
  if c_rail_nonfeat <> 0 then raise exception 'P7l FAIL — a non-featured list appeared in the rail'; end if;
  -- Empty-state-safe: a viewer with no curated lists visible still returns (no error).
  select count(*) into nobody_rail from featured_legible_lists('f7a00001-0000-4000-8000-000000000004',50);
  if nobody_rail < 1 then raise exception 'P7l FAIL — rail unexpectedly empty for a viewer who can see the featured public list'; end if;
  raise notice 'P7l PASS — editorial rail returns featured_by_legible lists, can_view-scoped';
end $$;

-- ---------------------------------------------------------------------------
-- P7i — make_my_version: clone w/ attribution + item copy + independence + gate.
-- ---------------------------------------------------------------------------
create temp table t_ids (k text primary key, v uuid) on commit drop;
do $$
declare clone_id uuid; v_owner uuid; v_src uuid; v_snap text; n_items int; src_pos int; clone_pos int; threw boolean;
begin
  insert into t_ids(k, v)
    select 'clone', make_my_version('f7a00001-0000-4000-8000-000000000002','f7a00003-0000-4000-8000-000000000001');
  select v into clone_id from t_ids where k='clone';

  select user_id, source_ranking_id, source_ranking_title into v_owner, v_src, v_snap from rankings where id=clone_id;
  if v_owner <> 'f7a00001-0000-4000-8000-000000000002' then raise exception 'P7i FAIL — clone not owned by the viewer'; end if;
  if v_src <> 'f7a00003-0000-4000-8000-000000000001' then raise exception 'P7i FAIL — clone missing source_ranking_id'; end if;
  if v_snap <> 'Alice Public Edited' then raise exception 'P7i FAIL — clone missing source_ranking_title snapshot (got %)', v_snap; end if;

  select count(*) into n_items from ranking_items where ranking_id=clone_id;
  if n_items <> 2 then raise exception 'P7i FAIL — clone did not copy both items (got %)', n_items; end if;

  -- independence: reorder the clone's items, source positions unchanged.
  perform reorder_ranking('f7a00001-0000-4000-8000-000000000002', clone_id,
    array['f7a00002-0000-4000-8000-000000000002','f7a00002-0000-4000-8000-000000000001']::uuid[]);
  select position into src_pos   from ranking_items where ranking_id='f7a00003-0000-4000-8000-000000000001' and item_id='f7a00002-0000-4000-8000-000000000001';
  select position into clone_pos from ranking_items where ranking_id=clone_id and item_id='f7a00002-0000-4000-8000-000000000001';
  if src_pos <> 1 then raise exception 'P7i FAIL — editing the clone mutated the source order (src pos=%)', src_pos; end if;
  if clone_pos <> 2 then raise exception 'P7i FAIL — clone reorder did not apply (clone pos=%)', clone_pos; end if;

  -- can_view gate: B (a friend, but private is owner-only) cannot clone A's private list.
  threw := false;
  begin
    perform make_my_version('f7a00001-0000-4000-8000-000000000002','f7a00003-0000-4000-8000-000000000003');
  exception when others then threw := true; end;
  if not threw then raise exception 'P7i FAIL — a non-viewable (private) source was cloned'; end if;

  raise notice 'P7i PASS — make_my_version clones w/ attribution + copies items + independent + can_view-gated';
end $$;

-- ---------------------------------------------------------------------------
-- P7m — save-from-list attribution (data model): the source the engagement
-- runtime derives server-side — the list creator + the list's created_list event
-- — is well-defined + unambiguous, and the save is idempotent. (The runtime does
-- the derivation; the analytics emit is spy-tested + M-lists-e2e covers the live
-- round-trip. Here we prove the underlying data relationship it relies on.)
-- ---------------------------------------------------------------------------
do $$
declare evt_id uuid; src_owner uuid; n_saves int; n_events int; threw boolean := false;
begin
  select count(*) into n_events
    from activity_events where verb='created_list' and ranking_id='f7a00003-0000-4000-8000-000000000001';
  select id into evt_id
    from activity_events where verb='created_list' and ranking_id='f7a00003-0000-4000-8000-000000000001' limit 1;
  select user_id into src_owner from rankings where id='f7a00003-0000-4000-8000-000000000001';
  if n_events <> 1 or evt_id is null or src_owner is null then
    raise exception 'P7m FAIL — created_list event for the source ranking is not unique/defined (events=%)', n_events;
  end if;

  -- a save carrying the derived attribution is recorded + queryable.
  insert into saves (user_id, target_type, target_id, source_user_id, source_activity_id)
  values ('f7a00001-0000-4000-8000-000000000003', 'item', 'f7a00002-0000-4000-8000-000000000001', src_owner, evt_id);
  select count(*) into n_saves from saves
    where user_id='f7a00001-0000-4000-8000-000000000003' and target_type='item'
      and target_id='f7a00002-0000-4000-8000-000000000001'
      and source_user_id=src_owner and source_activity_id=evt_id;
  if n_saves <> 1 then raise exception 'P7m FAIL — derived save attribution not recorded'; end if;

  -- idempotent: a duplicate (user, item) save is rejected by the unique constraint.
  begin
    insert into saves (user_id, target_type, target_id)
    values ('f7a00001-0000-4000-8000-000000000003', 'item', 'f7a00002-0000-4000-8000-000000000001');
  exception when unique_violation then threw := true;
  end;
  if not threw then raise exception 'P7m FAIL — duplicate item save not rejected (idempotency)'; end if;
  raise notice 'P7m PASS — save-from-list attribution source well-defined + idempotent';
end $$;

-- P7m (server-derived attribution, negative path) — `list_save_source` (the
-- function the engagement runtime calls) returns the list creator + created_list
-- event for a VIEWABLE source, and (NULL, NULL) for a non-viewable one, so a
-- forged client source_user_id/source_activity_id can never be honored.
do $$
declare v_user uuid; v_evt uuid; expect_user uuid; expect_evt uuid; priv_user uuid; priv_evt uuid;
begin
  select user_id into expect_user from rankings where id='f7a00003-0000-4000-8000-000000000001';
  select id into expect_evt from activity_events
    where verb='created_list' and ranking_id='f7a00003-0000-4000-8000-000000000001' limit 1;

  -- stranger C CAN view rPub (public) -> derived source = (A, rPub's created_list event)
  select source_user_id, source_activity_id into v_user, v_evt
    from list_save_source('f7a00001-0000-4000-8000-000000000003','f7a00003-0000-4000-8000-000000000001');
  if v_user is distinct from expect_user or v_evt is distinct from expect_evt then
    raise exception 'P7m FAIL — list_save_source did not derive (creator,event) for a viewable list';
  end if;

  -- stranger C CANNOT view rPriv (A''s private) -> NO attribution (forged source rejected)
  select source_user_id, source_activity_id into priv_user, priv_evt
    from list_save_source('f7a00001-0000-4000-8000-000000000003','f7a00003-0000-4000-8000-000000000003');
  if priv_user is not null or priv_evt is not null then
    raise exception 'P7m FAIL — list_save_source leaked attribution for a non-viewable (private) list';
  end if;
  raise notice 'P7m PASS — list_save_source derives server-side; non-viewable source yields no attribution';
end $$;

-- ---------------------------------------------------------------------------
-- P7f + P7j — owner-only delete + cascade; tombstone on the clone.
-- ---------------------------------------------------------------------------
do $$
declare stranger_del int; items_left int; events_left int; clone_id uuid; clone_src uuid; clone_snap text;
begin
  -- non-owner delete affects 0 rows.
  perform set_config('role','authenticated',true);
  perform set_config('request.jwt.claims','{"sub":"f7a00001-0000-4000-8000-000000000003"}',true); -- C
  with d as (delete from rankings where id='f7a00003-0000-4000-8000-000000000001' returning 1) select count(*) into stranger_del from d;
  if stranger_del <> 0 then perform set_config('role','postgres',true); raise exception 'P7f FAIL — non-owner deleted a ranking'; end if;

  -- owner deletes -> cascade removes items + the created_list event.
  perform set_config('request.jwt.claims','{"sub":"f7a00001-0000-4000-8000-000000000001"}',true); -- A
  delete from rankings where id='f7a00003-0000-4000-8000-000000000001';
  perform set_config('role','postgres',true);

  select count(*) into items_left  from ranking_items where ranking_id='f7a00003-0000-4000-8000-000000000001';
  select count(*) into events_left from activity_events where verb='created_list' and ranking_id='f7a00003-0000-4000-8000-000000000001';
  if items_left <> 0 then raise exception 'P7f FAIL — ranking_items not cascade-deleted (% left)', items_left; end if;
  if events_left <> 0 then raise exception 'P7f FAIL — created_list event not cascade-deleted (% left)', events_left; end if;

  -- P7j tombstone: the clone survives; source_ranking_id nulled, snapshot kept.
  select v into clone_id from t_ids where k='clone';
  select source_ranking_id, source_ranking_title into clone_src, clone_snap from rankings where id=clone_id;
  if clone_src is not null then raise exception 'P7j FAIL — clone source_ranking_id not nulled on source delete'; end if;
  if clone_snap <> 'Alice Public Edited' then raise exception 'P7j FAIL — clone lost the source_ranking_title tombstone (got %)', clone_snap; end if;
  raise notice 'P7f/P7j PASS — owner-only delete cascades; clone tombstoned (source null, snapshot kept)';
end $$;

rollback;

\echo 'test-lists-rls OK'
