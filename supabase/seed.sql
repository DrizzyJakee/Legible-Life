-- Legible Life — Phase 1 seed data.
--
-- Deterministic demo dataset for local development. Idempotent via
-- `on conflict do nothing`. Threshold targets (asserted by
-- scripts/db-assert-seed.sql):
--   - ≥ 5 profiles
--   - ≥ 40 items spanning every MVP category (≥ 1 each)
--   - ≥ 25 ratings of mixed visibility
--   - ≥ 5 rankings, each with ≥ 3 ranking_items
--   - ≥ 3 accolade definitions with non-empty `rule` JSON
--
-- Profile rows reference auth.users; we seed minimal auth.users entries
-- alongside so the FK is satisfied. These test users are not intended for
-- real authentication; the encrypted_password value is a placeholder.

-- =============================================================================
-- 1. auth.users + profiles
-- =============================================================================

insert into auth.users (
  id, instance_id, aud, role, email, encrypted_password,
  email_confirmed_at, created_at, updated_at,
  raw_app_meta_data, raw_user_meta_data, is_super_admin
) values
  ('aaaa1111-1111-4111-8111-111111111111', '00000000-0000-0000-0000-000000000000',
   'authenticated', 'authenticated', 'jake@legiblelife.dev',
   '$2a$10$placeholder.bcrypt.hash.not.real.do.not.use', now(), now(), now(),
   '{"provider":"email","providers":["email"]}'::jsonb, '{}'::jsonb, false),
  ('aaaa2222-2222-4222-8222-222222222222', '00000000-0000-0000-0000-000000000000',
   'authenticated', 'authenticated', 'sophie@legiblelife.dev',
   '$2a$10$placeholder.bcrypt.hash.not.real.do.not.use', now(), now(), now(),
   '{"provider":"email","providers":["email"]}'::jsonb, '{}'::jsonb, false),
  ('aaaa3333-3333-4333-8333-333333333333', '00000000-0000-0000-0000-000000000000',
   'authenticated', 'authenticated', 'alex@legiblelife.dev',
   '$2a$10$placeholder.bcrypt.hash.not.real.do.not.use', now(), now(), now(),
   '{"provider":"email","providers":["email"]}'::jsonb, '{}'::jsonb, false),
  ('aaaa4444-4444-4444-8444-444444444444', '00000000-0000-0000-0000-000000000000',
   'authenticated', 'authenticated', 'maya@legiblelife.dev',
   '$2a$10$placeholder.bcrypt.hash.not.real.do.not.use', now(), now(), now(),
   '{"provider":"email","providers":["email"]}'::jsonb, '{}'::jsonb, false),
  ('aaaa5555-5555-4555-8555-555555555555', '00000000-0000-0000-0000-000000000000',
   'authenticated', 'authenticated', 'sarah@legiblelife.dev',
   '$2a$10$placeholder.bcrypt.hash.not.real.do.not.use', now(), now(), now(),
   '{"provider":"email","providers":["email"]}'::jsonb, '{}'::jsonb, false)
on conflict (id) do nothing;

insert into profiles (id, username, display_name, bio, location_label, default_visibility, is_creator) values
  ('aaaa1111-1111-4111-8111-111111111111', 'jake', 'Jake Miller',
   'Cinema, NYC dinners, and good books.', 'NYC', 'friends', true),
  ('aaaa2222-2222-4222-8222-222222222222', 'sophie', 'Sophie Chen',
   'Italian food evangelist. Letterboxd power user.', 'NYC', 'friends', false),
  ('aaaa3333-3333-4333-8333-333333333333', 'alex', 'Alex Turner',
   'Sci-fi obsessive. Tracking everything I watch.', 'Brooklyn', 'public', false),
  ('aaaa4444-4444-4444-8444-444444444444', 'maya', 'Maya Shah',
   'Coffee, books, and quiet bars.', 'Brooklyn', 'friends', false),
  ('aaaa5555-5555-4555-8555-555555555555', 'sarah', 'Sarah Park',
   'Film and indie albums. Always recommending.', 'NYC', 'public', true)
on conflict (id) do nothing;

update profiles
set avatar_url = case id
  when 'aaaa1111-1111-4111-8111-111111111111' then 'https://i.pravatar.cc/160?u=legible-jake'
  when 'aaaa2222-2222-4222-8222-222222222222' then 'https://i.pravatar.cc/160?u=legible-sophie'
  when 'aaaa3333-3333-4333-8333-333333333333' then 'https://i.pravatar.cc/160?u=legible-alex'
  when 'aaaa4444-4444-4444-8444-444444444444' then 'https://i.pravatar.cc/160?u=legible-maya'
  when 'aaaa5555-5555-4555-8555-555555555555' then 'https://i.pravatar.cc/160?u=legible-sarah'
  else avatar_url
end
where id in (
  'aaaa1111-1111-4111-8111-111111111111',
  'aaaa2222-2222-4222-8222-222222222222',
  'aaaa3333-3333-4333-8333-333333333333',
  'aaaa4444-4444-4444-8444-444444444444',
  'aaaa5555-5555-4555-8555-555555555555'
);

-- =============================================================================
-- 2. items — ≥ 40 across all 12 MVP categories
-- =============================================================================

