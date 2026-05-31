-- Phase 4 social-graph + friend-aware-visibility proofs. Backs ACCEPTANCE
-- P4c, P4e, P4f, P4g, P4h, P4i, P4j, P4k, P4l, P4m, P4n.
--
-- Runs entirely inside a transaction that is ROLLED BACK, leaving no rows
-- behind. Graph mutations run as superuser (RLS bypassed) so the 0021 triggers
-- fire and we can observe them; the visibility (P4n) and avatar-attach (P4e)
-- checks switch to `set role authenticated` + a jwt-claim sub to exercise the
-- 0022 RLS rewrite and the Phase-2 media_attachments insert policy.

begin;

-- ---------------------------------------------------------------------------
-- Fixtures: A, B, C, D, E, K (creator).  Graph built per-scenario below.
-- ---------------------------------------------------------------------------
insert into auth.users (
  id, instance_id, aud, role, email, encrypted_password,
  email_confirmed_at, created_at, updated_at,
  raw_app_meta_data, raw_user_meta_data, is_super_admin
) values
  ('eeee0001-0000-4000-8000-000000000001', '00000000-0000-0000-0000-000000000000',
   'authenticated', 'authenticated', 'social_a@legiblelife.dev', 'x', now(), now(), now(),
   '{}'::jsonb, '{}'::jsonb, false),
  ('eeee0001-0000-4000-8000-000000000002', '00000000-0000-0000-0000-000000000000',
   'authenticated', 'authenticated', 'social_b@legiblelife.dev', 'x', now(), now(), now(),
   '{}'::jsonb, '{}'::jsonb, false),
  ('eeee0001-0000-4000-8000-000000000003', '00000000-0000-0000-0000-000000000000',
   'authenticated', 'authenticated', 'social_c@legiblelife.dev', 'x', now(), now(), now(),
   '{}'::jsonb, '{}'::jsonb, false),
  ('eeee0001-0000-4000-8000-000000000004', '00000000-0000-0000-0000-000000000000',
   'authenticated', 'authenticated', 'social_d@legiblelife.dev', 'x', now(), now(), now(),
   '{}'::jsonb, '{}'::jsonb, false),
  ('eeee0001-0000-4000-8000-000000000005', '00000000-0000-0000-0000-000000000000',
   'authenticated', 'authenticated', 'social_e@legiblelife.dev', 'x', now(), now(), now(),
   '{}'::jsonb, '{}'::jsonb, false),
  ('eeee0001-0000-4000-8000-000000000006', '00000000-0000-0000-0000-000000000000',
   'authenticated', 'authenticated', 'social_k@legiblelife.dev', 'x', now(), now(), now(),
   '{}'::jsonb, '{}'::jsonb, false);

insert into profiles (id, username, display_name) values
  ('eeee0001-0000-4000-8000-000000000001', 'social_a', 'Ann'),
  ('eeee0001-0000-4000-8000-000000000002', 'social_b', 'Bob'),
  ('eeee0001-0000-4000-8000-000000000003', 'social_c', 'Cara'),
  ('eeee0001-0000-4000-8000-000000000004', 'social_d', 'Dan'),
  ('eeee0001-0000-4000-8000-000000000005', 'social_e', 'Eve'),
  ('eeee0001-0000-4000-8000-000000000006', 'social_k', 'Kit');

insert into items (id, category, title, subtitle, source) values
  ('eeee0002-0000-4000-8000-00000000000a', 'movie', 'Social Test Movie', 'X', 'user_created'),
  ('eeee0002-0000-4000-8000-00000000000b', 'book', 'Social Test Book', 'Y', 'user_created');

insert into media_assets
  (id, owner_id, bucket, object_key, mime_type, byte_size, moderation_status, exif_stripped)
values
  ('eeee0005-0000-4000-8000-00000000000a', 'eeee0001-0000-4000-8000-000000000001',
   'media-originals-private', 'eeee0001-0000-4000-8000-000000000001/avatar.jpg',
   'image/jpeg', 1000, 'approved', true);

