-- Phase 9 accolade engine behavior proofs (ACCEPTANCE P9c/P9d/P9e/P9f/P9g/P9i).
-- Self-contained BEGIN…ROLLBACK fixtures (the test-profile-rls pattern). Covers:
--   P9c — recalc persists progress/threshold/level; idempotent.
--   P9d — each rule kind + the compound Movie Critic L2 gating (75 movies alone
--         stays L1; +10 reviews → L2).
--   P9e — exactly one earned_accolade activity + one accolade_earned notification
--         per newly-crossed level; re-run adds none.
--   P9f — a friend-save raises the RECIPIENT's Trusted Reviewer, not the saver's.
--   P9g — overview total = Σ earned levels.
--   P9i — accolade_detail returns the level + checklist.
--
-- Fixtures: U1 (rater/recipient), U2 (U1's accepted friend / saver).

\set ON_ERROR_STOP on

begin;

insert into auth.users (id, instance_id, aud, role, email, encrypted_password,
  email_confirmed_at, created_at, updated_at, raw_app_meta_data, raw_user_meta_data, is_super_admin)
values
  ('a9000001-0000-4000-8000-000000000001','00000000-0000-0000-0000-000000000000','authenticated','authenticated','acc_u1@legiblelife.dev','x',now(),now(),now(),'{}'::jsonb,'{}'::jsonb,false),
  ('a9000001-0000-4000-8000-000000000002','00000000-0000-0000-0000-000000000000','authenticated','authenticated','acc_u2@legiblelife.dev','x',now(),now(),now(),'{}'::jsonb,'{}'::jsonb,false);

insert into profiles (id, username, display_name) values
  ('a9000001-0000-4000-8000-000000000001','acc_u1','U1'),
  ('a9000001-0000-4000-8000-000000000002','acc_u2','U2');

insert into friendships (requester_id, addressee_id, status)
values ('a9000001-0000-4000-8000-000000000001','a9000001-0000-4000-8000-000000000002','accepted');

-- 75 movie items; U1 rates all 75 (no reviews yet). item_stats rows for the
-- low-global save test later (rating_count low).
insert into items (id, category, title, source)
select ('a9001000-0000-4000-8000-' || lpad(g::text, 12, '0'))::uuid, 'movie', 'Movie ' || g, 'user_created'
from generate_series(1, 75) g;
insert into item_stats (item_id, rating_count)
select ('a9001000-0000-4000-8000-' || lpad(g::text, 12, '0'))::uuid, 1
from generate_series(1, 75) g
on conflict (item_id) do nothing;
insert into ratings (user_id, item_id, rating_value, visibility)
select 'a9000001-0000-4000-8000-000000000001',
       ('a9001000-0000-4000-8000-' || lpad(g::text, 12, '0'))::uuid, 4.0, 'public'
from generate_series(1, 75) g;

select recalculate_accolades('a9000001-0000-4000-8000-000000000001');

-- P9c / P9d: 75 movies, 0 reviews → Movie Critic L1 (XP full at 750 but L2 gated
-- on reviews), progress 750, threshold 750 (L2 target).
do $$
declare v_level int; v_progress int; v_threshold int;
begin
  select ua.level, ua.progress, ua.threshold into v_level, v_progress, v_threshold
  from user_accolades ua join accolades a on a.id = ua.accolade_id
  where ua.user_id = 'a9000001-0000-4000-8000-000000000001' and a.family = 'movie_critic';
  if v_level <> 1 then raise exception 'P9d FAIL — 75 movies/0 reviews must stay Movie Critic L1, got level %', v_level; end if;
  if v_progress <> 750 then raise exception 'P9c FAIL — progress must be 750 (75 x 10), got %', v_progress; end if;
  if v_threshold <> 750 then raise exception 'P9c FAIL — threshold must be 750 (L2 target), got %', v_threshold; end if;
end $$;

-- P9e: exactly one L1 earned_accolade activity + one accolade_earned notification.
do $$
declare v_acts int; v_notifs int;
begin
  select count(*) into v_acts from activity_events
   where actor_id = 'a9000001-0000-4000-8000-000000000001' and verb = 'earned_accolade'
     and target_id = 'f001f001-0001-4001-8001-000000000001';
  select count(*) into v_notifs from notifications
   where recipient_id = 'a9000001-0000-4000-8000-000000000001' and type = 'accolade_earned'
     and target_id = 'f001f001-0001-4001-8001-000000000001';
  if v_acts <> 1 then raise exception 'P9e FAIL — expected 1 L1 earned_accolade activity, got %', v_acts; end if;
  if v_notifs <> 1 then raise exception 'P9e FAIL — expected 1 L1 accolade_earned notification, got %', v_notifs; end if;
end $$;

-- P9e idempotency: re-run recalc → still exactly one each (guarded by not-exists).
select recalculate_accolades('a9000001-0000-4000-8000-000000000001');
do $$
declare v_acts int; v_notifs int;
begin
  select count(*) into v_acts from activity_events
   where actor_id = 'a9000001-0000-4000-8000-000000000001' and verb = 'earned_accolade'
     and target_id = 'f001f001-0001-4001-8001-000000000001';
  select count(*) into v_notifs from notifications
   where recipient_id = 'a9000001-0000-4000-8000-000000000001' and type = 'accolade_earned'
     and target_id = 'f001f001-0001-4001-8001-000000000001';
  if v_acts <> 1 or v_notifs <> 1 then
    raise exception 'P9e FAIL — recalc not idempotent (acts=%, notifs=%)', v_acts, v_notifs;
  end if;
end $$;

-- P9d / P9e: add 10 movie reviews → Movie Critic L2 + one L2 side-effect set.
update ratings set review_text = 'A great film.'
where user_id = 'a9000001-0000-4000-8000-000000000001'
  and item_id in (
    select ('a9001000-0000-4000-8000-' || lpad(g::text, 12, '0'))::uuid from generate_series(1, 10) g
  );
select recalculate_accolades('a9000001-0000-4000-8000-000000000001');
do $$
declare v_level int; v_acts2 int; v_notifs2 int;
begin
  select ua.level into v_level from user_accolades ua join accolades a on a.id = ua.accolade_id
   where ua.user_id = 'a9000001-0000-4000-8000-000000000001' and a.family = 'movie_critic';
  if v_level <> 2 then raise exception 'P9d FAIL — 75 movies + 10 reviews must be L2, got %', v_level; end if;
  select count(*) into v_acts2 from activity_events
   where actor_id = 'a9000001-0000-4000-8000-000000000001' and verb = 'earned_accolade'
     and target_id = 'f001f001-0001-4001-8001-000000000007';
  select count(*) into v_notifs2 from notifications
   where recipient_id = 'a9000001-0000-4000-8000-000000000001' and type = 'accolade_earned'
     and target_id = 'f001f001-0001-4001-8001-000000000007';
  if v_acts2 <> 1 or v_notifs2 <> 1 then
    raise exception 'P9e FAIL — expected 1 L2 activity + 1 notification, got acts=% notifs=%', v_acts2, v_notifs2;
  end if;
end $$;

-- P9f: U2 (U1's friend) saves 10 of U1's items, attributed to U1 → recalc(U1)
-- earns Trusted Reviewer for the RECIPIENT; the saver does not.
insert into saves (user_id, target_type, target_id, source_user_id)
select 'a9000001-0000-4000-8000-000000000002', 'item',
       ('a9001000-0000-4000-8000-' || lpad(g::text, 12, '0'))::uuid,
       'a9000001-0000-4000-8000-000000000001'
from generate_series(1, 10) g;
select recalculate_accolades('a9000001-0000-4000-8000-000000000001');
select recalculate_accolades('a9000001-0000-4000-8000-000000000002');
do $$
declare v_recipient int; v_saver int;
begin
  select coalesce(max(ua.level), 0) into v_recipient
   from user_accolades ua join accolades a on a.id = ua.accolade_id
   where ua.user_id = 'a9000001-0000-4000-8000-000000000001' and a.family = 'trusted_reviewer';
  select coalesce(max(ua.level), 0) into v_saver
   from user_accolades ua join accolades a on a.id = ua.accolade_id
   where ua.user_id = 'a9000001-0000-4000-8000-000000000002' and a.family = 'trusted_reviewer';
  if v_recipient <> 1 then raise exception 'P9f FAIL — 10 friend-saves must earn the RECIPIENT Trusted Reviewer L1, got %', v_recipient; end if;
  if v_saver <> 0 then raise exception 'P9f FAIL — the saver must not earn Trusted Reviewer, got %', v_saver; end if;
end $$;

-- P9d (rate_count_any + ranking_count): a separate user U3 earns Food Connoisseur
-- L1 (10 restaurants/bars) and List Maker L1 (3 lists). Kept off U1 so the P9g
-- total below stays deterministic.
insert into auth.users (id, instance_id, aud, role, email, encrypted_password,
  email_confirmed_at, created_at, updated_at, raw_app_meta_data, raw_user_meta_data, is_super_admin)
values ('a9000001-0000-4000-8000-000000000003','00000000-0000-0000-0000-000000000000','authenticated','authenticated','acc_u3@legiblelife.dev','x',now(),now(),now(),'{}'::jsonb,'{}'::jsonb,false);
insert into profiles (id, username, display_name) values
  ('a9000001-0000-4000-8000-000000000003','acc_u3','U3');

-- 6 restaurants + 4 bars rated by U3 (rate_count_any over [restaurant, bar]).
insert into items (id, category, title, source)
select ('a9002000-0000-4000-8000-' || lpad(g::text, 12, '0'))::uuid,
       case when g <= 6 then 'restaurant' else 'bar' end, 'Place ' || g, 'user_created'
from generate_series(1, 10) g;
insert into ratings (user_id, item_id, rating_value, visibility)
select 'a9000001-0000-4000-8000-000000000003',
       ('a9002000-0000-4000-8000-' || lpad(g::text, 12, '0'))::uuid, 4.0, 'public'
from generate_series(1, 10) g;

-- 3 lists by U3 (ranking_count).
insert into rankings (id, user_id, title, visibility)
select ('a9003000-0000-4000-8000-' || lpad(g::text, 12, '0'))::uuid,
       'a9000001-0000-4000-8000-000000000003', 'List ' || g, 'public'
from generate_series(1, 3) g;

select recalculate_accolades('a9000001-0000-4000-8000-000000000003');
do $$
declare v_food int; v_list int;
begin
  select coalesce(max(ua.level), 0) into v_food
   from user_accolades ua join accolades a on a.id = ua.accolade_id
   where ua.user_id = 'a9000001-0000-4000-8000-000000000003' and a.family = 'food_connoisseur';
  select coalesce(max(ua.level), 0) into v_list
   from user_accolades ua join accolades a on a.id = ua.accolade_id
   where ua.user_id = 'a9000001-0000-4000-8000-000000000003' and a.family = 'list_maker';
  if v_food <> 1 then raise exception 'P9d FAIL — 10 restaurants/bars must earn Food Connoisseur L1 (rate_count_any), got %', v_food; end if;
  if v_list <> 1 then raise exception 'P9d FAIL — 3 lists must earn List Maker L1 (ranking_count), got %', v_list; end if;
end $$;

-- P9g: overview total = Σ earned levels. The 10 low-global friend-saves earn
-- BOTH Trusted Reviewer L1 (saves from friends) AND Hidden Gem Finder L1 (saves
-- on low-global items) — distinct rules over the same save events. So the total
-- is Movie Critic L2 (2) + Trusted Reviewer L1 (1) + Hidden Gem Finder L1 (1) = 4.
do $$
declare v_total int;
begin
  select coalesce(sum(level), 0) into v_total
  from accolade_overview('a9000001-0000-4000-8000-000000000001','a9000001-0000-4000-8000-000000000001')
  where earned;
  if v_total <> 4 then raise exception 'P9g FAIL — total earned levels must be 4, got %', v_total; end if;
end $$;

-- P9i: detail returns the current level + a checklist.
do $$
declare v_level int; v_reqs jsonb;
begin
  select d.level, d.requirements into v_level, v_reqs
  from accolade_detail('a9000001-0000-4000-8000-000000000001','a9000001-0000-4000-8000-000000000001','movie_critic') d;
  if v_level <> 2 then raise exception 'P9i FAIL — detail level must be 2, got %', v_level; end if;
  if jsonb_array_length(v_reqs) < 1 then raise exception 'P9i FAIL — detail requirement checklist empty'; end if;
end $$;

do $$ begin raise notice 'test-accolades-engine: ALL PASS'; end $$;

rollback;
