-- Phase 8 Top Genres + Top 5 derivation proofs (ACCEPTANCE P8d / P8g).
-- Self-contained BEGIN…ROLLBACK fixtures. Covers:
--   P8g — tag-weighted Top Genres: weight = Σ rating_value per tag, pct normalized
--         to the user's own peak (top = 100); deterministic (same call twice → same).
--   P8g — category-distribution fallback when the user has < 3 tagged ratings.
--   P8d — Top 5 highest-rated fallback ordering + the Date Spots bar+restaurant blend.
--
-- Fixtures (own view, so visibility is moot): A has 3 tagged movies + a bar + two
-- restaurants; D has 2 movies + 1 album, untagged.

\set ON_ERROR_STOP on

begin;

insert into auth.users (id, instance_id, aud, role, email, encrypted_password,
  email_confirmed_at, created_at, updated_at, raw_app_meta_data, raw_user_meta_data, is_super_admin)
values
  ('f8b00001-0000-4000-8000-000000000001','00000000-0000-0000-0000-000000000000','authenticated','authenticated','gen_a@legiblelife.dev','x',now(),now(),now(),'{}'::jsonb,'{}'::jsonb,false),
  ('f8b00001-0000-4000-8000-000000000002','00000000-0000-0000-0000-000000000000','authenticated','authenticated','gen_d@legiblelife.dev','x',now(),now(),now(),'{}'::jsonb,'{}'::jsonb,false);

insert into profiles (id, username, display_name) values
  ('f8b00001-0000-4000-8000-000000000001','gen_alice','Alice'),
  ('f8b00001-0000-4000-8000-000000000002','gen_dave','Dave');

insert into items (id, category, title, source) values
  ('f8b00002-0000-4000-8000-000000000001','movie','Genre Movie 1','user_created'),
  ('f8b00002-0000-4000-8000-000000000002','movie','Genre Movie 2','user_created'),
  ('f8b00002-0000-4000-8000-000000000003','movie','Genre Movie 3','user_created'),
  ('f8b00002-0000-4000-8000-000000000004','bar','Genre Bar 1','user_created'),
  ('f8b00002-0000-4000-8000-000000000005','restaurant','Genre Rest 1','user_created'),
  ('f8b00002-0000-4000-8000-000000000006','restaurant','Genre Rest 2','user_created'),
  ('f8b00002-0000-4000-8000-000000000007','movie','Dave Movie 1','user_created'),
  ('f8b00002-0000-4000-8000-000000000008','movie','Dave Movie 2','user_created'),
  ('f8b00002-0000-4000-8000-000000000009','album','Dave Album 1','user_created');

-- A's ratings (own view → all visible). m1=5, m2=4, m3=3, bar=5.0, rest1=4.5, rest2=4.0.
insert into ratings (id, user_id, item_id, rating_value, visibility) values
  ('f8b00003-0000-4000-8000-000000000001','f8b00001-0000-4000-8000-000000000001','f8b00002-0000-4000-8000-000000000001',5.0,'public'),
  ('f8b00003-0000-4000-8000-000000000002','f8b00001-0000-4000-8000-000000000001','f8b00002-0000-4000-8000-000000000002',4.0,'public'),
  ('f8b00003-0000-4000-8000-000000000003','f8b00001-0000-4000-8000-000000000001','f8b00002-0000-4000-8000-000000000003',3.0,'public'),
  ('f8b00003-0000-4000-8000-000000000004','f8b00001-0000-4000-8000-000000000001','f8b00002-0000-4000-8000-000000000004',5.0,'public'),
  ('f8b00003-0000-4000-8000-000000000005','f8b00001-0000-4000-8000-000000000001','f8b00002-0000-4000-8000-000000000005',4.5,'public'),
  ('f8b00003-0000-4000-8000-000000000006','f8b00001-0000-4000-8000-000000000001','f8b00002-0000-4000-8000-000000000006',4.0,'public');