insert into items (id, category, title, subtitle, source, source_id, metadata) values
  -- movies (5)
  ('b001b001-0001-4001-8001-000000000001', 'movie', 'Dune: Part Two', '2024 · Sci-Fi Adventure', 'tmdb', '693134', '{"year":2024}'::jsonb),
  ('b001b001-0001-4001-8001-000000000002', 'movie', 'Inception', '2010 · Sci-Fi Thriller', 'tmdb', '27205', '{"year":2010}'::jsonb),
  ('b001b001-0001-4001-8001-000000000003', 'movie', 'Past Lives', '2023 · Romance Drama', 'tmdb', '666277', '{"year":2023}'::jsonb),
  ('b001b001-0001-4001-8001-000000000004', 'movie', 'Prisoners', '2013 · Mystery Thriller', 'tmdb', '146233', '{"year":2013}'::jsonb),
  ('b001b001-0001-4001-8001-000000000005', 'movie', 'The Departed', '2006 · Crime Drama', 'tmdb', '1422', '{"year":2006}'::jsonb),
  -- shows (4)
  ('b002b002-0002-4002-8002-000000000001', 'show', 'Succession', '2018–2023 · Drama', 'tmdb', '76331', '{}'::jsonb),
  ('b002b002-0002-4002-8002-000000000002', 'show', 'Severance', '2022– · Sci-Fi Thriller', 'tmdb', '95396', '{}'::jsonb),
  ('b002b002-0002-4002-8002-000000000003', 'show', 'The Bear', '2022– · Drama Comedy', 'tmdb', '136315', '{}'::jsonb),
  ('b002b002-0002-4002-8002-000000000004', 'show', 'Better Call Saul', '2015–2022 · Crime Drama', 'tmdb', '60059', '{}'::jsonb),
  -- albums (4)
  ('b003b003-0003-4003-8003-000000000001', 'album', 'Blonde', 'Frank Ocean · 2016', 'spotify', '3mH6qwIy9crq0I9YQbOuDf', '{}'::jsonb),
  ('b003b003-0003-4003-8003-000000000002', 'album', 'In Rainbows', 'Radiohead · 2007', 'spotify', '5vkqYmiPBYLaalcmjujWxK', '{}'::jsonb),
  ('b003b003-0003-4003-8003-000000000003', 'album', 'To Pimp a Butterfly', 'Kendrick Lamar · 2015', 'spotify', '7ycBtnsMtyVbbwTfJwRjSP', '{}'::jsonb),
  ('b003b003-0003-4003-8003-000000000004', 'album', 'Sound & Color', 'Alabama Shakes · 2015', 'spotify', '6f5wMQ7VlEnVbJC1HMrCPV', '{}'::jsonb),
  -- songs (3)
  ('b004b004-0004-4004-8004-000000000001', 'song', 'Pyramids', 'Frank Ocean', 'spotify', '4PhsKqMdgMEUSstTDAmMpg', '{}'::jsonb),
  ('b004b004-0004-4004-8004-000000000002', 'song', 'Weird Fishes/Arpeggi', 'Radiohead', 'spotify', '2QwObYpVfqvKZWtJBipL2u', '{}'::jsonb),
  ('b004b004-0004-4004-8004-000000000003', 'song', 'Alright', 'Kendrick Lamar', 'spotify', '3iVcZ5G6tvkXZkZKlMpIUs', '{}'::jsonb),
  -- books (5)
  ('b005b005-0005-4005-8005-000000000001', 'book', 'A Little Life', 'Hanya Yanagihara · 2015', 'google_books', 'OZAfBQAAQBAJ', '{}'::jsonb),
  ('b005b005-0005-4005-8005-000000000002', 'book', 'The Overstory', 'Richard Powers · 2018', 'google_books', 'nfNNDwAAQBAJ', '{}'::jsonb),
  ('b005b005-0005-4005-8005-000000000003', 'book', 'Pachinko', 'Min Jin Lee · 2017', 'google_books', 'aIVrDgAAQBAJ', '{}'::jsonb),
  ('b005b005-0005-4005-8005-000000000004', 'book', 'Trust', 'Hernan Diaz · 2022', 'google_books', '7XdvEAAAQBAJ', '{}'::jsonb),
  ('b005b005-0005-4005-8005-000000000005', 'book', 'Sea of Tranquility', 'Emily St. John Mandel · 2022', 'google_books', 'k9I4EAAAQBAJ', '{}'::jsonb),
  -- restaurants (5)
  ('b006b006-0006-4006-8006-000000000001', 'restaurant', 'Via Carota', 'West Village, NYC', 'google_places', 'ChIJ_VQ_iV1ZwokRWLR_5o', '{"city":"New York","cuisine":"Italian"}'::jsonb),
  ('b006b006-0006-4006-8006-000000000002', 'restaurant', 'The River Café', 'Brooklyn, NY', 'google_places', 'ChIJrxx2x21bwokR1lZD9JCfvDk', '{"city":"Brooklyn"}'::jsonb),
  ('b006b006-0006-4006-8006-000000000003', 'restaurant', 'Dante', 'Greenwich Village, NY', 'google_places', 'ChIJBzCmDP1ZwokRRZQVk9j0PrI', '{"city":"New York","cuisine":"Italian"}'::jsonb),
  ('b006b006-0006-4006-8006-000000000004', 'restaurant', 'Joe''s Pizza', 'Greenwich Village, NY', 'google_places', 'ChIJP9NbCv9ZwokRcdyTl-1JzL0', '{"city":"New York","cuisine":"Pizza"}'::jsonb),
  ('b006b006-0006-4006-8006-000000000005', 'restaurant', 'Lucali', 'Carroll Gardens, Brooklyn', 'google_places', 'ChIJK2WkOM5bwokRb5Tnf2K3MAg', '{"city":"Brooklyn","cuisine":"Pizza"}'::jsonb),
  -- bars (4)
  ('b007b007-0007-4007-8007-000000000001', 'bar', 'Attaboy', 'Lower East Side, NYC', 'google_places', 'ChIJ-c4-w8VZwokRC_a0DkPp7v0', '{"city":"New York"}'::jsonb),
  ('b007b007-0007-4007-8007-000000000002', 'bar', 'Maison Premiere', 'Williamsburg, Brooklyn', 'google_places', 'ChIJiXNn9TBawokR0Z6FjQNJYP4', '{"city":"Brooklyn"}'::jsonb),
  ('b007b007-0007-4007-8007-000000000003', 'bar', 'Death & Co', 'East Village, NYC', 'google_places', 'ChIJlQILGtVZwokRgyJ4nMt7yKE', '{"city":"New York"}'::jsonb),
  ('b007b007-0007-4007-8007-000000000004', 'bar', 'Clover Club', 'Cobble Hill, Brooklyn', 'google_places', 'ChIJgz5pV85bwokRMjGsmAjEhUw', '{"city":"Brooklyn"}'::jsonb),
  -- places (4)
  ('b008b008-0008-4008-8008-000000000001', 'place', 'The High Line', 'Manhattan, NYC', 'google_places', 'ChIJSU5q5R1ZwokRl1pPCRDi6Po', '{"city":"New York"}'::jsonb),
  ('b008b008-0008-4008-8008-000000000002', 'place', 'Prospect Park', 'Brooklyn, NY', 'google_places', 'ChIJlxxTMOpbwokRfqM5atQXcZk', '{"city":"Brooklyn"}'::jsonb),
  ('b008b008-0008-4008-8008-000000000003', 'place', 'The Metropolitan Museum of Art', 'Upper East Side, NYC', 'google_places', 'ChIJb8Jg9pZYwokR-qHGtJDI9JM', '{"city":"New York"}'::jsonb),
  ('b008b008-0008-4008-8008-000000000004', 'place', 'Brooklyn Bridge Park', 'Brooklyn, NY', 'google_places', 'ChIJYTN9T-5bwokRpmFu_qXM-IM', '{"city":"Brooklyn"}'::jsonb),
  -- events (2)
  ('b009b009-0009-4009-8009-000000000001', 'event', 'NYFF 2024 Opening Night', 'Lincoln Center · Sep 2024', 'user_created', null, '{}'::jsonb),
  ('b009b009-0009-4009-8009-000000000002', 'event', 'Brooklyn Book Festival', 'Brooklyn Borough Hall · Oct 2024', 'user_created', null, '{}'::jsonb),
  -- podcasts (2)
  ('b00ab00a-000a-400a-800a-000000000001', 'podcast', 'Acquired', 'Ben Gilbert & David Rosenthal', 'user_created', 'acquired', '{}'::jsonb),
  ('b00ab00a-000a-400a-800a-000000000002', 'podcast', 'The Daily', 'The New York Times', 'user_created', 'the-daily', '{}'::jsonb),
  -- games (1)
  ('b00bb00b-000b-400b-800b-000000000001', 'game', 'Elden Ring', 'FromSoftware · 2022', 'user_created', 'elden-ring', '{}'::jsonb),
  -- other (1)
  ('b00cb00c-000c-400c-800c-000000000001', 'other', 'Sleep No More', 'Immersive theatre, NYC', 'user_created', 'sleep-no-more', '{}'::jsonb)
