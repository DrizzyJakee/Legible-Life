-- Phase 5 FYP scoring proofs. Backs ACCEPTANCE P5d (formula ordering + the
-- per-term breakdown sums to total) and P5u (flag-off recency fallback). Runs
-- inside a transaction that is ROLLED BACK.
--
-- Fixture: viewer V; AuthorH posts a HIGH-signal public movie rating (shared
-- taste with V + matching top category + engagement) dated 4 days ago; AuthorL
-- posts a LOW-signal public book rating (no overlap, no engagement) dated 1 day
-- ago (i.e. NEWER). With the flag ON, H outranks L by score despite being older;
-- with the flag OFF, L comes first by recency. Timestamps are now()-relative so
-- the 30-day window holds regardless of the container clock.

begin;

insert into auth.users (id, instance_id, aud, role, email, encrypted_password,
  email_confirmed_at, created_at, updated_at, raw_app_meta_data, raw_user_meta_data, is_super_admin)
select u, '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated',
  'fyp_' || u::text || '@legiblelife.dev', 'x', now(), now(), now(), '{}'::jsonb, '{}'::jsonb, false
from (values
  ('11110001-0000-4000-8000-000000000001'::uuid),
  ('11110001-0000-4000-8000-000000000002'::uuid),
  ('11110001-0000-4000-8000-000000000003'::uuid),
  ('11110001-0000-4000-8000-000000000004'::uuid),
  ('11110001-0000-4000-8000-000000000005'::uuid),
  ('11110001-0000-4000-8000-000000000006'::uuid)
) as t(u);

insert into profiles (id, username, display_name) values
  ('11110001-0000-4000-8000-000000000001', 'fyp_v', 'Viewer'),
  ('11110001-0000-4000-8000-000000000002', 'fyp_h', 'Author High'),
  ('11110001-0000-4000-8000-000000000003', 'fyp_l', 'Author Low'),
  ('11110001-0000-4000-8000-000000000004', 'fyp_u1', 'U One'),
  ('11110001-0000-4000-8000-000000000005', 'fyp_u2', 'U Two'),
  ('11110001-0000-4000-8000-000000000006', 'fyp_u3', 'U Three');

-- 5 shared movies (S1..S5) + the high post movie (HM) + the low post book (LB).
insert into items (id, category, title, source) values
  ('11110002-0000-4000-8000-0000000000a1', 'movie', 'Shared 1', 'user_created'),
  ('11110002-0000-4000-8000-0000000000a2', 'movie', 'Shared 2', 'user_created'),
  ('11110002-0000-4000-8000-0000000000a3', 'movie', 'Shared 3', 'user_created'),
  ('11110002-0000-4000-8000-0000000000a4', 'movie', 'Shared 4', 'user_created'),
  ('11110002-0000-4000-8000-0000000000a5', 'movie', 'Shared 5', 'user_created'),
  ('11110002-0000-4000-8000-0000000000af', 'movie', 'High Movie', 'user_created'),
  ('11110002-0000-4000-8000-0000000000bf', 'book', 'Low Book', 'user_created');