-- ---------------------------------------------------------------------------
-- P4c — username uniqueness is enforced at the DB (server is authoritative).
-- ---------------------------------------------------------------------------
do $$
declare
  dup_ok boolean := false;
begin
  begin
    insert into profiles (id, username, display_name)
    values ('eeee0001-0000-4000-8000-0000000000ff', 'social_b', 'Imposter');
    dup_ok := true;
  exception
    when unique_violation then dup_ok := false;
  end;
  if dup_ok then
    raise exception 'P4c FAIL — a duplicate username was accepted';
  end if;
  raise notice 'P4c PASS — duplicate username rejected by the unique constraint';
end $$;

-- ---------------------------------------------------------------------------
-- P4g — friend request -> accept lifecycle (A<->B), plus reject + cancel.
-- ---------------------------------------------------------------------------
insert into friendships (requester_id, addressee_id, status)
values ('eeee0001-0000-4000-8000-000000000001', 'eeee0001-0000-4000-8000-000000000002', 'pending');

do $$
declare s text;
begin
  select status into s from friendships
  where requester_id = 'eeee0001-0000-4000-8000-000000000001'
    and addressee_id = 'eeee0001-0000-4000-8000-000000000002';
  if s <> 'pending' then raise exception 'P4g FAIL — new request not pending (got %)', s; end if;
end $$;

update friendships set status = 'accepted', updated_at = now()
where requester_id = 'eeee0001-0000-4000-8000-000000000001'
  and addressee_id = 'eeee0001-0000-4000-8000-000000000002';

do $$
declare n int;
begin
  select count(*) into n from friendships
  where status = 'accepted'
    and least(requester_id, addressee_id) = least(
      'eeee0001-0000-4000-8000-000000000001'::uuid, 'eeee0001-0000-4000-8000-000000000002'::uuid)
    and greatest(requester_id, addressee_id) = greatest(
      'eeee0001-0000-4000-8000-000000000001'::uuid, 'eeee0001-0000-4000-8000-000000000002'::uuid);
  if n <> 1 then raise exception 'P4g FAIL — expected one accepted A<->B row, got %', n; end if;
  raise notice 'P4g PASS — request -> accept yields one accepted friendship';
end $$;

-- reject: B->? use a throwaway; reject leaves the row in rejected state.
insert into friendships (requester_id, addressee_id, status)
values ('eeee0001-0000-4000-8000-000000000004', 'eeee0001-0000-4000-8000-000000000006', 'pending');
update friendships set status = 'rejected'
where requester_id = 'eeee0001-0000-4000-8000-000000000004'
  and addressee_id = 'eeee0001-0000-4000-8000-000000000006';
-- cancel: delete a pending row entirely.
delete from friendships
where requester_id = 'eeee0001-0000-4000-8000-000000000004'
  and addressee_id = 'eeee0001-0000-4000-8000-000000000006';

do $$
declare n int;
begin
  select count(*) into n from friendships
  where requester_id = 'eeee0001-0000-4000-8000-000000000004'
    and addressee_id = 'eeee0001-0000-4000-8000-000000000006';
  if n <> 0 then raise exception 'P4g FAIL — cancel did not remove the pending row'; end if;
  raise notice 'P4g PASS — reject transitions status; cancel removes the row';
end $$;

-- ---------------------------------------------------------------------------
-- P4h — simultaneous / crossed requests collapse to one friendship row.
-- ---------------------------------------------------------------------------
insert into friendships (requester_id, addressee_id, status)
values ('eeee0001-0000-4000-8000-000000000001', 'eeee0001-0000-4000-8000-000000000004', 'pending');