on conflict (id) do nothing;

update items
set image_url = case id
  when 'b001b001-0001-4001-8001-000000000001' then 'https://image.tmdb.org/t/p/w500/1pdfLvkbY9ohJlCjQH2CZjjYVvJ.jpg'
  when 'b001b001-0001-4001-8001-000000000002' then 'https://picsum.photos/seed/legible-inception/640/900'
  when 'b001b001-0001-4001-8001-000000000003' then 'https://picsum.photos/seed/legible-past-lives/640/900'
  when 'b001b001-0001-4001-8001-000000000004' then 'https://picsum.photos/seed/legible-prisoners/640/900'
  when 'b001b001-0001-4001-8001-000000000005' then 'https://picsum.photos/seed/legible-the-departed/640/900'
  when 'b002b002-0002-4002-8002-000000000001' then 'https://picsum.photos/seed/legible-succession/640/900'
  when 'b002b002-0002-4002-8002-000000000002' then 'https://image.tmdb.org/t/p/w500/lFf6LLrQjYldcZItzOkGmMMigP7.jpg'
  when 'b002b002-0002-4002-8002-000000000003' then 'https://picsum.photos/seed/legible-the-bear/640/900'
  when 'b003b003-0003-4003-8003-000000000001' then 'https://picsum.photos/seed/legible-blonde-album/900/900'
  when 'b005b005-0005-4005-8005-000000000001' then 'https://books.google.com/books/content?id=OZAfBQAAQBAJ&zoom=1'
  when 'b005b005-0005-4005-8005-000000000002' then 'https://picsum.photos/seed/legible-the-overstory/640/900'
  when 'b005b005-0005-4005-8005-000000000005' then 'https://picsum.photos/seed/legible-sea-of-tranquility/640/900'
  when 'b006b006-0006-4006-8006-000000000001' then 'https://picsum.photos/seed/legible-via-carota/900/900'
  when 'b006b006-0006-4006-8006-000000000003' then 'https://picsum.photos/seed/legible-dante-nyc/900/900'
  when 'b006b006-0006-4006-8006-000000000004' then 'https://picsum.photos/seed/legible-joes-pizza/900/900'
  when 'b006b006-0006-4006-8006-000000000005' then 'https://picsum.photos/seed/legible-lucali/900/900'
  when 'b007b007-0007-4007-8007-000000000001' then 'https://picsum.photos/seed/legible-attaboy/900/900'
  when 'b007b007-0007-4007-8007-000000000003' then 'https://picsum.photos/seed/legible-death-and-co/900/900'
  when 'b008b008-0008-4008-8008-000000000001' then 'https://picsum.photos/seed/legible-high-line/900/900'
  when 'b008b008-0008-4008-8008-000000000002' then 'https://picsum.photos/seed/legible-prospect-park/900/900'
  when 'b008b008-0008-4008-8008-000000000003' then 'https://picsum.photos/seed/legible-met-museum/900/900'
  when 'b008b008-0008-4008-8008-000000000004' then 'https://picsum.photos/seed/legible-brooklyn-bridge-park/900/900'
  else image_url
end
where id in (
  'b001b001-0001-4001-8001-000000000001',
  'b001b001-0001-4001-8001-000000000002',
  'b001b001-0001-4001-8001-000000000003',
  'b001b001-0001-4001-8001-000000000004',
  'b001b001-0001-4001-8001-000000000005',
  'b002b002-0002-4002-8002-000000000001',
  'b002b002-0002-4002-8002-000000000002',
  'b002b002-0002-4002-8002-000000000003',
  'b003b003-0003-4003-8003-000000000001',
  'b005b005-0005-4005-8005-000000000001',
  'b005b005-0005-4005-8005-000000000002',
  'b005b005-0005-4005-8005-000000000005',
  'b006b006-0006-4006-8006-000000000001',
  'b006b006-0006-4006-8006-000000000003',
  'b006b006-0006-4006-8006-000000000004',
  'b006b006-0006-4006-8006-000000000005',
  'b007b007-0007-4007-8007-000000000001',
  'b007b007-0007-4007-8007-000000000003',
  'b008b008-0008-4008-8008-000000000001',
  'b008b008-0008-4008-8008-000000000002',
  'b008b008-0008-4008-8008-000000000003',
  'b008b008-0008-4008-8008-000000000004'
);

-- =============================================================================
-- 3. ratings — ≥ 25 mixed visibility
-- =============================================================================