-- V rates the 5 shared movies (private — only needs to exist for interest_match
-- [V's movie count] + taste_similarity [shared items]).
insert into ratings (user_id, item_id, rating_value, visibility)
select '11110001-0000-4000-8000-000000000001', i, 4.0, 'private'
from (values
  ('11110002-0000-4000-8000-0000000000a1'::uuid),
  ('11110002-0000-4000-8000-0000000000a2'::uuid),
  ('11110002-0000-4000-8000-0000000000a3'::uuid),
  ('11110002-0000-4000-8000-0000000000a4'::uuid),
  ('11110002-0000-4000-8000-0000000000a5'::uuid)
) as t(i);

-- AuthorH rates the same 5 shared movies (private) → taste_similarity with V = 1.
insert into ratings (user_id, item_id, rating_value, visibility)
select '11110001-0000-4000-8000-000000000002', i, 4.5, 'private'
from (values
  ('11110002-0000-4000-8000-0000000000a1'::uuid),
  ('11110002-0000-4000-8000-0000000000a2'::uuid),
  ('11110002-0000-4000-8000-0000000000a3'::uuid),
  ('11110002-0000-4000-8000-0000000000a4'::uuid),
  ('11110002-0000-4000-8000-0000000000a5'::uuid)
) as t(i);

-- The FYP posts: AuthorH/HM public (high), AuthorL/LB public (low).
insert into ratings (id, user_id, item_id, rating_value, visibility) values
  ('11110003-0000-4000-8000-0000000000f1', '11110001-0000-4000-8000-000000000002',
   '11110002-0000-4000-8000-0000000000af', 5.0, 'public'),
  ('11110003-0000-4000-8000-0000000000f2', '11110001-0000-4000-8000-000000000003',
   '11110002-0000-4000-8000-0000000000bf', 3.0, 'public');

-- Date the two FYP events: H older (4d), L newer (1d), both inside the window.
update activity_events set created_at = now() - interval '4 days'
  where target_type='rating' and target_id='11110003-0000-4000-8000-0000000000f1';
update activity_events set created_at = now() - interval '1 day'
  where target_type='rating' and target_id='11110003-0000-4000-8000-0000000000f2';

-- Engagement on the H post: 3 likes from U1/U2/U3 (engagement_velocity > 0).
insert into reactions (user_id, target_type, target_id, reaction_type)
select u, 'activity_event',
  (select id from activity_events where target_type='rating' and target_id='11110003-0000-4000-8000-0000000000f1'),
  'like'
from (values
  ('11110001-0000-4000-8000-000000000004'::uuid),
  ('11110001-0000-4000-8000-000000000005'::uuid),
  ('11110001-0000-4000-8000-000000000006'::uuid)
) as t(u);

-- ---------------------------------------------------------------------------
-- P5d — flag ON (default): H outranks L by score; breakdown sums to total.
-- ---------------------------------------------------------------------------
do $$
declare
  ev_h uuid; ev_l uuid; rn_h int; rn_l int;
  s_total numeric; s_im numeric; s_ev numeric; s_ts numeric; s_rec numeric;
  s_div numeric; s_seen numeric; s_blk numeric; recomputed numeric;
begin
  select id into ev_h from activity_events where target_type='rating' and target_id='11110003-0000-4000-8000-0000000000f1';
  select id into ev_l from activity_events where target_type='rating' and target_id='11110003-0000-4000-8000-0000000000f2';

  -- The FYP scan also returns seeded public activity; assert the RELATIVE order
  -- of the two controlled events rather than an absolute position.
  select rn into rn_h from (select id, row_number() over () as rn
    from feed_fyp('11110001-0000-4000-8000-000000000001', 500, null, null)) r where id = ev_h;
  select rn into rn_l from (select id, row_number() over () as rn
    from feed_fyp('11110001-0000-4000-8000-000000000001', 500, null, null)) r where id = ev_l;
  if rn_h is null or rn_l is null then raise exception 'P5d FAIL — H/L not present in FYP results'; end if;
  if rn_h >= rn_l then raise exception 'P5d FAIL — high-signal H (rn %) did not outrank low-signal L (rn %)', rn_h, rn_l; end if;

  -- breakdown sums to total for the H row.
  select total, interest_match, engagement_velocity, taste_similarity, recency,
         diversity_bonus, seen_penalty, blocked_author_penalty
    into s_total, s_im, s_ev, s_ts, s_rec, s_div, s_seen, s_blk
    from feed_fyp('11110001-0000-4000-8000-000000000001', 50, null, null) where id = ev_h;

  recomputed := 0.35*s_im + 0.25*s_ev + 0.20*s_ts + 0.10*s_rec + 0.10*s_div - s_seen - s_blk;
  if abs(recomputed - s_total) > 0.0001 then
    raise exception 'P5d FAIL — breakdown (%.4f) does not sum to total (%.4f)', recomputed, s_total;
  end if;
  -- the high post's signals are non-trivial (taste + interest present).
  if s_ts < 0.99 or s_im < 0.99 then
    raise exception 'P5d FAIL — expected taste_similarity≈1 + interest_match≈1 for H (got ts=%, im=%)', s_ts, s_im;
  end if;
  raise notice 'P5d PASS — FYP formula ranks the high-signal post first; per-term breakdown sums to total';
end $$;

-- ---------------------------------------------------------------------------
-- P5u — flag OFF: FYP falls back to recency (the NEWER low post comes first).
-- ---------------------------------------------------------------------------
do $$
declare ev_h uuid; ev_l uuid; rn_h int; rn_l int;
begin
  select id into ev_h from activity_events where target_type='rating' and target_id='11110003-0000-4000-8000-0000000000f1';
  select id into ev_l from activity_events where target_type='rating' and target_id='11110003-0000-4000-8000-0000000000f2';
  update feature_flags set enabled = false where key = 'fyp_ranking';

  -- Flag off → recency order: the NEWER low post (now-1d) ranks above the older
  -- high post (now-4d) despite its lower score. Relative-order assertion (seed
  -- events interleave but do not change H-vs-L order).
  select rn into rn_h from (select id, row_number() over () as rn
    from feed_fyp('11110001-0000-4000-8000-000000000001', 500, null, null)) r where id = ev_h;
  select rn into rn_l from (select id, row_number() over () as rn
    from feed_fyp('11110001-0000-4000-8000-000000000001', 500, null, null)) r where id = ev_l;
  if rn_h is null or rn_l is null then raise exception 'P5u FAIL — H/L not present in FYP results'; end if;
  if rn_l >= rn_h then
    raise exception 'P5u FAIL — flag off: newer L (rn %) should lead older H (rn %) by recency', rn_l, rn_h;
  end if;
  raise notice 'P5u PASS — FYP flag off → recency-ordered fallback (newer L leads older H)';
end $$;

rollback;

\echo 'test-fyp OK'