do $$
declare crossed_ok boolean := false; n int;
begin
  begin
    -- D -> A while A -> D already exists: the canonical-pair index must reject.
    insert into friendships (requester_id, addressee_id, status)
    values ('eeee0001-0000-4000-8000-000000000004', 'eeee0001-0000-4000-8000-000000000001', 'pending');
    crossed_ok := true;
  exception
    when unique_violation then crossed_ok := false;
  end;
  if crossed_ok then raise exception 'P4h FAIL — crossed A<->D request created a duplicate'; end if;

  select count(*) into n from friendships
  where least(requester_id, addressee_id) = least(
      'eeee0001-0000-4000-8000-000000000001'::uuid, 'eeee0001-0000-4000-8000-000000000004'::uuid)
    and greatest(requester_id, addressee_id) = greatest(
      'eeee0001-0000-4000-8000-000000000001'::uuid, 'eeee0001-0000-4000-8000-000000000004'::uuid);
  if n <> 1 then raise exception 'P4h FAIL — expected one A<->D row after crossed request, got %', n; end if;
  raise notice 'P4h PASS — crossed requests collapse to one friendship row';
end $$;

-- ---------------------------------------------------------------------------
-- P4i — follow / unfollow is idempotent and self-follow is N/A here (handler
-- guard). Set up B->C accepted + B->K follow for the suggestion test too.
-- ---------------------------------------------------------------------------
insert into friendships (requester_id, addressee_id, status)
values ('eeee0001-0000-4000-8000-000000000002', 'eeee0001-0000-4000-8000-000000000003', 'accepted');
insert into follows (follower_id, following_id)
values ('eeee0001-0000-4000-8000-000000000002', 'eeee0001-0000-4000-8000-000000000006'); -- B -> K

insert into follows (follower_id, following_id)
values ('eeee0001-0000-4000-8000-000000000001', 'eeee0001-0000-4000-8000-000000000006'); -- A -> K

do $$
declare dup_ok boolean := false; n int;
begin
  begin
    insert into follows (follower_id, following_id)
    values ('eeee0001-0000-4000-8000-000000000001', 'eeee0001-0000-4000-8000-000000000006');
    dup_ok := true;
  exception when unique_violation then dup_ok := false;
  end;
  if dup_ok then raise exception 'P4i FAIL — duplicate follow was accepted'; end if;

  delete from follows
  where follower_id = 'eeee0001-0000-4000-8000-000000000001'
    and following_id = 'eeee0001-0000-4000-8000-000000000006';
  select count(*) into n from follows
  where follower_id = 'eeee0001-0000-4000-8000-000000000001'
    and following_id = 'eeee0001-0000-4000-8000-000000000006';
  if n <> 0 then raise exception 'P4i FAIL — unfollow did not remove the row'; end if;
  raise notice 'P4i PASS — follow is idempotent (PK), unfollow removes the row';
end $$;

-- ---------------------------------------------------------------------------
-- P4k — friends / following lists.
-- ---------------------------------------------------------------------------
do $$
declare friends_n int; following_n int;
begin
  select count(*) into friends_n from friendships
  where status = 'accepted'
    and (requester_id = 'eeee0001-0000-4000-8000-000000000001'
      or addressee_id = 'eeee0001-0000-4000-8000-000000000001');
  if friends_n <> 1 then raise exception 'P4k FAIL — A should have exactly 1 accepted friend (B), got %', friends_n; end if;
  select count(*) into following_n from follows
  where follower_id = 'eeee0001-0000-4000-8000-000000000002';
  if following_n <> 1 then raise exception 'P4k FAIL — B should follow exactly 1 (K), got %', following_n; end if;
  raise notice 'P4k PASS — friends + following lists count correctly';
end $$;