insert into ratings (id, user_id, item_id, rating_value, review_text, visibility, experienced_at) values
  -- Jake's ratings (10)
  ('c001c001-0001-4001-8001-000000000001', 'aaaa1111-1111-4111-8111-111111111111', 'b001b001-0001-4001-8001-000000000001', 4.5, 'Epic filmmaking. Denis Villeneuve outdid himself.', 'public', now()),
  ('c001c001-0001-4001-8001-000000000002', 'aaaa1111-1111-4111-8111-111111111111', 'b001b001-0001-4001-8001-000000000002', 5.0, 'Still rewatch it every year.', 'friends', now()),
  ('c001c001-0001-4001-8001-000000000003', 'aaaa1111-1111-4111-8111-111111111111', 'b006b006-0006-4006-8006-000000000001', 4.5, 'Still my favorite in the city.', 'public', now()),
  ('c001c001-0001-4001-8001-000000000004', 'aaaa1111-1111-4111-8111-111111111111', 'b006b006-0006-4006-8006-000000000003', 4.0, 'Romantic ambience.', 'friends', now()),
  ('c001c001-0001-4001-8001-000000000005', 'aaaa1111-1111-4111-8111-111111111111', 'b007b007-0007-4007-8007-000000000001', 4.5, 'Best cocktail program in Manhattan.', 'public', now()),
  ('c001c001-0001-4001-8001-000000000006', 'aaaa1111-1111-4111-8111-111111111111', 'b003b003-0003-4003-8003-000000000001', 5.0, null, 'public', now()),
  ('c001c001-0001-4001-8001-000000000007', 'aaaa1111-1111-4111-8111-111111111111', 'b005b005-0005-4005-8005-000000000001', 4.5, 'Devastating. Beautifully written.', 'friends', now()),
  ('c001c001-0001-4001-8001-000000000008', 'aaaa1111-1111-4111-8111-111111111111', 'b002b002-0002-4002-8002-000000000001', 5.0, 'The dialogue. The pacing. Perfect.', 'public', now()),
  ('c001c001-0001-4001-8001-000000000009', 'aaaa1111-1111-4111-8111-111111111111', 'b002b002-0002-4002-8002-000000000003', 4.5, null, 'friends', now()),
  ('c001c001-0001-4001-8001-00000000000a', 'aaaa1111-1111-4111-8111-111111111111', 'b008b008-0008-4008-8008-000000000003', 4.0, null, 'public', now()),
  -- Sophie's ratings (6)
  ('c002c002-0002-4002-8002-000000000001', 'aaaa2222-2222-4222-8222-222222222222', 'b006b006-0006-4006-8006-000000000001', 5.0, 'Perfect pasta, intimate vibes, incredible service.', 'public', now()),
  ('c002c002-0002-4002-8002-000000000002', 'aaaa2222-2222-4222-8222-222222222222', 'b006b006-0006-4006-8006-000000000005', 4.5, 'Worth the wait.', 'public', now()),
  ('c002c002-0002-4002-8002-000000000003', 'aaaa2222-2222-4222-8222-222222222222', 'b001b001-0001-4001-8001-000000000001', 4.0, 'Visually stunning.', 'friends', now()),
  ('c002c002-0002-4002-8002-000000000004', 'aaaa2222-2222-4222-8222-222222222222', 'b005b005-0005-4005-8005-000000000003', 4.5, null, 'private', now()),
  ('c002c002-0002-4002-8002-000000000005', 'aaaa2222-2222-4222-8222-222222222222', 'b003b003-0003-4003-8003-000000000004', 4.0, null, 'friends', now()),
  ('c002c002-0002-4002-8002-000000000006', 'aaaa2222-2222-4222-8222-222222222222', 'b007b007-0007-4007-8007-000000000004', 4.5, 'Elegant and welcoming.', 'public', now()),
  -- Alex's ratings (5)
  ('c003c003-0003-4003-8003-000000000001', 'aaaa3333-3333-4333-8333-333333333333', 'b001b001-0001-4001-8001-000000000001', 5.0, 'The sandworm scene gave me chills.', 'public', now()),
  ('c003c003-0003-4003-8003-000000000002', 'aaaa3333-3333-4333-8333-333333333333', 'b002b002-0002-4002-8002-000000000002', 5.0, 'Mind-bending.', 'public', now()),
  ('c003c003-0003-4003-8003-000000000003', 'aaaa3333-3333-4333-8333-333333333333', 'b001b001-0001-4001-8001-000000000004', 4.5, 'Underrated.', 'public', now()),
  ('c003c003-0003-4003-8003-000000000004', 'aaaa3333-3333-4333-8333-333333333333', 'b00bb00b-000b-400b-800b-000000000001', 5.0, 'Cleared my schedule for a month.', 'friends', now()),
  ('c003c003-0003-4003-8003-000000000005', 'aaaa3333-3333-4333-8333-333333333333', 'b00ab00a-000a-400a-800a-000000000001', 4.5, null, 'public', now()),
  -- Maya's ratings (4)
  ('c004c004-0004-4004-8004-000000000001', 'aaaa4444-4444-4444-8444-444444444444', 'b005b005-0005-4005-8005-000000000002', 5.0, 'Reading this rewired how I see forests.', 'public', now()),
  ('c004c004-0004-4004-8004-000000000002', 'aaaa4444-4444-4444-8444-444444444444', 'b005b005-0005-4005-8005-000000000005', 4.5, null, 'friends', now()),
  ('c004c004-0004-4004-8004-000000000003', 'aaaa4444-4444-4444-8444-444444444444', 'b008b008-0008-4008-8008-000000000004', 5.0, 'Sunset walks are unbeatable.', 'public', now()),
  ('c004c004-0004-4004-8004-000000000004', 'aaaa4444-4444-4444-8444-444444444444', 'b007b007-0007-4007-8007-000000000003', 4.0, null, 'private', now()),
  -- Sarah's ratings (3)
  ('c005c005-0005-4005-8005-000000000001', 'aaaa5555-5555-4555-8555-555555555555', 'b001b001-0001-4001-8001-000000000003', 4.5, 'Quietly devastating.', 'public', now()),
  ('c005c005-0005-4005-8005-000000000002', 'aaaa5555-5555-4555-8555-555555555555', 'b003b003-0003-4003-8003-000000000001', 5.0, null, 'public', now()),
  ('c005c005-0005-4005-8005-000000000003', 'aaaa5555-5555-4555-8555-555555555555', 'b005b005-0005-4005-8005-000000000004', 4.0, 'Audacious structure.', 'friends', now())
on conflict (id) do nothing;
-- Total ratings: 10 + 6 + 5 + 4 + 3 = 28

-- =============================================================================
-- 4. rankings + ranking_items — ≥ 5 rankings each with ≥ 3 items
-- =============================================================================

insert into rankings (id, user_id, title, slug, description, category, visibility, is_featured_on_profile, featured_by_legible) values
  ('d001d001-0001-4001-8001-000000000001', 'aaaa1111-1111-4111-8111-111111111111',
   'Jake''s Top NYC Date Spots', 'jakes-top-nyc-date-spots',
   'My favorite places in NYC for a great date.', 'restaurant', 'public', true, true),
  ('d001d001-0001-4001-8001-000000000002', 'aaaa1111-1111-4111-8111-111111111111',
   'Best Sci-Fi Movies', 'best-sci-fi-movies', 'Top 5 sci-fi movies of all time.',
   'movie', 'public', true, false),
  ('d002d002-0002-4002-8002-000000000001', 'aaaa2222-2222-4222-8222-222222222222',
   'Hidden Gems in NYC', 'hidden-gems-in-nyc', 'Restaurants I keep going back to.',
   'restaurant', 'public', false, true),
  ('d003d003-0003-4003-8003-000000000001', 'aaaa3333-3333-4333-8333-333333333333',
   'Best Sci-Fi Movies', 'best-sci-fi-movies-alex', 'My personal sci-fi canon.',
   'movie', 'public', true, false),
  ('d004d004-0004-4004-8004-000000000001', 'aaaa4444-4444-4444-8444-444444444444',
   'Best Coffee Shops', 'best-coffee-shops', 'Quiet, well-lit, good drinks.',
   'place', 'friends', false, false)
on conflict (id) do nothing;

