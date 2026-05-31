-- Phase 2 ownership + visibility proofs. Backs ACCEPTANCE P2k, P2o, P2p, P2q.
--
-- Runs entirely inside a transaction that is ROLLED BACK at the end, so it
-- leaves no rows behind and does not perturb db:assert-seed counts. Run via
-- the same docker/psql idiom as the other assertion scripts (ON_ERROR_STOP=1).
--
-- Two kinds of check:
--   1. media_visible_to(...) called directly (it is SECURITY DEFINER, so no
--      role switching is needed) for the friends/public/private matrix.
--   2. media_attachments INSERT attempted under `set role authenticated` with a
--      JWT-claim sub, to exercise the tightened insert policy (cross-owner
--      attach must be rejected; owner attach must succeed).

begin;

-- ---------------------------------------------------------------------------
-- Fixtures (inserted as the superuser, bypassing RLS).
-- ---------------------------------------------------------------------------
insert into auth.users (
  id, instance_id, aud, role, email, encrypted_password,
  email_confirmed_at, created_at, updated_at,
  raw_app_meta_data, raw_user_meta_data, is_super_admin
) values
  ('cccc0001-0000-4000-8000-000000000001', '00000000-0000-0000-0000-000000000000',
   'authenticated', 'authenticated', 'mediatest_owner@legiblelife.dev',
   'x', now(), now(), now(), '{}'::jsonb, '{}'::jsonb, false),
  ('cccc0001-0000-4000-8000-000000000002', '00000000-0000-0000-0000-000000000000',
   'authenticated', 'authenticated', 'mediatest_friend@legiblelife.dev',
   'x', now(), now(), now(), '{}'::jsonb, '{}'::jsonb, false),
  ('cccc0001-0000-4000-8000-000000000003', '00000000-0000-0000-0000-000000000000',
   'authenticated', 'authenticated', 'mediatest_stranger@legiblelife.dev',
   'x', now(), now(), now(), '{}'::jsonb, '{}'::jsonb, false);

insert into profiles (id, username, display_name) values
  ('cccc0001-0000-4000-8000-000000000001', 'mediatest_owner', 'Owner'),
  ('cccc0001-0000-4000-8000-000000000002', 'mediatest_friend', 'Friend'),
  ('cccc0001-0000-4000-8000-000000000003', 'mediatest_stranger', 'Stranger');

-- Accepted friendship: owner <-> friend.
insert into friendships (requester_id, addressee_id, status) values
  ('cccc0001-0000-4000-8000-000000000001', 'cccc0001-0000-4000-8000-000000000002', 'accepted');

insert into items (id, category, title, source) values
  ('cccc0002-0000-4000-8000-00000000000a', 'movie', 'Media Test A', 'user_created'),
  ('cccc0002-0000-4000-8000-00000000000b', 'movie', 'Media Test B', 'user_created'),
  ('cccc0002-0000-4000-8000-00000000000c', 'movie', 'Media Test C', 'user_created');

-- Owner's ratings: friends-only, private, and a public control rating.
insert into ratings (id, user_id, item_id, rating_value, visibility) values
  ('cccc0003-0000-4000-8000-00000000000a', 'cccc0001-0000-4000-8000-000000000001',
   'cccc0002-0000-4000-8000-00000000000a', 4.0, 'friends'),
  ('cccc0003-0000-4000-8000-00000000000b', 'cccc0001-0000-4000-8000-000000000001',
   'cccc0002-0000-4000-8000-00000000000b', 4.0, 'private'),
  ('cccc0003-0000-4000-8000-00000000000c', 'cccc0001-0000-4000-8000-000000000001',
   'cccc0002-0000-4000-8000-00000000000c', 4.0, 'public');

-- Owner's public ranking (for the approved-public asset case).
insert into rankings (id, user_id, title, visibility) values
  ('cccc0004-0000-4000-8000-000000000001', 'cccc0001-0000-4000-8000-000000000001',
   'Media Test Public List', 'public');

-- Owner's media assets (all approved + exif-stripped).
insert into media_assets
  (id, owner_id, bucket, object_key, mime_type, byte_size, moderation_status, exif_stripped)
values
  ('cccc0005-0000-4000-8000-00000000000a', 'cccc0001-0000-4000-8000-000000000001',
   'media-originals-private', 'cccc0001-0000-4000-8000-000000000001/asset-friends.jpg',
   'image/jpeg', 1000, 'approved', true),
  ('cccc0005-0000-4000-8000-00000000000b', 'cccc0001-0000-4000-8000-000000000001',
   'media-originals-private', 'cccc0001-0000-4000-8000-000000000001/asset-private.jpg',
   'image/jpeg', 1000, 'approved', true),
  ('cccc0005-0000-4000-8000-00000000000c', 'cccc0001-0000-4000-8000-000000000001',
   'media-originals-private', 'cccc0001-0000-4000-8000-000000000001/asset-public.jpg',
   'image/jpeg', 1000, 'approved', true),
  ('cccc0005-0000-4000-8000-00000000000d', 'cccc0001-0000-4000-8000-000000000001',
   'media-originals-private', 'cccc0001-0000-4000-8000-000000000001/asset-control.jpg',
   'image/jpeg', 1000, 'approved', true);