insert into tags (id, name) values
  ('f8b00009-0000-4000-8000-000000000001','Sci-Fi'),
  ('f8b00009-0000-4000-8000-000000000002','Thriller'),
  ('f8b00009-0000-4000-8000-000000000003','Indie');

-- Sci-Fi on m1(5)+m2(4) = 9 (peak); Thriller on m1(5) = 5; Indie on m3(3) = 3.
insert into rating_tags (rating_id, tag_id) values
  ('f8b00003-0000-4000-8000-000000000001','f8b00009-0000-4000-8000-000000000001'),
  ('f8b00003-0000-4000-8000-000000000001','f8b00009-0000-4000-8000-000000000002'),
  ('f8b00003-0000-4000-8000-000000000002','f8b00009-0000-4000-8000-000000000001'),
  ('f8b00003-0000-4000-8000-000000000003','f8b00009-0000-4000-8000-000000000003');

-- Dave: 2 movies + 1 album, no tags (< 3 tagged → category fallback).
insert into ratings (id, user_id, item_id, rating_value, visibility) values
  ('f8b00004-0000-4000-8000-000000000001','f8b00001-0000-4000-8000-000000000002','f8b00002-0000-4000-8000-000000000007',5.0,'public'),
  ('f8b00004-0000-4000-8000-000000000002','f8b00001-0000-4000-8000-000000000002','f8b00002-0000-4000-8000-000000000008',4.0,'public'),
  ('f8b00004-0000-4000-8000-000000000003','f8b00001-0000-4000-8000-000000000002','f8b00002-0000-4000-8000-000000000009',3.0,'public');

-- ---------------------------------------------------------------------------
-- P8g — tag-weighted Top Genres + deterministic (same call twice → identical).
--   Sci-Fi 9 → 100 ; Thriller 5 → round(100*5/9)=56 ; Indie 3 → round(100*3/9)=33.
-- ---------------------------------------------------------------------------
do $$
declare
  a_str text; b_str text;
  scifi_pct int; scifi_kind text; thriller_pct int; indie_pct int;
begin
  select string_agg(label || ':' || pct || ':' || kind, ',' order by rn) into a_str
    from (select label, pct, kind, row_number() over () rn
          from profile_top_genres('f8b00001-0000-4000-8000-000000000001','f8b00001-0000-4000-8000-000000000001')) s;
  select string_agg(label || ':' || pct || ':' || kind, ',' order by rn) into b_str
    from (select label, pct, kind, row_number() over () rn
          from profile_top_genres('f8b00001-0000-4000-8000-000000000001','f8b00001-0000-4000-8000-000000000001')) s;
  if a_str is distinct from b_str then
    raise exception 'P8g FAIL — Top Genres non-deterministic (% vs %)', a_str, b_str;
  end if;

  select pct, kind into scifi_pct, scifi_kind from profile_top_genres('f8b00001-0000-4000-8000-000000000001','f8b00001-0000-4000-8000-000000000001') where label='Sci-Fi';
  select pct into thriller_pct from profile_top_genres('f8b00001-0000-4000-8000-000000000001','f8b00001-0000-4000-8000-000000000001') where label='Thriller';
  select pct into indie_pct from profile_top_genres('f8b00001-0000-4000-8000-000000000001','f8b00001-0000-4000-8000-000000000001') where label='Indie';
  if scifi_kind <> 'tag' then raise exception 'P8g FAIL — expected tag path (got kind %)', scifi_kind; end if;
  if scifi_pct <> 100 then raise exception 'P8g FAIL — peak tag pct should be 100 (got %)', scifi_pct; end if;
  if thriller_pct <> 56 then raise exception 'P8g FAIL — Thriller pct expected 56 (got %)', thriller_pct; end if;
  if indie_pct <> 33 then raise exception 'P8g FAIL — Indie pct expected 33 (got %)', indie_pct; end if;
  raise notice 'P8g PASS — tag-weighted (Sci-Fi 100 / Thriller 56 / Indie 33), deterministic: %', a_str;
end $$;