update rankings
set cover_image_url = case id
  when 'd001d001-0001-4001-8001-000000000001' then 'https://picsum.photos/seed/legible-date-spots-list/900/900'
  when 'd001d001-0001-4001-8001-000000000002' then 'https://picsum.photos/seed/legible-sci-fi-list/900/900'
  when 'd002d002-0002-4002-8002-000000000001' then 'https://picsum.photos/seed/legible-hidden-gems-list/900/900'
  when 'd003d003-0003-4003-8003-000000000001' then 'https://picsum.photos/seed/legible-alex-sci-fi-list/900/900'
  when 'd004d004-0004-4004-8004-000000000001' then 'https://picsum.photos/seed/legible-coffee-shops-list/900/900'
  else cover_image_url
end
where id in (
  'd001d001-0001-4001-8001-000000000001',
  'd001d001-0001-4001-8001-000000000002',
  'd002d002-0002-4002-8002-000000000001',
  'd003d003-0003-4003-8003-000000000001',
  'd004d004-0004-4004-8004-000000000001'
);

insert into ranking_items (id, ranking_id, item_id, position, note) values
  -- Jake's Top NYC Date Spots (5 items)
  ('e001e001-0001-4001-8001-000000000001', 'd001d001-0001-4001-8001-000000000001', 'b006b006-0006-4006-8006-000000000002', 1, 'Iconic views, perfect for special occasions.'),
  ('e001e001-0001-4001-8001-000000000002', 'd001d001-0001-4001-8001-000000000001', 'b006b006-0006-4006-8006-000000000001', 2, 'Warm, intimate, always a great choice.'),
  ('e001e001-0001-4001-8001-000000000003', 'd001d001-0001-4001-8001-000000000001', 'b006b006-0006-4006-8006-000000000003', 3, 'Romantic ambience and amazing cocktails.'),
  ('e001e001-0001-4001-8001-000000000004', 'd001d001-0001-4001-8001-000000000001', 'b007b007-0007-4007-8007-000000000003', 4, 'After-dinner classic.'),
  ('e001e001-0001-4001-8001-000000000005', 'd001d001-0001-4001-8001-000000000001', 'b007b007-0007-4007-8007-000000000004', 5, 'Cocktails in Cobble Hill.'),
  -- Jake's Best Sci-Fi Movies (5 items — also a "Top 5")
  ('e001e001-0001-4001-8001-000000000006', 'd001d001-0001-4001-8001-000000000002', 'b001b001-0001-4001-8001-000000000001', 1, null),
  ('e001e001-0001-4001-8001-000000000007', 'd001d001-0001-4001-8001-000000000002', 'b002b002-0002-4002-8002-000000000002', 2, null),
  ('e001e001-0001-4001-8001-000000000008', 'd001d001-0001-4001-8001-000000000002', 'b001b001-0001-4001-8001-000000000002', 3, null),
  ('e001e001-0001-4001-8001-000000000009', 'd001d001-0001-4001-8001-000000000002', 'b001b001-0001-4001-8001-000000000004', 4, null),
  ('e001e001-0001-4001-8001-00000000000a', 'd001d001-0001-4001-8001-000000000002', 'b001b001-0001-4001-8001-000000000005', 5, null),
  -- Sophie's Hidden Gems (3 items)
  ('e002e002-0002-4002-8002-000000000001', 'd002d002-0002-4002-8002-000000000001', 'b006b006-0006-4006-8006-000000000005', 1, 'Worth the wait.'),
  ('e002e002-0002-4002-8002-000000000002', 'd002d002-0002-4002-8002-000000000001', 'b006b006-0006-4006-8006-000000000003', 2, null),
  ('e002e002-0002-4002-8002-000000000003', 'd002d002-0002-4002-8002-000000000001', 'b006b006-0006-4006-8006-000000000004', 3, null),
  -- Alex's Sci-Fi Canon (4 items)
  ('e003e003-0003-4003-8003-000000000001', 'd003d003-0003-4003-8003-000000000001', 'b001b001-0001-4001-8001-000000000001', 1, null),
  ('e003e003-0003-4003-8003-000000000002', 'd003d003-0003-4003-8003-000000000001', 'b001b001-0001-4001-8001-000000000002', 2, null),
  ('e003e003-0003-4003-8003-000000000003', 'd003d003-0003-4003-8003-000000000001', 'b002b002-0002-4002-8002-000000000002', 3, null),
  ('e003e003-0003-4003-8003-000000000004', 'd003d003-0003-4003-8003-000000000001', 'b001b001-0001-4001-8001-000000000004', 4, null),
  -- Maya's Best Coffee Shops — note: items are places, not restaurants
  ('e004e004-0004-4004-8004-000000000001', 'd004d004-0004-4004-8004-000000000001', 'b008b008-0008-4008-8008-000000000001', 1, 'Walk and pause.'),
  ('e004e004-0004-4004-8004-000000000002', 'd004d004-0004-4004-8004-000000000001', 'b008b008-0008-4008-8008-000000000002', 2, null),
  ('e004e004-0004-4004-8004-000000000003', 'd004d004-0004-4004-8004-000000000001', 'b008b008-0008-4008-8008-000000000004', 3, null)
on conflict (id) do nothing;

-- =============================================================================
-- 5. accolade definitions — ≥ 3 with non-empty rule JSON
-- =============================================================================

-- Phase 9 rule shape: { requirements: [ {kind, ...fields, threshold}... ],
-- xp_threshold }. requirements[0] is the family's primary XP metric; every
-- requirement gates the level. `family` groups the per-level rows.
insert into accolades (id, key, name, description, category, level, family, rule, icon_key) values
  ('f001f001-0001-4001-8001-000000000001', 'movie_critic_l1', 'Movie Critic',
   'Rate 25 movies.', 'movie', 1, 'movie_critic',
   '{"requirements":[{"kind":"rate_count","category":"movie","threshold":25}],"xp_threshold":250}'::jsonb,
   'movie-critic'),
  ('f001f001-0001-4001-8001-000000000007', 'movie_critic_l2', 'Movie Critic',
   'Rate 75 movies and write 10 movie reviews.', 'movie', 2, 'movie_critic',
   '{"requirements":[{"kind":"rate_count","category":"movie","threshold":75},{"kind":"review_count","category":"movie","threshold":10}],"xp_threshold":750}'::jsonb,
   'movie-critic'),
  ('f001f001-0001-4001-8001-000000000002', 'book_worm_l1', 'Book Worm',
   'Rate 10 books.', 'book', 1, 'book_worm',
   '{"requirements":[{"kind":"rate_count","category":"book","threshold":10}],"xp_threshold":100}'::jsonb,
   'book-worm'),
  ('f001f001-0001-4001-8001-000000000003', 'food_connoisseur_l1', 'Food Connoisseur',
   'Rate 10 restaurants or bars.', 'food', 1, 'food_connoisseur',
   '{"requirements":[{"kind":"rate_count_any","categories":["restaurant","bar"],"threshold":10}],"xp_threshold":100}'::jsonb,
   'food-connoisseur'),
  ('f001f001-0001-4001-8001-000000000004', 'list_maker_l1', 'List Maker',
   'Create 3 lists.', null, 1, 'list_maker',
   '{"requirements":[{"kind":"ranking_count","threshold":3}],"xp_threshold":75}'::jsonb,
   'list-maker'),
  ('f001f001-0001-4001-8001-000000000005', 'trusted_reviewer_l1', 'Trusted Reviewer',
   'Receive 10 saves from friends.', null, 1, 'trusted_reviewer',
   '{"requirements":[{"kind":"saves_received_from_friends","threshold":10}],"xp_threshold":100}'::jsonb,
   'trusted-reviewer'),
  ('f001f001-0001-4001-8001-000000000006', 'hidden_gem_finder_l1', 'Hidden Gem Finder',
   'Receive 5 saves on items with low global rating count.', null, 1, 'hidden_gem_finder',
   '{"requirements":[{"kind":"saves_on_low_global_items","low_threshold_count":10,"threshold":5}],"xp_threshold":75}'::jsonb,
   'hidden-gem-finder')
