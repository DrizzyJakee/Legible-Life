-- Phase 9 percentile cohort proofs (ACCEPTANCE P9h). Self-contained
-- BEGIN…ROLLBACK. Proves accolade_percentiles:
--   * all_pct is non-null once ≥ 10 users have ≥ 1 earned accolade;
--   * friends_pct is NULL when the target has < 10 earned friends (the K6 floor),
--     even while all_pct is populated;
--   * friends_pct becomes non-null once the target has ≥ 10 earned friends.
--
-- Target T + 12 cohort users C1..C12, each anchored on movie_critic_l1.

\set ON_ERROR_STOP on

begin;

-- Target T (earned to level 2 so its count differs from the cohort).
insert into auth.users (id, instance_id, aud, role, email, encrypted_password,
  email_confirmed_at, created_at, updated_at, raw_app_meta_data, raw_user_meta_data, is_super_admin)
values ('a9700000-0000-4000-8000-000000000001','00000000-0000-0000-0000-000000000000','authenticated','authenticated','acc_t@legiblelife.dev','x',now(),now(),now(),'{}'::jsonb,'{}'::jsonb,false);
insert into profiles (id, username, display_name) values
  ('a9700000-0000-4000-8000-000000000001','acc_t','T');
insert into user_accolades (user_id, accolade_id, progress, threshold, level, earned_at)
values ('a9700000-0000-4000-8000-000000000001','f001f001-0001-4001-8001-000000000001', 760, 750, 2, now());

-- 12 cohort users, each earned (level 1).
insert into auth.users (id, instance_id, aud, role, email, encrypted_password,
  email_confirmed_at, created_at, updated_at, raw_app_meta_data, raw_user_meta_data, is_super_admin)
select ('a9c00000-0000-4000-8000-' || lpad(g::text, 12, '0'))::uuid,
       '00000000-0000-0000-0000-000000000000','authenticated','authenticated',
       'acc_c' || g || '@legiblelife.dev','x',now(),now(),now(),'{}'::jsonb,'{}'::jsonb,false
from generate_series(1, 12) g;
insert into profiles (id, username, display_name)
select ('a9c00000-0000-4000-8000-' || lpad(g::text, 12, '0'))::uuid, 'acc_c' || g, 'C' || g
from generate_series(1, 12) g;
insert into user_accolades (user_id, accolade_id, progress, threshold, level, earned_at)
select ('a9c00000-0000-4000-8000-' || lpad(g::text, 12, '0'))::uuid,
       'f001f001-0001-4001-8001-000000000001', 250, 750, 1, now()
from generate_series(1, 12) g;

-- T befriends only C1..C3 (so the friends cohort = T + 3 = 4 < 10).
insert into friendships (requester_id, addressee_id, status)
select 'a9700000-0000-4000-8000-000000000001',
       ('a9c00000-0000-4000-8000-' || lpad(g::text, 12, '0'))::uuid, 'accepted'
from generate_series(1, 3) g;

-- P9h floor: all_pct populated (global earned ≥ 10) but friends_pct NULL (< 10 friends).
do $$
declare v_all numeric; v_fr numeric;
begin
  select all_pct, friends_pct into v_all, v_fr
  from accolade_percentiles('a9700000-0000-4000-8000-000000000001');
  if v_all is null then raise exception 'P9h FAIL — all_pct must be non-null with >= 10 global earned users'; end if;
  if v_fr is not null then raise exception 'P9h FAIL — friends_pct must be NULL with < 10 earned friends, got %', v_fr; end if;
end $$;

-- T befriends C4..C12 (friends cohort now = T + 12 = 13 ≥ 10).
insert into friendships (requester_id, addressee_id, status)
select 'a9700000-0000-4000-8000-000000000001',
       ('a9c00000-0000-4000-8000-' || lpad(g::text, 12, '0'))::uuid, 'accepted'
from generate_series(4, 12) g;

-- P9h populated: both percentiles non-null; T (count 2, the top) ranks well.
do $$
declare v_all numeric; v_fr numeric;
begin
  select all_pct, friends_pct into v_all, v_fr
  from accolade_percentiles('a9700000-0000-4000-8000-000000000001');
  if v_all is null then raise exception 'P9h FAIL — all_pct must be non-null'; end if;
  if v_fr is null then raise exception 'P9h FAIL — friends_pct must be non-null with >= 10 earned friends'; end if;
  if v_all < 0 or v_all > 100 or v_fr < 0 or v_fr > 100 then
    raise exception 'P9h FAIL — percentiles out of [0,100] (all=%, fr=%)', v_all, v_fr;
  end if;
end $$;

-- P9h zero-earned target → null (cannot be ranked).
insert into auth.users (id, instance_id, aud, role, email, encrypted_password,
  email_confirmed_at, created_at, updated_at, raw_app_meta_data, raw_user_meta_data, is_super_admin)
values ('a9700000-0000-4000-8000-000000000009','00000000-0000-0000-0000-000000000000','authenticated','authenticated','acc_z@legiblelife.dev','x',now(),now(),now(),'{}'::jsonb,'{}'::jsonb,false);
insert into profiles (id, username, display_name) values
  ('a9700000-0000-4000-8000-000000000009','acc_z','Z');
do $$
declare v_all numeric;
begin
  select all_pct into v_all from accolade_percentiles('a9700000-0000-4000-8000-000000000009');
  if v_all is not null then raise exception 'P9h FAIL — a zero-earned target must have null all_pct, got %', v_all; end if;
end $$;

do $$ begin raise notice 'test-accolades-percentile: ALL PASS'; end $$;

rollback;