-- ---------------------------------------------------------------------------
-- P8g — category-distribution fallback (< 3 tagged ratings): Dave → movie 100, album 50.
-- ---------------------------------------------------------------------------
do $$
declare movie_pct int; movie_kind text; album_pct int;
begin
  select pct, kind into movie_pct, movie_kind from profile_top_genres('f8b00001-0000-4000-8000-000000000002','f8b00001-0000-4000-8000-000000000002') where label='movie';
  select pct into album_pct from profile_top_genres('f8b00001-0000-4000-8000-000000000002','f8b00001-0000-4000-8000-000000000002') where label='album';
  if movie_kind <> 'category' then raise exception 'P8g FAIL — expected category fallback (got kind %)', movie_kind; end if;
  if movie_pct <> 100 then raise exception 'P8g FAIL — peak category pct should be 100 (got %)', movie_pct; end if;
  if album_pct <> 50 then raise exception 'P8g FAIL — album pct expected 50 (got %)', album_pct; end if;
  raise notice 'P8g PASS — category fallback (movie 100 / album 50) for a tag-sparse user';
end $$;

-- ---------------------------------------------------------------------------
-- P8d — Top 5 highest-rated fallback ordering + Date Spots bar+restaurant blend.
--   date_spots = bar(5.0) + rest1(4.5) + rest2(4.0), curated=false, slot 1..3.
--   restaurants = rest1 + rest2 only (no bar).
-- ---------------------------------------------------------------------------
do $$
declare
  ds_count int; ds_has_bar int; ds_has_rest int; ds_slot1_item uuid; ds_curated boolean;
  rest_count int; rest_has_bar int;
begin
  select count(*) into ds_count from profile_top5('f8b00001-0000-4000-8000-000000000001','f8b00001-0000-4000-8000-000000000001') where surface='date_spots';
  select count(*) into ds_has_bar from profile_top5('f8b00001-0000-4000-8000-000000000001','f8b00001-0000-4000-8000-000000000001') where surface='date_spots' and category='bar';
  select count(*) into ds_has_rest from profile_top5('f8b00001-0000-4000-8000-000000000001','f8b00001-0000-4000-8000-000000000001') where surface='date_spots' and category='restaurant';
  select bool_and(curated) into ds_curated from profile_top5('f8b00001-0000-4000-8000-000000000001','f8b00001-0000-4000-8000-000000000001') where surface='date_spots';
  select item_id into ds_slot1_item from profile_top5('f8b00001-0000-4000-8000-000000000001','f8b00001-0000-4000-8000-000000000001') where surface='date_spots' and slot=1;

  if ds_count <> 3 then raise exception 'P8d FAIL — date_spots expected 3 blended items (got %)', ds_count; end if;
  if ds_has_bar < 1 or ds_has_rest < 1 then raise exception 'P8d FAIL — date_spots not a bar+restaurant blend (bar=%, rest=%)', ds_has_bar, ds_has_rest; end if;
  if ds_slot1_item <> 'f8b00002-0000-4000-8000-000000000004' then raise exception 'P8d FAIL — date_spots slot 1 should be the 5.0 bar (got %)', ds_slot1_item; end if;
  if ds_curated then raise exception 'P8d FAIL — uncurated date_spots reported curated=true'; end if;

  select count(*) into rest_count from profile_top5('f8b00001-0000-4000-8000-000000000001','f8b00001-0000-4000-8000-000000000001') where surface='restaurants';
  select count(*) into rest_has_bar from profile_top5('f8b00001-0000-4000-8000-000000000001','f8b00001-0000-4000-8000-000000000001') where surface='restaurants' and category='bar';
  if rest_count <> 2 then raise exception 'P8d FAIL — restaurants expected 2 (got %)', rest_count; end if;
  if rest_has_bar <> 0 then raise exception 'P8d FAIL — restaurants surface leaked a bar'; end if;
  raise notice 'P8d PASS — Top 5 fallback ordered; Date Spots blends bar+restaurant; Restaurants stays restaurant-only';
end $$;

rollback;

\echo 'test-profile-genres OK'