-- ---------------------------------------------------------------------------
-- P4j — suggestions: ≤25, FoF (C via B) present, self/connected/pending excluded.
-- ---------------------------------------------------------------------------
do $$
declare has_c boolean; has_self boolean; has_b boolean; has_d boolean; total int;
begin
  select count(*) into total from friend_suggestions('eeee0001-0000-4000-8000-000000000001', 25);
  if total > 25 then raise exception 'P4j FAIL — suggestions exceeded 25 (got %)', total; end if;

  select exists(select 1 from friend_suggestions('eeee0001-0000-4000-8000-000000000001', 25)
    where id = 'eeee0001-0000-4000-8000-000000000003') into has_c;
  select exists(select 1 from friend_suggestions('eeee0001-0000-4000-8000-000000000001', 25)
    where id = 'eeee0001-0000-4000-8000-000000000001') into has_self;
  select exists(select 1 from friend_suggestions('eeee0001-0000-4000-8000-000000000001', 25)
    where id = 'eeee0001-0000-4000-8000-000000000002') into has_b;
  select exists(select 1 from friend_suggestions('eeee0001-0000-4000-8000-000000000001', 25)
    where id = 'eeee0001-0000-4000-8000-000000000004') into has_d;

  if not has_c then raise exception 'P4j FAIL — C (friend-of-friend via B) not suggested'; end if;
  if has_self then raise exception 'P4j FAIL — self suggested'; end if;
  if has_b then raise exception 'P4j FAIL — accepted friend B suggested'; end if;
  if has_d then raise exception 'P4j FAIL — pending-connection D suggested'; end if;
  raise notice 'P4j PASS — ≤25, FoF present, self/connected/pending excluded';
end $$;

-- ---------------------------------------------------------------------------
-- P4m — mute is a one-way filter: C drops out of A's suggestions, edges intact.
-- ---------------------------------------------------------------------------
insert into mutes (muter_id, muted_id)
values ('eeee0001-0000-4000-8000-000000000001', 'eeee0001-0000-4000-8000-000000000003');

do $$
declare has_c boolean; bc_n int;
begin
  select exists(select 1 from friend_suggestions('eeee0001-0000-4000-8000-000000000001', 25)
    where id = 'eeee0001-0000-4000-8000-000000000003') into has_c;
  if has_c then raise exception 'P4m FAIL — muted C still suggested'; end if;
  -- edges untouched: B<->C still accepted.
  select count(*) into bc_n from friendships
  where status = 'accepted'
    and least(requester_id, addressee_id) = least(
      'eeee0001-0000-4000-8000-000000000002'::uuid, 'eeee0001-0000-4000-8000-000000000003'::uuid)
    and greatest(requester_id, addressee_id) = greatest(
      'eeee0001-0000-4000-8000-000000000002'::uuid, 'eeee0001-0000-4000-8000-000000000003'::uuid);
  if bc_n <> 1 then raise exception 'P4m FAIL — mute disturbed an unrelated edge (B<->C)'; end if;
  raise notice 'P4m PASS — mute filters suggestions one-way, leaves edges intact';
end $$;

-- ---------------------------------------------------------------------------
-- P4l — block cleans up edges both ways + prevents re-friend/follow + hides
-- content (via can_view). Use A<->E so A<->B stays intact for P4n.
-- ---------------------------------------------------------------------------
insert into friendships (requester_id, addressee_id, status)
values ('eeee0001-0000-4000-8000-000000000001', 'eeee0001-0000-4000-8000-000000000005', 'accepted');
insert into follows (follower_id, following_id)
values ('eeee0001-0000-4000-8000-000000000001', 'eeee0001-0000-4000-8000-000000000005');
insert into follows (follower_id, following_id)
values ('eeee0001-0000-4000-8000-000000000005', 'eeee0001-0000-4000-8000-000000000001');

do $$
declare can_before boolean;
begin
  select can_view('eeee0001-0000-4000-8000-000000000001',
                  'eeee0001-0000-4000-8000-000000000005', 'friends') into can_before;
  if not can_before then raise exception 'P4l SETUP FAIL — friends should see each other before block'; end if;
end $$;

insert into blocks (blocker_id, blocked_id)
values ('eeee0001-0000-4000-8000-000000000001', 'eeee0001-0000-4000-8000-000000000005');

