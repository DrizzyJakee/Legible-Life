-- Phase 3 rating write-path + visibility proofs. Backs ACCEPTANCE P3a, P3f,
-- P3g, P3h, P3k, P3l, P3n.
--
-- Runs entirely inside a transaction that is ROLLED BACK at the end, so it
-- leaves no rows behind and does not perturb db:assert-seed counts. Run via the
-- same docker/psql idiom as the other assertion scripts (ON_ERROR_STOP=1).
--
-- Ratings are inserted as the superuser (RLS bypassed) so the AFTER trigger on
-- ratings (migration 0019) fires and we can observe the activity_events +
-- item_stats/user_stats it maintains. The visibility (P3n) and attach-ownership
-- (P3f) checks switch to `set role authenticated` + a jwt-claim sub to exercise
-- the baseline RLS and the Phase-2 media_attachments insert policy.

begin;

-- ---------------------------------------------------------------------------
-- Fixtures (inserted as superuser, bypassing RLS).
-- ---------------------------------------------------------------------------
insert into auth.users (
  id, instance_id, aud, role, email, encrypted_password,
  email_confirmed_at, created_at, updated_at,
  raw_app_meta_data, raw_user_meta_data, is_super_admin
) values
  ('dddd0001-0000-4000-8000-000000000001', '00000000-0000-0000-0000-000000000000',
   'authenticated', 'authenticated', 'ratetest_owner@legiblelife.dev',
   'x', now(), now(), now(), '{}'::jsonb, '{}'::jsonb, false),
  ('dddd0001-0000-4000-8000-000000000002', '00000000-0000-0000-0000-000000000000',
   'authenticated', 'authenticated', 'ratetest_friend@legiblelife.dev',
   'x', now(), now(), now(), '{}'::jsonb, '{}'::jsonb, false),
  ('dddd0001-0000-4000-8000-000000000003', '00000000-0000-0000-0000-000000000000',
   'authenticated', 'authenticated', 'ratetest_stranger@legiblelife.dev',
   'x', now(), now(), now(), '{}'::jsonb, '{}'::jsonb, false);

insert into profiles (id, username, display_name) values
  ('dddd0001-0000-4000-8000-000000000001', 'ratetest_owner', 'Owner'),
  ('dddd0001-0000-4000-8000-000000000002', 'ratetest_friend', 'Friend'),
  ('dddd0001-0000-4000-8000-000000000003', 'ratetest_stranger', 'Stranger');

insert into friendships (requester_id, addressee_id, status) values
  ('dddd0001-0000-4000-8000-000000000001', 'dddd0001-0000-4000-8000-000000000002', 'accepted');

insert into items (id, category, title, subtitle, source) values
  ('dddd0002-0000-4000-8000-00000000000a', 'movie', 'Ratings Test Alpha',
   'Phase 3 Sample Movie', 'user_created'),
  ('dddd0002-0000-4000-8000-00000000000b', 'book', 'Ratings Test Beta',
   'A Phase 3 Sample Book', 'user_created'),
  ('dddd0002-0000-4000-8000-00000000000c', 'book', 'Ratings Test Gamma',
   'Phase 3 Sample Two', 'user_created');

insert into media_assets
  (id, owner_id, bucket, object_key, mime_type, byte_size, moderation_status, exif_stripped)
values
  ('dddd0005-0000-4000-8000-00000000000a', 'dddd0001-0000-4000-8000-000000000001',
   'media-originals-private', 'dddd0001-0000-4000-8000-000000000001/rate-photo.jpg',
   'image/jpeg', 1000, 'approved', true);

insert into tags (id, name, category) values
  ('dddd0007-0000-4000-8000-000000000001', 'phase3_cozy', null),
  ('dddd0007-0000-4000-8000-000000000002', 'phase3_rewatch', null);

-- ---------------------------------------------------------------------------
-- P3a — minimal item search matches by title AND subtitle (trigram-backed).
-- ---------------------------------------------------------------------------
do $$
declare
  n int;
