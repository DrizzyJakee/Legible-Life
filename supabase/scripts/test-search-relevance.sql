-- Phase 6 search relevance + typo proofs. Backs ACCEPTANCE P6c (people), P6d
-- (lists), P6e (titles), P6f (places), P6g (typo ≤ edit distance 2), P6h
-- (exact/prefix outranks fuzzy), and the schema half of P6i (the local count
-- that drives the external-fallback trigger). Self-contained BEGIN…ROLLBACK
-- fixtures. The search_* functions are SECURITY DEFINER + relevance-ordered, so
-- they are called directly with the viewer id.
--
-- NOTE: search_* scans the WHOLE table (seed + these fixtures), so the fixtures
-- use deliberately unique nonsense tokens (zbloopindorf / qrunktown / vsplorptacos)
-- that cannot ts- or trigram-match any seeded row — keeping every count and the
-- relevance ordering deterministic and isolated from seed.sql.
--
-- Fixtures: V(1) viewer; Q1(2) "Quentin Tarantino"; Q2(3) "Quincy Jones".
-- Items: "Zbloopindorf" + 1-char-typo sibling "Zbloopindorff" (P6e/P6h/P6i);
-- "Qrunktown Diner" restaurant + "Qrunktown Tavern" bar + "Qrunktown Manual" book
-- (P6f place-vs-non-place). Ranking: V's public "Vsplorptacos Picks" (P6d).

begin;

insert into auth.users (
  id, instance_id, aud, role, email, encrypted_password,
  email_confirmed_at, created_at, updated_at,
  raw_app_meta_data, raw_user_meta_data, is_super_admin
) values
  ('dddd0001-0000-4000-8000-000000000001', '00000000-0000-0000-0000-000000000000',
   'authenticated', 'authenticated', 'rel_v@legiblelife.dev', 'x', now(), now(), now(),
   '{}'::jsonb, '{}'::jsonb, false),
  ('dddd0001-0000-4000-8000-000000000002', '00000000-0000-0000-0000-000000000000',
   'authenticated', 'authenticated', 'rel_q1@legiblelife.dev', 'x', now(), now(), now(),
   '{}'::jsonb, '{}'::jsonb, false),
  ('dddd0001-0000-4000-8000-000000000003', '00000000-0000-0000-0000-000000000000',
   'authenticated', 'authenticated', 'rel_q2@legiblelife.dev', 'x', now(), now(), now(),
   '{}'::jsonb, '{}'::jsonb, false);

insert into profiles (id, username, display_name) values
  ('dddd0001-0000-4000-8000-000000000001', 'rel_v', 'Vic Viewer'),
  ('dddd0001-0000-4000-8000-000000000002', 'quentin_t', 'Quentin Tarantino'),
  ('dddd0001-0000-4000-8000-000000000003', 'quincy_j', 'Quincy Jones');

insert into items (id, category, title, source) values
  ('dddd0002-0000-4000-8000-000000000501', 'movie', 'Zbloopindorf', 'user_created'),
  ('dddd0002-0000-4000-8000-000000000502', 'movie', 'Zbloopindorff', 'user_created'),
  ('dddd0002-0000-4000-8000-000000000503', 'restaurant', 'Qrunktown Diner', 'user_created'),
  ('dddd0002-0000-4000-8000-000000000504', 'bar', 'Qrunktown Tavern', 'user_created'),
  ('dddd0002-0000-4000-8000-000000000505', 'book', 'Qrunktown Manual', 'user_created');

insert into rankings (id, user_id, title, visibility)
values ('dddd0004-0000-4000-8000-000000000506', 'dddd0001-0000-4000-8000-000000000001', 'Vsplorptacos Picks', 'public');

-- ---------------------------------------------------------------------------
-- P6c — People search returns name/username matches with positive relevance.
-- ---------------------------------------------------------------------------
do $$
declare q1 int; rel numeric;
begin
  select count(*) into q1 from search_people('dddd0001-0000-4000-8000-000000000001','quentin',50)
    where id='dddd0001-0000-4000-8000-000000000002';
  if q1 <> 1 then raise exception 'P6c FAIL — People search did not return the name match'; end if;
  select relevance into rel from search_people('dddd0001-0000-4000-8000-000000000001','quentin',50)
    where id='dddd0001-0000-4000-8000-000000000002';
  if rel is null or rel <= 0 then raise exception 'P6c FAIL — People relevance not positive (got %)', rel; end if;
  raise notice 'P6c PASS — People search returns relevance-ranked username/display_name matches';
end $$;

-- ---------------------------------------------------------------------------
-- P6d — Lists search returns the ranking + its creator id (for hydration).
-- ---------------------------------------------------------------------------
do $$
declare owner_id uuid;
begin
  select user_id into owner_id from search_lists('dddd0001-0000-4000-8000-000000000001','vsplorptacos',50)
    where id='dddd0004-0000-4000-8000-000000000506';
  if owner_id is null then raise exception 'P6d FAIL — Lists search did not return the matching ranking'; end if;
  if owner_id <> 'dddd0001-0000-4000-8000-000000000001' then raise exception 'P6d FAIL — Lists result carries the wrong creator id'; end if;
  raise notice 'P6d PASS — Lists search returns the ranking + creator id for hydration';