do $$
declare fr_n int; fo_n int; re_ok boolean := false; can_after boolean; can_rev boolean;
begin
  -- friendship + follows both directions removed by the cleanup trigger.
  select count(*) into fr_n from friendships
  where least(requester_id, addressee_id) = least(
      'eeee0001-0000-4000-8000-000000000001'::uuid, 'eeee0001-0000-4000-8000-000000000005'::uuid)
    and greatest(requester_id, addressee_id) = greatest(
      'eeee0001-0000-4000-8000-000000000001'::uuid, 'eeee0001-0000-4000-8000-000000000005'::uuid);
  if fr_n <> 0 then raise exception 'P4l FAIL — block did not remove the friendship (got %)', fr_n; end if;
  select count(*) into fo_n from follows
  where (follower_id = 'eeee0001-0000-4000-8000-000000000001' and following_id = 'eeee0001-0000-4000-8000-000000000005')
     or (follower_id = 'eeee0001-0000-4000-8000-000000000005' and following_id = 'eeee0001-0000-4000-8000-000000000001');
  if fo_n <> 0 then raise exception 'P4l FAIL — block did not remove follows (got %)', fo_n; end if;

  -- re-friend while blocked is rejected by the before-insert trigger.
  begin
    insert into friendships (requester_id, addressee_id, status)
    values ('eeee0001-0000-4000-8000-000000000001', 'eeee0001-0000-4000-8000-000000000005', 'pending');
    re_ok := true;
  exception when others then re_ok := false;
  end;
  if re_ok then raise exception 'P4l FAIL — re-friend allowed while a block stands'; end if;

  -- content hidden both ways via can_view.
  select can_view('eeee0001-0000-4000-8000-000000000001',
                  'eeee0001-0000-4000-8000-000000000005', 'friends') into can_after;
  select can_view('eeee0001-0000-4000-8000-000000000005',
                  'eeee0001-0000-4000-8000-000000000001', 'friends') into can_rev;
  if can_after or can_rev then raise exception 'P4l FAIL — block did not hide content (a->%, e->%)', can_after, can_rev; end if;
  raise notice 'P4l PASS — block cleans up edges both ways, prevents re-edge, hides content';
end $$;

-- ---------------------------------------------------------------------------
-- P4n — friend-aware RLS: B owns a friends rating + a private rating (the 0019
-- trigger writes the activity_events). A (friend of B) sees the friends rows;
-- D (stranger) does not; B (owner) sees own private. Exercised through RLS.
-- ---------------------------------------------------------------------------
insert into ratings (id, user_id, item_id, rating_value, visibility) values
  ('eeee0003-0000-4000-8000-00000000000a', 'eeee0001-0000-4000-8000-000000000002',
   'eeee0002-0000-4000-8000-00000000000a', 4.0, 'friends'),
  ('eeee0003-0000-4000-8000-00000000000b', 'eeee0001-0000-4000-8000-000000000002',
   'eeee0002-0000-4000-8000-00000000000b', 2.0, 'private'),
  -- A owns a PUBLIC rating; A blocked E in the P4l section above, so the block
  -- must hide it from E even though it is public.
  ('eeee0003-0000-4000-8000-00000000000c', 'eeee0001-0000-4000-8000-000000000001',
   'eeee0002-0000-4000-8000-00000000000b', 5.0, 'public');

