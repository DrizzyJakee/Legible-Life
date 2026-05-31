# ACCEPTANCE: phase-3-rating-vertical-slice

Every item is independently verifiable and gets a checkbox the `/goal` loop
ticks. Items map to project ACCEPTANCE **D1–D7** and partial **O3**
(`rating_created`)
([`../../project/ACCEPTANCE.md`](../../project/ACCEPTANCE.md)); the mapping per
item is noted in brackets. Most items are proven by automated VERIFY commands;
the live provider import and the full authenticated rate-with-photo round-trip
also reference manual checks (`M-provider-import`, `M-rate-e2e` — see
[`VERIFY.md`](VERIFY.md)).

> Scope note: Phase 3 is the **backend rating vertical only** (no mobile UI; no
> full Search UI; avatar-via-media moved to Phase 4) — see
> [`SPEC.md`](SPEC.md) §Decisions locked.

## Items: search, import, create-custom

- [ ] P3a — Minimal local item search matches items by **title and subtitle**
  using a trigram index: a seeded item is returned for a partial-title query and
  for a subtitle-substring query (results include `id`, `category`, `title`,
  `subtitle`, `imageUrl`); a non-matching query returns none. Proven by
  `test:ratings-rls` (or a dedicated SQL search assertion) + handler unit test.
  [D1]
- [ ] P3b — `@legible/providers` normalizes a **TMDB movie**, **TMDB tv**,
  **Google Books volume**, **Google Places place**, **Spotify album**, and
  **Spotify track** fixture into a normalized item with the correct `category`,
  a stable `(source, source_id)`, `title`, `subtitle`, `image_url`, and (for
  Places) `location_lat`/`lng`/`city`. Unit-tested against committed fixtures.
  [D2]
- [ ] P3c — `POST /items/import-external` upserts a normalized item on stable
  `(source, source_id)`: importing the same external result twice yields exactly
  one `items` row (no duplicate). The endpoint accepts only known providers
  (`tmdb`/`google_books`/`google_places`/`spotify`) + a `category` and never an
  arbitrary URL (SSRF guard); an unknown provider is rejected 4xx with no row.
  Normalization + validation are unit-verified; the live provider round-trip is
  `M-provider-import`. [D2]
- [ ] P3d — `POST /items/create-custom` creates an item in any category with
  `source = 'user_created'` and `created_by = caller`, returns the new item, and
  is validated by `CreateCustomItemRequest` (rejects an unknown `category` /
  empty `title`). [D3]

## Ratings: create / update / delete

- [ ] P3e — `POST /ratings` (`CreateRatingRequest`) creates a rating with a
  valid half-step `ratingValue`, optional `reviewText`, optional `tagIds`,
  `visibility`, and optional `experiencedAt`, and returns the created `Rating`
  with the persisted fields. SQL + handler tested. [D4]
- [ ] P3f — A rating created with `mediaAssetIds` (1‥6) produces one
  `gallery`-role `media_attachments` row per asset targeting the rating, through
  the Phase 2 pipeline; the caller must own each asset (cross-owner attach is
  rejected 403 with no row, per Phase 2 ownership-403); > 6 `mediaAssetIds` is
  rejected with no rating side effect. Proven by `test:ratings-rls` + handler
  unit test; the live upload+attach is `M-rate-e2e`. [D4]
- [ ] P3g — Re-rating the same item updates the existing row via the unique
  `(user_id, item_id)` upsert (no duplicate row), and stats do not double-count:
  after a re-rate `item_stats.rating_count` is unchanged and `rating_avg` is
  recomputed to the new value. Proven by `test:ratings-rls`. [D5]
- [ ] P3h — A **new** rating creates exactly one `activity_events` row with verb
  `rated` (or `reviewed` when `review_text` is present) and visibility equal to
  the rating's visibility. Re-rating does **not** create a second event (it
  updates the existing one, flipping `rated → reviewed` when a review is added);
  deleting the rating removes its event. Proven by `test:ratings-rls`. [D6]
- [ ] P3i — `POST /ratings` rejects each invalid input with a 4xx and **no side
  effects** (no rating, event, attachment, or stats change): `ratingValue`
  outside `[0.5, 5.0]`, a non-half-step value (e.g. `3.7`), missing `itemId`,
  `visibility` not in `(private/friends/public)`, and more than 6
  `mediaAssetIds`. Validator + handler tested. [D7]