on conflict (id) do nothing;

-- =============================================================================
-- 6. item_stats + user_stats skeleton — zeroed; Phase 3 recomputes on events
-- =============================================================================

insert into item_stats (item_id)
select id from items
on conflict (item_id) do nothing;

insert into user_stats (user_id)
select id from profiles
on conflict (user_id) do nothing;

-- =============================================================================
-- 7. Phase 5 feed supply — accolade activity_events + a few interactions so the
-- Home feed renders all three card types (rating events come from the 0019
-- trigger; **created_list events come from the Phase-7 0028
-- sync_ranking_activity trigger** — one per seeded ranking, so no manual inserts
-- here) and FYP has scorable public supply. Explicit ids + on-conflict keep this
-- idempotent; the rating-event ids are resolved by SELECT.
-- =============================================================================

-- earned_accolade: a couple of users earned Movie Critic L1 (level in metadata).
-- Family-anchored on the L1 row; threshold = the next level (L2 = 750 XP).
insert into user_accolades (user_id, accolade_id, progress, threshold, level, earned_at) values
  ('aaaa1111-1111-4111-8111-111111111111', 'f001f001-0001-4001-8001-000000000001', 260, 750, 1, now()),
  ('aaaa3333-3333-4333-8333-333333333333', 'f001f001-0001-4001-8001-000000000001', 260, 750, 1, now())
on conflict (user_id, accolade_id) do nothing;

insert into activity_events (id, actor_id, verb, target_type, target_id, visibility, metadata) values
  ('0ac20002-0002-4002-8002-000000000001', 'aaaa1111-1111-4111-8111-111111111111', 'earned_accolade', 'accolade', 'f001f001-0001-4001-8001-000000000001', 'public', '{"level":1}'::jsonb),
  ('0ac20002-0002-4002-8002-000000000002', 'aaaa3333-3333-4333-8333-333333333333', 'earned_accolade', 'accolade', 'f001f001-0001-4001-8001-000000000001', 'public', '{"level":1}'::jsonb)
on conflict (id) do nothing;

-- A few likes on public rating posts (resolve the trigger-made event ids).
insert into reactions (user_id, target_type, target_id, reaction_type)
select r.user_id, 'activity_event', ae.id, 'like'
from (values
  ('aaaa2222-2222-4222-8222-222222222222'::uuid, 'c001c001-0001-4001-8001-000000000001'::uuid),
  ('aaaa3333-3333-4333-8333-333333333333'::uuid, 'c001c001-0001-4001-8001-000000000001'::uuid),
  ('aaaa4444-4444-4444-8444-444444444444'::uuid, 'c001c001-0001-4001-8001-000000000008'::uuid),
  ('aaaa1111-1111-4111-8111-111111111111'::uuid, 'c003c003-0003-4003-8003-000000000001'::uuid)
) as r(user_id, rating_id)
join activity_events ae on ae.target_type = 'rating' and ae.target_id = r.rating_id
on conflict (user_id, target_type, target_id, reaction_type) do nothing;

-- A couple of comments on public rating posts (explicit ids for idempotency).
insert into comments (id, user_id, target_type, target_id, body)
select c.id, c.user_id, 'activity_event', ae.id, c.body
from (values
  ('0c0a0001-0001-4001-8001-000000000001'::uuid, 'aaaa2222-2222-4222-8222-222222222222'::uuid, 'c001c001-0001-4001-8001-000000000001'::uuid, 'Adding this to my watchlist!'),
  ('0c0a0001-0001-4001-8001-000000000002'::uuid, 'aaaa3333-3333-4333-8333-333333333333'::uuid, 'c001c001-0001-4001-8001-000000000001'::uuid, 'Completely agree, the cinematography is unreal.')
) as c(id, user_id, rating_id, body)
join activity_events ae on ae.target_type = 'rating' and ae.target_id = c.rating_id
on conflict (id) do nothing;

-- Saves from a friend's post (item save with discovery-loop attribution).
insert into saves (user_id, target_type, target_id, source_user_id, source_activity_id)
select s.user_id, 'item', s.item_id, s.source_user_id, ae.id
from (values
  ('aaaa2222-2222-4222-8222-222222222222'::uuid, 'b001b001-0001-4001-8001-000000000001'::uuid, 'aaaa1111-1111-4111-8111-111111111111'::uuid, 'c001c001-0001-4001-8001-000000000001'::uuid),
  ('aaaa4444-4444-4444-8444-444444444444'::uuid, 'b002b002-0002-4002-8002-000000000001'::uuid, 'aaaa1111-1111-4111-8111-111111111111'::uuid, 'c001c001-0001-4001-8001-000000000008'::uuid)
) as s(user_id, item_id, source_user_id, rating_id)
join activity_events ae on ae.target_type = 'rating' and ae.target_id = s.rating_id
on conflict (user_id, target_type, target_id) do nothing;

-- =============================================================================
-- 8. Phase 6 search supply — extra searchable people + Titles/Places items so
-- the live five-tab Search (M-search-e2e) has fresh material. Purely additive:
-- the generated tsvector columns (0026) auto-populate; db:assert-seed thresholds
-- are unaffected (more profiles/items only). The automated relevance/RLS gates
-- use their own BEGIN…ROLLBACK fixtures, not this seed.
-- =============================================================================
insert into auth.users (
  id, instance_id, aud, role, email, encrypted_password,
  email_confirmed_at, created_at, updated_at,
  raw_app_meta_data, raw_user_meta_data, is_super_admin
) values
  ('aaaa6666-6666-4666-8666-666666666666', '00000000-0000-0000-0000-000000000000',
   'authenticated', 'authenticated', 'quill@legiblelife.dev',
   '$2a$10$placeholder.bcrypt.hash.not.real.do.not.use', now(), now(), now(),
   '{"provider":"email","providers":["email"]}'::jsonb, '{}'::jsonb, false),
  ('aaaa7777-7777-4777-8777-777777777777', '00000000-0000-0000-0000-000000000000',
   'authenticated', 'authenticated', 'nova@legiblelife.dev',
   '$2a$10$placeholder.bcrypt.hash.not.real.do.not.use', now(), now(), now(),
   '{"provider":"email","providers":["email"]}'::jsonb, '{}'::jsonb, false)