begin
  select count(*) into n from items
  where title ilike '%alpha%' or subtitle ilike '%alpha%';
  if n < 1 then
    raise exception 'P3a FAIL — partial-title search did not find the seeded item';
  end if;

  select count(*) into n from items
  where title ilike '%sample movie%' or subtitle ilike '%sample movie%';
  if n < 1 then
    raise exception 'P3a FAIL — subtitle-substring search did not find the seeded item';
  end if;

  select count(*) into n from items
  where title ilike '%zzqqxx-no-such%' or subtitle ilike '%zzqqxx-no-such%';
  if n <> 0 then
    raise exception 'P3a FAIL — nonsense query returned % rows', n;
  end if;
  raise notice 'P3a PASS — search matches by title + subtitle, empty for non-match';
end $$;

-- ---------------------------------------------------------------------------
-- P3h / P3l — a new rating creates exactly one activity_events row + stats.
-- ---------------------------------------------------------------------------
insert into ratings (id, user_id, item_id, rating_value, visibility) values
  ('dddd0003-0000-4000-8000-00000000000a', 'dddd0001-0000-4000-8000-000000000001',
   'dddd0002-0000-4000-8000-00000000000a', 4.0, 'friends');

do $$
declare
  n int;
  v text;
  vis text;
  cnt int;
  avg_v numeric;
begin
  select count(*) into n from activity_events
  where target_type = 'rating' and target_id = 'dddd0003-0000-4000-8000-00000000000a';
  if n <> 1 then
    raise exception 'P3h FAIL — expected exactly 1 activity_event for new rating, got %', n;
  end if;
  select verb, visibility into v, vis from activity_events
  where target_type = 'rating' and target_id = 'dddd0003-0000-4000-8000-00000000000a';
  if v <> 'rated' then
    raise exception 'P3h FAIL — expected verb rated for a review-less rating, got %', v;
  end if;
  if vis <> 'friends' then
    raise exception 'P3h FAIL — event visibility % does not match rating visibility friends', vis;
  end if;

  select rating_count, rating_avg into cnt, avg_v from item_stats
  where item_id = 'dddd0002-0000-4000-8000-00000000000a';
  if cnt <> 1 or avg_v <> 4.00 then
    raise exception 'P3l FAIL — item_stats after first rating: count=%, avg=%', cnt, avg_v;
  end if;
  select rating_count into cnt from user_stats
  where user_id = 'dddd0001-0000-4000-8000-000000000001';
  if cnt <> 1 then
    raise exception 'P3l FAIL — user_stats.rating_count after first rating: %', cnt;
  end if;
  raise notice 'P3h/P3l PASS — one rated event + stats after first rating';
end $$;

-- ---------------------------------------------------------------------------
-- P3h — adding a review flips the verb on the SAME event (no second row).
-- ---------------------------------------------------------------------------
update ratings set review_text = 'Great on first watch.', updated_at = now()
where id = 'dddd0003-0000-4000-8000-00000000000a';

do $$
declare
  n int;
  v text;
  rev int;
begin
  select count(*) into n from activity_events
  where target_type = 'rating' and target_id = 'dddd0003-0000-4000-8000-00000000000a';
  if n <> 1 then
    raise exception 'P3h FAIL — adding a review created a second event (got %)', n;
  end if;
  select verb into v from activity_events
  where target_type = 'rating' and target_id = 'dddd0003-0000-4000-8000-00000000000a';
  if v <> 'reviewed' then
    raise exception 'P3h FAIL — verb did not flip to reviewed (got %)', v;
  end if;
  select review_count into rev from item_stats
  where item_id = 'dddd0002-0000-4000-8000-00000000000a';
  if rev <> 1 then
    raise exception 'P3l FAIL — item_stats.review_count after review: %', rev;
  end if;
  select review_count into rev from user_stats
  where user_id = 'dddd0001-0000-4000-8000-000000000001';
  if rev <> 1 then
    raise exception 'P3l FAIL — user_stats.review_count after review: %', rev;
  end if;
  raise notice 'P3h/P3l PASS — review flips verb to reviewed on the one event';