- [ ] P3j — `PATCH /ratings/:id` updates value / review / visibility / tags /
  photos for the **owner only** (403 + no change otherwise) and re-runs the
  activity-event + stats update; `DELETE /ratings/:id` removes the owner's
  rating, its `activity_events` row, `rating_tags`, and gallery attachments, then
  recomputes stats (403 for a non-owner). SQL + handler tested. [D4, D5, D6]
- [ ] P3k — Rating tags: `tagIds` on create/patch produce `rating_tags` rows;
  re-applying the same tag does not duplicate (PK `(rating_id, tag_id)`), and
  tags are reusable across ratings (unique `(name, category)`). Proven by
  `test:ratings-rls`. [D4]

## Stats & analytics

- [ ] P3l — `item_stats` and `user_stats` recompute correctly across the full
  lifecycle: after create → re-rate → delete, `item_stats.rating_count`,
  `review_count`, and `rating_avg`, and `user_stats.rating_count` /
  `review_count` hold the expected values at each step (a single rating counts
  once; a re-rate does not increment count; a delete decrements). Proven by
  `test:ratings-rls`. [D5]
- [ ] P3m — The ratings create handler invokes the injected `@legible/analytics`
  captor exactly once with event `rating_created` and structured properties
  (`itemId`, `category`, `ratingValue`, `hasReview`, `photoCount`, `visibility`);
  a no-op/`console` captor is the default sink (no real PostHog SDK). Unit-tested
  with a captor spy. [O3 partial — `rating_created`]

## Privacy / RLS baseline

- [ ] P3n — `test:ratings-rls` proves the baseline visibility on the rating read
  path: a `public` rating and its `public` activity event are selectable by a
  non-owner; a `private`/`friends` rating and event are **not** selectable by a
  non-owner under the Phase-1 baseline RLS (friend-aware reads arrive in Phase 4;
  Phase 3 asserts the public/owner baseline still holds with the new write
  path). [D6 visibility, project M2 baseline]

## DTOs & types

- [ ] P3o — `@legible/types` + `@legible/validators` expose `CreateRatingRequest`,
  `UpdateRatingRequest`, `ImportExternalItemRequest`, `CreateCustomItemRequest`,
  and `ItemSearchResult`. Schemas accept valid fixtures and reject the D7
  invalids (out-of-range / non-half-step `ratingValue`, missing `itemId`, bad
  `visibility`, > 6 `mediaAssetIds`) plus an unknown `provider` / `category`.
  Validators test + types typecheck pass. [D4, D7]

## Regression & gates

- [ ] P3p — The Supabase edge-function workspace typechecks under its Deno
  tsconfig with the new `items` + `ratings` functions importing
  `@legible/providers`, `@legible/analytics`, and `@legible/validators`, with no
  `any`. [A4-style]
- [ ] P3q — Repo-wide gates stay green with the new packages + migrations +
  functions: `pnpm install --frozen-lockfile`, `pnpm -r list --depth -1`,
  `pnpm run lint`, `pnpm run typecheck`, `pnpm exec prettier --check .`, and
  `pnpm run test` all exit 0. [A1, A5 regression]
- [ ] P3r — `pnpm --filter supabase run db:reset` applies every migration
  (including the Phase 3 search-support index and any stats/activity-event
  trigger) cleanly and runs `seed.sql`; `db:assert-ratings` confirms the
  subtitle trigram coverage, the `ratings` unique `(user_id, item_id)`
  constraint, the `activity_events` shape, and `item_stats`/`user_stats`
  presence. [A3 regression, D1, D5, D6]

## Manual (surfaced by `/handoff`, not auto-ticked)

- `M-provider-import` — With provider keys present, run `POST /items/import-external`
  against each real provider (TMDB + Google Books minimum; Google Places with a
  quota-capped key; Spotify with client-credentials) and confirm the normalized
  item persists, dedupes on a second import of the same `(source, source_id)`,
  and that Places calls are quota-capped. Backs full-confidence D2 beyond the
  fixture units.
- `M-rate-e2e` — With the local Supabase stack up (Storage + Edge Functions) and
  a GPS-stripped photo from the Phase 2 pipeline, authenticate as a seeded user,
  `POST /ratings` with `mediaAssetIds`, and confirm the rating row, the single
  `activity_events` row, the `gallery` attachments, and the recomputed stats.
  Backs full-confidence D4/D6.
- `M-supabase-services-up` — Start the local stack (`supabase start`) and confirm
  services are healthy before running the SQL-backed verifier commands (carried
  over from Phase 1/2).