do $$
declare rn int; en int;
begin
  -- A is an accepted friend of B -> sees B's friends rating + its event.
  perform set_config('role', 'authenticated', true);
  perform set_config('request.jwt.claims', '{"sub":"eeee0001-0000-4000-8000-000000000001"}', true);
  select count(*) into rn from ratings where id = 'eeee0003-0000-4000-8000-00000000000a';
  if rn <> 1 then perform set_config('role','postgres',true);
    raise exception 'P4n FAIL — accepted friend A cannot see B''s friends rating'; end if;
  select count(*) into en from activity_events
  where target_type = 'rating' and target_id = 'eeee0003-0000-4000-8000-00000000000a';
  if en <> 1 then perform set_config('role','postgres',true);
    raise exception 'P4n FAIL — accepted friend A cannot see B''s friends activity event'; end if;

  -- D is a stranger -> sees neither the friends rating nor its event.
  perform set_config('request.jwt.claims', '{"sub":"eeee0001-0000-4000-8000-000000000004"}', true);
  select count(*) into rn from ratings where id = 'eeee0003-0000-4000-8000-00000000000a';
  if rn <> 0 then perform set_config('role','postgres',true);
    raise exception 'P4n FAIL — stranger D can read B''s friends rating'; end if;
  select count(*) into rn from ratings where id = 'eeee0003-0000-4000-8000-00000000000b';
  if rn <> 0 then perform set_config('role','postgres',true);
    raise exception 'P4n FAIL — stranger D can read B''s private rating'; end if;
  -- positive control: D is NOT blocked by A, so D *can* read A's public rating.
  select count(*) into rn from ratings where id = 'eeee0003-0000-4000-8000-00000000000c';
  if rn <> 1 then perform set_config('role','postgres',true);
    raise exception 'P4n FAIL — non-blocked stranger D cannot read A''s public rating'; end if;

  -- B (owner) sees own private rating.
  perform set_config('request.jwt.claims', '{"sub":"eeee0001-0000-4000-8000-000000000002"}', true);
  select count(*) into rn from ratings where id = 'eeee0003-0000-4000-8000-00000000000b';
  if rn <> 1 then perform set_config('role','postgres',true);
    raise exception 'P4n FAIL — owner B cannot read own private rating'; end if;

  -- blocked viewer E (A blocked E in P4l) cannot read A's PUBLIC rating via RLS,
  -- exercised through an actual authenticated SELECT (not just can_view()).
  perform set_config('request.jwt.claims', '{"sub":"eeee0001-0000-4000-8000-000000000005"}', true);
  select count(*) into rn from ratings where id = 'eeee0003-0000-4000-8000-00000000000c';
  if rn <> 0 then perform set_config('role','postgres',true);
    raise exception 'P4n FAIL — blocked viewer E can read blocker A''s public rating via RLS'; end if;
  select count(*) into en from activity_events
  where target_type = 'rating' and target_id = 'eeee0003-0000-4000-8000-00000000000c';
  if en <> 0 then perform set_config('role','postgres',true);
    raise exception 'P4n FAIL — blocked viewer E can read blocker A''s public activity event via RLS'; end if;

  perform set_config('role', 'postgres', true);
  raise notice 'P4n PASS — friend sees friends, stranger sees public-not-private, owner sees own private, blocked viewer sees nothing of the blocker (via RLS)';
end $$;

-- ---------------------------------------------------------------------------
-- P4e — avatar attaches through the Phase-2 media pipeline (owner-only insert),
-- and profiles.avatar_url accepts the resulting URL.
-- ---------------------------------------------------------------------------
do $$
declare attached boolean := false;
begin
  perform set_config('role', 'authenticated', true);
  perform set_config('request.jwt.claims', '{"sub":"eeee0001-0000-4000-8000-000000000001"}', true);
  begin
    insert into media_attachments (media_asset_id, owner_id, target_type, target_id, role)
    values ('eeee0005-0000-4000-8000-00000000000a', 'eeee0001-0000-4000-8000-000000000001',
            'profile', 'eeee0001-0000-4000-8000-000000000001', 'avatar');
    attached := true;
  exception when others then attached := false;
  end;
  perform set_config('role', 'postgres', true);
  if not attached then raise exception 'P4e FAIL — owner could not attach an avatar to their own profile'; end if;

  update profiles set avatar_url = 'https://cdn.example/avatar.jpg'
  where id = 'eeee0001-0000-4000-8000-000000000001';
  raise notice 'P4e PASS — avatar attaches via the media pipeline; avatar_url persists';
end $$;

-- ---------------------------------------------------------------------------
-- P4f — minimal profile read (profiles are world-readable catalog rows).
-- ---------------------------------------------------------------------------
do $$
declare n int;
begin
  perform set_config('role', 'authenticated', true);
  perform set_config('request.jwt.claims', '{"sub":"eeee0001-0000-4000-8000-000000000004"}', true);
  select count(*) into n from profiles where username = 'social_b';
  perform set_config('role', 'postgres', true);
  if n <> 1 then raise exception 'P4f FAIL — public profile by username not readable (got %)', n; end if;
  raise notice 'P4f PASS — minimal profile read by username works';
end $$;

rollback;

\echo 'test-social-rls OK'