on conflict (id) do nothing;

insert into profiles (id, username, display_name, bio, location_label, default_visibility, is_creator) values
  ('aaaa6666-6666-4666-8666-666666666666', 'quill', 'Quill Marlowe',
   'List-maker at large.', 'NYC', 'public', true),
  ('aaaa7777-7777-4777-8777-777777777777', 'nova', 'Nova Beckett',
   'Bars and back rooms.', 'Brooklyn', 'public', false)
on conflict (id) do nothing;

insert into items (id, category, title, subtitle, source, source_id, location_lat, location_lng, city) values
  ('b006f001-0006-4006-8006-0000000006f1', 'movie', 'The Midnight Archive', '2024 · Thriller', 'user_created', null, null, null, null),
  ('b006f001-0006-4006-8006-0000000006f2', 'restaurant', 'Lantern and Larkspur', 'West Village', 'user_created', null, 40.7351, -74.0036, 'New York'),
  ('b006f001-0006-4006-8006-0000000006f3', 'bar', 'The Velvet Cellar', 'LES cocktail bar', 'user_created', null, 40.7189, -73.9886, 'New York')
on conflict (id) do nothing;

-- =============================================================================
-- 9. Phase 7 lists supply — a public places ranking with ≥ 2 geo items (the
-- List·Map demo, H8/H9) + a "Make My Version" clone (attribution demo, H4).
-- Additive; the 0028 trigger creates each new ranking's created_list event. Each
-- ranking has ≥ 3 items (db:assert-seed P1o). The featured-by-Legible rail (H7)
-- already has supply from §4 (d001…001, d002…001 carry featured_by_legible).
-- =============================================================================
insert into rankings (id, user_id, title, slug, description, category, visibility, is_featured_on_profile, featured_by_legible) values
  ('d005d005-0005-4005-8005-000000000001', 'aaaa1111-1111-4111-8111-111111111111',
   'NYC Date Night Map', 'nyc-date-night-map', 'Bars and tables worth the trip — flip to Map.',
   'restaurant', 'public', false, false)
on conflict (id) do nothing;

insert into ranking_items (id, ranking_id, item_id, position, note) values
  ('e005e005-0005-4005-8005-000000000001', 'd005d005-0005-4005-8005-000000000001', 'b006f001-0006-4006-8006-0000000006f2', 1, 'West Village, candlelit.'),
  ('e005e005-0005-4005-8005-000000000002', 'd005d005-0005-4005-8005-000000000001', 'b006f001-0006-4006-8006-0000000006f3', 2, 'LES cocktails.'),
  ('e005e005-0005-4005-8005-000000000003', 'd005d005-0005-4005-8005-000000000001', 'b006b006-0006-4006-8006-000000000001', 3, null)
on conflict (id) do nothing;

-- "Make My Version": Sophie clones Jake's Best Sci-Fi Movies; source attribution kept.
insert into rankings (id, user_id, title, slug, description, category, visibility, source_ranking_id, source_ranking_title) values
  ('d006d006-0006-4006-8006-000000000001', 'aaaa2222-2222-4222-8222-222222222222',
   'Best Sci-Fi Movies', 'best-sci-fi-movies-sophie', 'My take on Jake''s list.',
   'movie', 'public', 'd001d001-0001-4001-8001-000000000002', 'Best Sci-Fi Movies')
on conflict (id) do nothing;

update rankings
set cover_image_url = 'https://picsum.photos/seed/legible-sophie-sci-fi-list/900/900'
where id = 'd006d006-0006-4006-8006-000000000001';

insert into ranking_items (id, ranking_id, item_id, position, note) values
  ('e006e006-0006-4006-8006-000000000001', 'd006d006-0006-4006-8006-000000000001', 'b001b001-0001-4001-8001-000000000001', 1, null),
  ('e006e006-0006-4006-8006-000000000002', 'd006d006-0006-4006-8006-000000000001', 'b002b002-0002-4002-8002-000000000002', 2, null),
  ('e006e006-0006-4006-8006-000000000003', 'd006d006-0006-4006-8006-000000000001', 'b001b001-0001-4001-8001-000000000002', 3, null)
on conflict (id) do nothing;

-- =============================================================================
-- 10. Phase 8 profile-identity supply (project B5 / J1–J5). Additive.
--   - rating_tags on Jake's ratings → the Top Genres TAG path (≥ 3 tagged).
--   - curated Top 5 (movies, restaurants) for Jake → the curated-wins demo.
--   - Jake's taste_tags.
--   - a 6th profile "newbie" with zero ratings/lists → the B5 empty-state demo.
-- =============================================================================

-- Taste tags applied to ratings (the structured Top Genres signal).
insert into tags (id, name) values
  ('f8c00001-0000-4000-8000-000000000001', 'Sci-Fi'),
  ('f8c00001-0000-4000-8000-000000000002', 'Thriller'),
  ('f8c00001-0000-4000-8000-000000000003', 'Drama'),
  ('f8c00001-0000-4000-8000-000000000004', 'Soul'),
  ('f8c00001-0000-4000-8000-000000000005', 'Literary')
on conflict (id) do nothing;

-- Jake's rating_tags (5 ratings tagged → tag path engages; ≥ 3).
insert into rating_tags (rating_id, tag_id) values
  ('c001c001-0001-4001-8001-000000000001', 'f8c00001-0000-4000-8000-000000000001'), -- Dune → Sci-Fi
  ('c001c001-0001-4001-8001-000000000002', 'f8c00001-0000-4000-8000-000000000001'), -- Inception → Sci-Fi
  ('c001c001-0001-4001-8001-000000000002', 'f8c00001-0000-4000-8000-000000000002'), -- Inception → Thriller
  ('c001c001-0001-4001-8001-000000000007', 'f8c00001-0000-4000-8000-000000000005'), -- A Little Life → Literary
  ('c001c001-0001-4001-8001-000000000007', 'f8c00001-0000-4000-8000-000000000003'), -- A Little Life → Drama
  ('c001c001-0001-4001-8001-000000000006', 'f8c00001-0000-4000-8000-000000000004'), -- Blonde → Soul
  ('c001c001-0001-4001-8001-000000000008', 'f8c00001-0000-4000-8000-000000000003')  -- Succession → Drama
on conflict (rating_id, tag_id) do nothing;