end $$;

-- ---------------------------------------------------------------------------
-- P3g — re-rating via upsert updates the one row; count unchanged, avg recomputed.
-- ---------------------------------------------------------------------------
insert into ratings (user_id, item_id, rating_value, review_text, visibility)
values ('dddd0001-0000-4000-8000-000000000001', 'dddd0002-0000-4000-8000-00000000000a',
        5.0, 'Great on first watch.', 'friends')
on conflict (user_id, item_id) do update
  set rating_value = excluded.rating_value, updated_at = now();

do $$
declare
  cnt int;
  avg_v numeric;
  ev int;
begin
  select count(*) into cnt from ratings
  where user_id = 'dddd0001-0000-4000-8000-000000000001'
    and item_id = 'dddd0002-0000-4000-8000-00000000000a';
  if cnt <> 1 then
    raise exception 'P3g FAIL — re-rate created a duplicate rating row (got %)', cnt;
  end if;
  select rating_count, rating_avg into cnt, avg_v from item_stats
  where item_id = 'dddd0002-0000-4000-8000-00000000000a';
  if cnt <> 1 then
    raise exception 'P3g FAIL — item_stats.rating_count changed on re-rate (got %)', cnt;
  end if;
  if avg_v <> 5.00 then
    raise exception 'P3g FAIL — item_stats.rating_avg not recomputed on re-rate (got %)', avg_v;
  end if;
  select count(*) into ev from activity_events
  where target_type = 'rating' and target_id = 'dddd0003-0000-4000-8000-00000000000a';
  if ev <> 1 then
    raise exception 'P3g FAIL — re-rate changed the activity_event count (got %)', ev;
  end if;
  raise notice 'P3g PASS — re-rate upserts one row, count unchanged, avg recomputed to 5.00';
end $$;

-- ---------------------------------------------------------------------------
-- Owner's other ratings: a public reviewed rating (rB) and a private rating
-- (rPriv) — used by the tag, visibility, and delete-to-zero blocks below.
-- ---------------------------------------------------------------------------
insert into ratings (id, user_id, item_id, rating_value, review_text, visibility) values
  ('dddd0003-0000-4000-8000-00000000000b', 'dddd0001-0000-4000-8000-000000000001',
   'dddd0002-0000-4000-8000-00000000000b', 4.5, 'Loved it.', 'public'),
  ('dddd0003-0000-4000-8000-00000000000c', 'dddd0001-0000-4000-8000-000000000001',
   'dddd0002-0000-4000-8000-00000000000c', 2.0, null, 'private');

do $$
declare
  cnt int;
  avg_v numeric;
  rev int;
begin
  select rating_count, rating_avg into cnt, avg_v from item_stats
  where item_id = 'dddd0002-0000-4000-8000-00000000000b';
  if cnt <> 1 or avg_v <> 4.50 then
    raise exception 'P3l FAIL — item_stats for rB: count=%, avg=%', cnt, avg_v;
  end if;
  select rating_count, review_count into cnt, rev from user_stats
  where user_id = 'dddd0001-0000-4000-8000-000000000001';
  if cnt <> 3 or rev <> 2 then
    raise exception 'P3l FAIL — owner user_stats after 3 ratings (2 reviewed): count=%, reviews=%', cnt, rev;
  end if;
  raise notice 'P3l PASS — owner has 3 ratings / 2 reviews; per-item avg correct';
end $$;

-- ---------------------------------------------------------------------------
-- A friend also rates itemA -> item_stats aggregates across users (avg 4.0).
-- ---------------------------------------------------------------------------
insert into ratings (id, user_id, item_id, rating_value, visibility) values
  ('dddd0003-0000-4000-8000-00000000000d', 'dddd0001-0000-4000-8000-000000000002',
   'dddd0002-0000-4000-8000-00000000000a', 3.0, 'public');

do $$
declare
  cnt int;
  avg_v numeric;