end $$;

-- ---------------------------------------------------------------------------
-- P6e — Titles search returns category-bearing item matches.
-- ---------------------------------------------------------------------------
do $$
declare cat text;
begin
  select category into cat from search_titles('dddd0001-0000-4000-8000-000000000001','zbloopindorf',50)
    where id='dddd0002-0000-4000-8000-000000000501';
  if cat is null then raise exception 'P6e FAIL — Titles search did not return the exact item'; end if;
  if cat <> 'movie' then raise exception 'P6e FAIL — Titles result missing/incorrect category (got %)', cat; end if;
  raise notice 'P6e PASS — Titles search returns items with category';
end $$;

-- ---------------------------------------------------------------------------
-- P6f — Places search returns location-bearing categories (restaurant/bar/place)
-- and excludes non-place categories.
-- ---------------------------------------------------------------------------
do $$
declare has_bar int; has_book int; has_diner int;
begin
  select count(*) into has_bar   from search_places('dddd0001-0000-4000-8000-000000000001','qrunktown',50) where id='dddd0002-0000-4000-8000-000000000504';
  select count(*) into has_book  from search_places('dddd0001-0000-4000-8000-000000000001','qrunktown',50) where id='dddd0002-0000-4000-8000-000000000505';
  select count(*) into has_diner from search_places('dddd0001-0000-4000-8000-000000000001','qrunktown',50) where id='dddd0002-0000-4000-8000-000000000503';
  if has_bar   <> 1 then raise exception 'P6f FAIL — a bar did not appear in Places search'; end if;
  if has_diner <> 1 then raise exception 'P6f FAIL — a restaurant did not appear in Places search'; end if;
  if has_book  <> 0 then raise exception 'P6f FAIL — a non-place (book) appeared in Places search'; end if;
  raise notice 'P6f PASS — Places search = restaurant/bar/place only';
end $$;

-- ---------------------------------------------------------------------------
-- P6g — typo tolerance: a query within edit distance ≤ 2 of a title still hits
-- (via trigram word_similarity; the ts query does NOT match the misspelling).
-- ---------------------------------------------------------------------------
do $$
declare ts_hit int; typo_hit int;
begin
  -- 'Zbloopindorrf' (1 insertion vs 'Zbloopindorf') does not ts-match…
  select count(*) into ts_hit from items
    where id='dddd0002-0000-4000-8000-000000000501'
      and search_tsv @@ websearch_to_tsquery('simple','zbloopindorrf');
  if ts_hit <> 0 then raise exception 'P6g FAIL — expected the misspelling to NOT ts-match (test not exercising trigram)'; end if;
  -- …but the search still returns the correctly-spelled item via trigram.
  select count(*) into typo_hit from search_titles('dddd0001-0000-4000-8000-000000000001','Zbloopindorrf',50)
    where id='dddd0002-0000-4000-8000-000000000501';
  if typo_hit <> 1 then raise exception 'P6g FAIL — typo within edit distance ≤ 2 did not hit the correct title'; end if;
  raise notice 'P6g PASS — edit-distance ≤ 2 typo still finds the title via trigram';
end $$;

-- ---------------------------------------------------------------------------
-- P6h — an exact/prefix (ts) match outranks a typo-only (trigram) match.
-- ---------------------------------------------------------------------------
do $$
declare first_id uuid; typo_present int;
begin
  -- query 'zbloopindorf': the exact "Zbloopindorf" (ts hit) must rank above the
  -- typo sibling "Zbloopindorff" (trigram-only).
  select id into first_id from search_titles('dddd0001-0000-4000-8000-000000000001','zbloopindorf',50) limit 1;
  if first_id <> 'dddd0002-0000-4000-8000-000000000501' then
    raise exception 'P6h FAIL — exact match did not rank first (got %)', first_id;
  end if;
  select count(*) into typo_present from search_titles('dddd0001-0000-4000-8000-000000000001','zbloopindorf',50)
    where id='dddd0002-0000-4000-8000-000000000502';
  if typo_present <> 1 then raise exception 'P6h FAIL — the fuzzy match was not returned at all'; end if;
  raise notice 'P6h PASS — exact/prefix ts match outranks the typo-only trigram match';
end $$;

-- ---------------------------------------------------------------------------
-- P6i (schema half) — the local result count that drives shouldFallBackExternal:
-- the unique token matches only the two fixtures (< N = 5 for Titles) → the edge
-- fn would fire the non-blocking external fallback.
-- ---------------------------------------------------------------------------
do $$
declare local_n int;
begin
  select count(*) into local_n from search_titles('dddd0001-0000-4000-8000-000000000001','zbloopindorf',50);
  if local_n < 1 then raise exception 'P6i FAIL — the rare term matched no local titles'; end if;
  if local_n >= 5 then raise exception 'P6i FAIL — sparse-count guard wrong (count % not < titles threshold 5)', local_n; end if;
  raise notice 'P6i PASS — sparse local count (% < 5) is what triggers the external fallback', local_n;
end $$;

rollback;

\echo 'test-search-relevance OK'