-- Jake's curated Top 5 (movies + restaurants); albums/books/date_spots fall back.
insert into profile_top_items (user_id, surface, item_id, position) values
  ('aaaa1111-1111-4111-8111-111111111111', 'movies', 'b001b001-0001-4001-8001-000000000002', 1), -- Inception
  ('aaaa1111-1111-4111-8111-111111111111', 'movies', 'b001b001-0001-4001-8001-000000000001', 2), -- Dune
  ('aaaa1111-1111-4111-8111-111111111111', 'restaurants', 'b006b006-0006-4006-8006-000000000001', 1), -- Via Carota
  ('aaaa1111-1111-4111-8111-111111111111', 'restaurants', 'b006b006-0006-4006-8006-000000000003', 2)  -- Dante
on conflict (user_id, surface, position) do nothing;

-- Jake's taste identity tags (members of SUGGESTED_TASTE_TAGS).
update profiles
  set taste_tags = array['Cinematic', 'NYC Native', 'Food Explorer']
  where id = 'aaaa1111-1111-4111-8111-111111111111';

-- A 6th profile with nothing rated/listed → the B5 empty-profile demo target.
insert into auth.users (
  id, instance_id, aud, role, email, encrypted_password,
  email_confirmed_at, created_at, updated_at,
  raw_app_meta_data, raw_user_meta_data, is_super_admin
) values
  ('aaaa6666-6666-4666-8666-666666666666', '00000000-0000-0000-0000-000000000000',
   'authenticated', 'authenticated', 'newbie@legiblelife.dev',
   '$2a$10$placeholder.bcrypt.hash.not.real.do.not.use', now(), now(), now(),
   '{"provider":"email","providers":["email"]}'::jsonb, '{}'::jsonb, false)
on conflict (id) do nothing;

insert into profiles (id, username, display_name, bio, location_label, default_visibility, is_creator) values
  ('aaaa6666-6666-4666-8666-666666666666', 'newbie', 'New Bie', null, null, 'friends', false)
on conflict (id) do nothing;

-- 11. Phase 10 notifications supply (project L1–L4). Additive. Deterministic
-- inbox rows for Jake (recipient) spanning every locked tab — All / Likes /
-- Comments / Follows / Lists / Accolades — with one left unread so the bell
-- badge demos a non-zero count. notifications.target_id has no FK, so the target
-- ids are illustrative. A preferences row (all push categories on) for Jake.
insert into notifications (id, recipient_id, actor_id, type, target_type, target_id, metadata, read_at) values
  -- Likes tab
  ('cc000001-0001-4001-8001-000000000001', 'aaaa1111-1111-4111-8111-111111111111',
   'aaaa2222-2222-4222-8222-222222222222', 'like', 'activity_event',
   'dd000001-0001-4001-8001-000000000001', '{}'::jsonb, now() - interval '2 hours'),
  -- Comments tab (comment on a rating activity_event)
  ('cc000002-0002-4002-8002-000000000002', 'aaaa1111-1111-4111-8111-111111111111',
   'aaaa3333-3333-4333-8333-333333333333', 'comment', 'activity_event',
   'dd000002-0002-4002-8002-000000000002', '{}'::jsonb, now() - interval '3 hours'),
  -- Lists tab (comment on a ranking → routed to Lists by target_type)
  ('cc000003-0003-4003-8003-000000000003', 'aaaa1111-1111-4111-8111-111111111111',
   'aaaa4444-4444-4444-8444-444444444444', 'comment', 'ranking',
   'cccc1111-1111-4111-8111-111111111111', '{}'::jsonb, now() - interval '4 hours'),
  -- Lists tab (list remix)
  ('cc000004-0004-4004-8004-000000000004', 'aaaa1111-1111-4111-8111-111111111111',
   'aaaa5555-5555-4555-8555-555555555555', 'list_remix', 'ranking',
   'cccc2222-2222-4222-8222-222222222222',
   '{"title":"NYC Date Night Spots"}'::jsonb, now() - interval '5 hours'),
  -- Follows tab (follow)
  ('cc000005-0005-4005-8005-000000000005', 'aaaa1111-1111-4111-8111-111111111111',
   'aaaa2222-2222-4222-8222-222222222222', 'follow', 'profile',
   'aaaa2222-2222-4222-8222-222222222222', '{}'::jsonb, now() - interval '6 hours'),
  -- Follows tab (friend accept)
  ('cc000006-0006-4006-8006-000000000006', 'aaaa1111-1111-4111-8111-111111111111',
   'aaaa3333-3333-4333-8333-333333333333', 'friend_accept', 'profile',
   'aaaa3333-3333-4333-8333-333333333333', '{}'::jsonb, now() - interval '7 hours'),
  -- Accolades tab (system row, no actor)
  ('cc000007-0007-4007-8007-000000000007', 'aaaa1111-1111-4111-8111-111111111111',
   null, 'accolade_earned', 'accolade',
   'eeee1111-1111-4111-8111-111111111111',
   '{"name":"Movie Critic","level":1}'::jsonb, now() - interval '8 hours'),
  -- Follows tab (friend request) — UNREAD, drives the bell badge
  ('cc000008-0008-4008-8008-000000000008', 'aaaa1111-1111-4111-8111-111111111111',
   'aaaa4444-4444-4444-8444-444444444444', 'friend_request', 'profile',
   'aaaa4444-4444-4444-8444-444444444444', '{}'::jsonb, null)
on conflict (id) do nothing;

insert into notification_preferences (user_id, push_comments, push_friend_requests, push_accolades) values
  ('aaaa1111-1111-4111-8111-111111111111', true, true, true)
on conflict (user_id) do nothing;

-- =============================================================================
-- N. Make the seeded dev users actually sign-in-able
-- =============================================================================
-- The auth.users inserts above set a placeholder bcrypt and leave GoTrue's
-- token columns NULL. GoTrue scans those columns as NOT-NULL strings on every
-- auth request, so a NULL makes sign-in fail with a 500 "Database error
-- querying schema"; the placeholder password also can't be verified. Backfill
-- the token columns with '' and set a real, known dev password so a fresh
-- `supabase db reset` yields a working email/password login. Dev seed only —
-- every @legiblelife.dev user signs in with the password 'legible-dev'.
-- crypt()/gen_salt() come from pgcrypto (installed in the `extensions` schema).
update auth.users set
  confirmation_token         = coalesce(confirmation_token, ''),
  recovery_token             = coalesce(recovery_token, ''),
  email_change               = coalesce(email_change, ''),
  email_change_token_new     = coalesce(email_change_token_new, ''),
  email_change_token_current = coalesce(email_change_token_current, ''),
  phone_change               = coalesce(phone_change, ''),
  phone_change_token         = coalesce(phone_change_token, ''),
  reauthentication_token     = coalesce(reauthentication_token, ''),
  encrypted_password         = extensions.crypt('legible-dev', extensions.gen_salt('bf'))
where email like '%@legiblelife.dev';