begin
  select rating_count, rating_avg into cnt, avg_v from item_stats
  where item_id = 'dddd0002-0000-4000-8000-00000000000a';
  if cnt <> 2 or avg_v <> 4.00 then
    raise exception 'P3l FAIL — itemA after 2 ratings (5.0 + 3.0): count=%, avg=%', cnt, avg_v;
  end if;
  raise notice 'P3l PASS — item_stats aggregates across users (count 2, avg 4.00)';
end $$;

-- ---------------------------------------------------------------------------
-- P3h / P3l — deleting a rating removes its event and decrements stats.
-- ---------------------------------------------------------------------------
delete from ratings where id = 'dddd0003-0000-4000-8000-00000000000d';

do $$
declare
  cnt int;
  avg_v numeric;
  ev int;
begin
  select count(*) into ev from activity_events
  where target_type = 'rating' and target_id = 'dddd0003-0000-4000-8000-00000000000d';
  if ev <> 0 then
    raise exception 'P3h FAIL — deleting a rating left its activity_event behind';
  end if;
  select rating_count, rating_avg into cnt, avg_v from item_stats
  where item_id = 'dddd0002-0000-4000-8000-00000000000a';
  if cnt <> 1 or avg_v <> 5.00 then
    raise exception 'P3l FAIL — itemA after delete: count=%, avg=%', cnt, avg_v;
  end if;
  raise notice 'P3h/P3l PASS — delete removes the event and recomputes stats';
end $$;

-- ---------------------------------------------------------------------------
-- P3k — rating tags de-dup (PK) and reuse a tag across ratings.
-- ---------------------------------------------------------------------------
insert into rating_tags (rating_id, tag_id) values
  ('dddd0003-0000-4000-8000-00000000000a', 'dddd0007-0000-4000-8000-000000000001');

do $$
declare
  dup_ok boolean := false;
  n int;
begin
  begin
    insert into rating_tags (rating_id, tag_id) values
      ('dddd0003-0000-4000-8000-00000000000a', 'dddd0007-0000-4000-8000-000000000001');
    dup_ok := true;
  exception
    when unique_violation then dup_ok := false;
  end;
  if dup_ok then
    raise exception 'P3k FAIL — duplicate (rating_id, tag_id) was accepted';
  end if;

  -- Reuse the same tag on a different rating (shared tags row).
  insert into rating_tags (rating_id, tag_id) values
    ('dddd0003-0000-4000-8000-00000000000b', 'dddd0007-0000-4000-8000-000000000001');
  select count(*) into n from rating_tags where tag_id = 'dddd0007-0000-4000-8000-000000000001';
  if n <> 2 then
    raise exception 'P3k FAIL — tag not reusable across ratings (got % rows)', n;
  end if;
  raise notice 'P3k PASS — rating tags de-dup via PK and reuse across ratings';
end $$;

-- ---------------------------------------------------------------------------
-- P3f — gallery photo attach is ownership-enforced (Phase-2 insert policy),
-- exercised through RLS as `authenticated`.
-- ---------------------------------------------------------------------------
do $$
declare
  inserted boolean := false;
begin
  -- Owner attaches their own asset to their rating -> succeeds.
  perform set_config('role', 'authenticated', true);
  perform set_config('request.jwt.claims', '{"sub":"dddd0001-0000-4000-8000-000000000001"}', true);
  begin
    insert into media_attachments (media_asset_id, owner_id, target_type, target_id, role)
    values ('dddd0005-0000-4000-8000-00000000000a', 'dddd0001-0000-4000-8000-000000000001',
            'rating', 'dddd0003-0000-4000-8000-00000000000a', 'gallery');
    inserted := true;
  exception
    when others then inserted := false;
  end;
  perform set_config('role', 'postgres', true);
  if not inserted then
    raise exception 'P3f FAIL — owner could not attach own photo to own rating';
  end if;

  -- Stranger attempts to attach the owner's asset -> rejected.
  perform set_config('role', 'authenticated', true);
  perform set_config('request.jwt.claims', '{"sub":"dddd0001-0000-4000-8000-000000000003"}', true);
  inserted := false;
  begin
    insert into media_attachments (media_asset_id, owner_id, target_type, target_id, role)
    values ('dddd0005-0000-4000-8000-00000000000a', 'dddd0001-0000-4000-8000-000000000003',
            'rating', 'dddd0003-0000-4000-8000-00000000000a', 'gallery');
    inserted := true;
  exception
    when others then inserted := false;
  end;
  perform set_config('role', 'postgres', true);
  if inserted then
    raise exception 'P3f FAIL — stranger attached a photo they do not own';
  end if;
  raise notice 'P3f PASS — gallery attach is owner-only (cross-owner rejected by RLS)';