-- Attach friends asset -> friends rating; private asset -> private rating;
-- public asset -> public ranking cover. (asset-control is left unattached for
-- the owner positive-control insert below.)
insert into media_attachments (id, media_asset_id, owner_id, target_type, target_id, role) values
  ('cccc0006-0000-4000-8000-000000000001', 'cccc0005-0000-4000-8000-00000000000a',
   'cccc0001-0000-4000-8000-000000000001', 'rating', 'cccc0003-0000-4000-8000-00000000000a', 'gallery'),
  ('cccc0006-0000-4000-8000-000000000002', 'cccc0005-0000-4000-8000-00000000000b',
   'cccc0001-0000-4000-8000-000000000001', 'rating', 'cccc0003-0000-4000-8000-00000000000b', 'gallery'),
  ('cccc0006-0000-4000-8000-000000000003', 'cccc0005-0000-4000-8000-00000000000c',
   'cccc0001-0000-4000-8000-000000000001', 'ranking', 'cccc0004-0000-4000-8000-000000000001', 'cover');

-- Renditions for the public asset (thumb/feed/detail) — proves the feed
-- rendition is resolvable as the default delivery size (P2p).
insert into media_renditions (media_asset_id, rendition, bucket, object_key, mime_type, width, height) values
  ('cccc0005-0000-4000-8000-00000000000c', 'thumb', 'media-public-renditions',
   'cccc0001-0000-4000-8000-000000000001/asset-public-thumb.jpg', 'image/jpeg', 256, 192),
  ('cccc0005-0000-4000-8000-00000000000c', 'feed', 'media-public-renditions',
   'cccc0001-0000-4000-8000-000000000001/asset-public-feed.jpg', 'image/jpeg', 1080, 810),
  ('cccc0005-0000-4000-8000-00000000000c', 'detail', 'media-public-renditions',
   'cccc0001-0000-4000-8000-000000000001/asset-public-detail.jpg', 'image/jpeg', 1600, 1200);

-- ---------------------------------------------------------------------------
-- media_visible_to matrix (P2o / P2p / P2q).
-- ---------------------------------------------------------------------------
do $$
declare
  owner_id    uuid := 'cccc0001-0000-4000-8000-000000000001';
  friend_id   uuid := 'cccc0001-0000-4000-8000-000000000002';
  stranger_id uuid := 'cccc0001-0000-4000-8000-000000000003';
  asset_friends uuid := 'cccc0005-0000-4000-8000-00000000000a';
  asset_private uuid := 'cccc0005-0000-4000-8000-00000000000b';
  asset_public  uuid := 'cccc0005-0000-4000-8000-00000000000c';
begin
  -- P2o — friends-only asset.
  if not media_visible_to(owner_id, asset_friends) then
    raise exception 'P2o FAIL — owner cannot see own friends-only media';
  end if;
  if not media_visible_to(friend_id, asset_friends) then
    raise exception 'P2o FAIL — accepted friend cannot see friends-only media';
  end if;
  if media_visible_to(stranger_id, asset_friends) then
    raise exception 'P2o FAIL — non-friend can see friends-only media';
  end if;
  raise notice 'P2o PASS — friends-only media visible to owner + accepted friend, hidden from non-friend';

  -- P2p — approved public asset.
  if not media_visible_to(owner_id, asset_public) then
    raise exception 'P2p FAIL — owner cannot see own public media';
  end if;
  if not media_visible_to(friend_id, asset_public) then
    raise exception 'P2p FAIL — friend cannot see public media';
  end if;
  if not media_visible_to(stranger_id, asset_public) then
    raise exception 'P2p FAIL — approved public media not visible to all viewers';
  end if;
  if not exists (
    select 1 from media_renditions
    where media_asset_id = asset_public and rendition = 'feed'
  ) then
    raise exception 'P2p FAIL — feed rendition not recorded for public asset';
  end if;
  raise notice 'P2p PASS — approved public media visible to all + feed rendition resolvable';

  -- P2q — private asset.
  if not media_visible_to(owner_id, asset_private) then
    raise exception 'P2q FAIL — owner cannot see own private media';
  end if;
  if media_visible_to(friend_id, asset_private) then
    raise exception 'P2q FAIL — friend can see private media';
  end if;
  if media_visible_to(stranger_id, asset_private) then
    raise exception 'P2q FAIL — stranger can see private media';
  end if;
  raise notice 'P2q PASS — private media visible to owner only';
end $$;

-- ---------------------------------------------------------------------------
-- P2k — ownership-enforced attach, exercised through RLS as `authenticated`.
-- ---------------------------------------------------------------------------

-- Negative: a stranger attempts to attach the owner's asset. Must be rejected.
do $$
declare
  inserted boolean := false;