end $$;

-- ---------------------------------------------------------------------------
-- P3n — baseline visibility: a stranger reads public but not friends/private
-- ratings + their activity events.
-- ---------------------------------------------------------------------------
do $$
declare
  n int;
begin
  perform set_config('role', 'authenticated', true);
  perform set_config('request.jwt.claims', '{"sub":"dddd0001-0000-4000-8000-000000000003"}', true);

  -- friends rating (rA) — hidden from a non-friend stranger.
  select count(*) into n from ratings where id = 'dddd0003-0000-4000-8000-00000000000a';
  if n <> 0 then
    perform set_config('role', 'postgres', true);
    raise exception 'P3n FAIL — stranger can read a friends-only rating';
  end if;
  -- private rating (rPriv) — hidden.
  select count(*) into n from ratings where id = 'dddd0003-0000-4000-8000-00000000000c';
  if n <> 0 then
    perform set_config('role', 'postgres', true);
    raise exception 'P3n FAIL — stranger can read a private rating';
  end if;
  -- public rating (rB) — visible.
  select count(*) into n from ratings where id = 'dddd0003-0000-4000-8000-00000000000b';
  if n <> 1 then
    perform set_config('role', 'postgres', true);
    raise exception 'P3n FAIL — stranger cannot read a public rating (got %)', n;
  end if;

  -- friends event — hidden; public event — visible.
  select count(*) into n from activity_events
  where target_type = 'rating' and target_id = 'dddd0003-0000-4000-8000-00000000000a';
  if n <> 0 then
    perform set_config('role', 'postgres', true);
    raise exception 'P3n FAIL — stranger can read a friends-only activity event';
  end if;
  select count(*) into n from activity_events
  where target_type = 'rating' and target_id = 'dddd0003-0000-4000-8000-00000000000b';
  if n <> 1 then
    perform set_config('role', 'postgres', true);
    raise exception 'P3n FAIL — stranger cannot read a public activity event (got %)', n;
  end if;

  perform set_config('role', 'postgres', true);
  raise notice 'P3n PASS — baseline RLS: public visible, friends/private hidden from non-owner';
end $$;

-- ---------------------------------------------------------------------------
-- P3l — deleting the last rating for an item zeroes its stats (avg NULL).
-- ---------------------------------------------------------------------------
delete from ratings where id = 'dddd0003-0000-4000-8000-00000000000c';

do $$
declare
  cnt int;
  avg_v numeric;
  ev int;
  ucnt int;
begin
  select rating_count, rating_avg into cnt, avg_v from item_stats
  where item_id = 'dddd0002-0000-4000-8000-00000000000c';
  if cnt <> 0 or avg_v is not null then
    raise exception 'P3l FAIL — itemC stats after deleting its only rating: count=%, avg=%', cnt, avg_v;
  end if;
  select count(*) into ev from activity_events
  where target_type = 'rating' and target_id = 'dddd0003-0000-4000-8000-00000000000c';
  if ev <> 0 then
    raise exception 'P3h FAIL — deleting the rating left its event behind';
  end if;
  select rating_count into ucnt from user_stats
  where user_id = 'dddd0001-0000-4000-8000-000000000001';
  if ucnt <> 2 then
    raise exception 'P3l FAIL — owner user_stats.rating_count after delete: % (expected 2)', ucnt;
  end if;
  raise notice 'P3l PASS — last-rating delete zeroes item stats and decrements user stats';
end $$;

rollback;

\echo 'test-ratings-rls OK'