begin
  perform set_config('role', 'authenticated', true);
  perform set_config('request.jwt.claims', '{"sub":"cccc0001-0000-4000-8000-000000000003"}', true);
  begin
    insert into media_attachments (media_asset_id, owner_id, target_type, target_id, role)
    values (
      'cccc0005-0000-4000-8000-00000000000a',           -- asset owned by OWNER
      'cccc0001-0000-4000-8000-000000000003',           -- stranger claims ownership
      'rating', 'cccc0003-0000-4000-8000-00000000000a', 'inline'
    );
    inserted := true;
  exception
    when others then
      inserted := false; -- expected: RLS insert policy rejects cross-owner attach
  end;
  perform set_config('role', 'postgres', true);
  if inserted then
    raise exception 'P2k FAIL — stranger attached an asset they do not own';
  end if;
  raise notice 'P2k PASS — cross-owner attach rejected by RLS insert policy';
end $$;

-- Positive control: the owner attaches their own (unattached) asset. Must
-- succeed — proving the rejection above is RLS, not a missing table grant.
do $$
declare
  inserted boolean := false;
begin
  perform set_config('role', 'authenticated', true);
  perform set_config('request.jwt.claims', '{"sub":"cccc0001-0000-4000-8000-000000000001"}', true);
  begin
    insert into media_attachments (media_asset_id, owner_id, target_type, target_id, role)
    values (
      'cccc0005-0000-4000-8000-00000000000d',           -- asset owned by OWNER
      'cccc0001-0000-4000-8000-000000000001',           -- owner
      'rating', 'cccc0003-0000-4000-8000-00000000000c', 'gallery'
    );
    inserted := true;
  exception
    when others then
      inserted := false;
  end;
  perform set_config('role', 'postgres', true);
  if not inserted then
    raise exception 'P2k FAIL — owner could not attach own asset (grants/RLS misconfigured)';
  end if;
  raise notice 'P2k PASS (control) — owner can attach own asset';
end $$;

-- ---------------------------------------------------------------------------
-- P2l — attachments are owner-only for update + delete (RLS), and the row is
-- protected from a non-owner. RLS filters non-owner rows out, so a stranger's
-- UPDATE/DELETE affects 0 rows (rather than raising).
-- ---------------------------------------------------------------------------
do $$
declare
  affected int;
  attachment uuid := 'cccc0006-0000-4000-8000-000000000001'; -- owned by OWNER
begin
  -- Stranger: update must touch 0 rows.
  perform set_config('role', 'authenticated', true);
  perform set_config('request.jwt.claims', '{"sub":"cccc0001-0000-4000-8000-000000000003"}', true);
  update media_attachments set sort_order = 99 where id = attachment;
  get diagnostics affected = row_count;
  if affected <> 0 then
    perform set_config('role', 'postgres', true);
    raise exception 'P2l FAIL — non-owner updated an attachment (% rows)', affected;
  end if;

  -- Stranger: delete must touch 0 rows.
  delete from media_attachments where id = attachment;
  get diagnostics affected = row_count;
  if affected <> 0 then
    perform set_config('role', 'postgres', true);
    raise exception 'P2l FAIL — non-owner deleted an attachment (% rows)', affected;
  end if;

  -- Owner control: update must touch exactly 1 row (proves RLS, not a missing row).
  perform set_config('request.jwt.claims', '{"sub":"cccc0001-0000-4000-8000-000000000001"}', true);
  update media_attachments set sort_order = 1 where id = attachment;
  get diagnostics affected = row_count;
  perform set_config('role', 'postgres', true);
  if affected <> 1 then
    raise exception 'P2l FAIL — owner could not update own attachment (% rows)', affected;
  end if;

  raise notice 'P2l PASS — attachments are owner-only for update/delete (RLS)';
end $$;

-- ---------------------------------------------------------------------------
-- Moderation gate: a flagged/rejected asset is invisible to non-owners on every
-- target type (SPEC media_visible_to contract), while the owner still sees it.
-- ---------------------------------------------------------------------------
do $$
declare
  owner_id      uuid := 'cccc0001-0000-4000-8000-000000000001';
  friend_id     uuid := 'cccc0001-0000-4000-8000-000000000002';
  asset_friends uuid := 'cccc0005-0000-4000-8000-00000000000a'; -- attached to a friends rating
begin
  update media_assets set moderation_status = 'flagged' where id = asset_friends;
  if media_visible_to(friend_id, asset_friends) then
    raise exception 'P2o FAIL — flagged friends-only asset is visible to a friend';
  end if;
  if not media_visible_to(owner_id, asset_friends) then
    raise exception 'P2o FAIL — owner cannot see own flagged asset';
  end if;

  update media_assets set moderation_status = 'rejected' where id = asset_friends;
  if media_visible_to(friend_id, asset_friends) then
    raise exception 'P2o FAIL — rejected friends-only asset is visible to a friend';
  end if;

  raise notice 'P2o PASS — flagged/rejected media hidden from non-owners (moderation gate)';
end $$;

rollback;

\echo 'test-media-rls OK'
