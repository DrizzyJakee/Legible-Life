# PLAN: phase-3-rating-vertical-slice

> Plan stage for Phase 3 (rating vertical slice). Source-of-truth scope:
> [`SPEC.md`](SPEC.md), [`ACCEPTANCE.md`](ACCEPTANCE.md) (items P3a–P3r →
> project D1–D7 + partial O3 `rating_created`), [`VERIFY.md`](VERIFY.md),
> [`RISKS.md`](RISKS.md). Approved by the user on 2026-05-29. `/goal` may edit
> only files in the Allowed Files table below (RULES R5).

## Strategy

Build the rating backend vertical in tracks that each stay deterministically
verifiable **without network or a served edge runtime**, mirroring Phase 2's
posture (pure logic in packages + SQL proofs + manual live checks).

1. **`@legible/analytics` (new, stub captor).** A tiny isomorphic package: a
   `Captor` interface, an `AnalyticsEvent` union (starting with
   `rating_created`), `captureEvent(captor, event)`, and a pure
   `emitRatingCreated(captor, input)` that builds the event and forwards it. A
   spy-captor test proves the event name + structured properties and
   exactly-one forward — carrying the deterministic **P3m** proof. A no-op /
   `console` captor is the default sink until Phase 12 swaps the real PostHog
   client behind the same interface.
2. **`@legible/providers` (new, pure normalization).** Per-provider functions
   (`normalizeTmdb` movie/tv, `normalizeGoogleBooks`, `normalizeGooglePlaces`,
   `normalizeSpotify` album/track) map an already-fetched provider payload to a
   `NormalizedItem` with the right category, a stable `(source, source_id)`,
   title/subtitle/image and (Places) location. Fixture-tested — the
   deterministic **P3b** proof. **No network in the package**; live HTTP +
   per-provider quota live in the edge function (`M-provider-import`).
3. **`@legible/types` + `@legible/validators`** gain the §18 DTOs
   (`CreateRatingRequest`, `UpdateRatingRequest`, `ImportExternalItemRequest`,
   `CreateCustomItemRequest`, `ItemSearchResult`, `ExternalProvider`) with
   accept/reject + `z.infer`-equivalence tests — **P3o**, the D7 reject cases
   for **P3i**.
4. **Two forward-only migrations.** `0018` adds `items_subtitle_trgm_idx` so the
   minimal search matches title **or** subtitle (**P3a**). `0019` installs the
   **rating write-path triggers**: an `AFTER INSERT/UPDATE/DELETE` trigger on
   `ratings` recomputes `item_stats`/`user_stats` and syncs **exactly one**
   `activity_events` row (verb `rated`/`reviewed`, visibility = the rating's).
   Putting this in the DB guarantees the **P3g/P3h/P3l** invariants regardless
   of caller and makes them testable by inserting/updating/deleting ratings
   directly — no served function required.
5. **Two psql scripts.** `db-assert-ratings` asserts the search index, the
   `ratings` unique `(user_id, item_id)` constraint, the `activity_events`
   shape, the stats tables, and the Phase-3 triggers (**P3r**).
   `test-ratings-rls` exercises the write path end-to-end against ephemeral
   fixtures and rolls back: search hit by title + subtitle (**P3a**),
   single-row upsert with stats unchanged on re-rate (**P3g/P3l**), the
   activity-event lifecycle incl. verb transition + delete (**P3h**), tag
   de-dup (**P3k**), gallery-attach ownership under `set role authenticated`
   (**P3f**), and baseline public-vs-non-owner visibility (**P3n**).
6. **Two edge functions** (`items`, `ratings`) wire the contract. Each splits
   into a `tsc`-typechecked `types.ts` (runtime ports) + `handlers.ts` (pure
   handler logic against the ports + `@legible/*`) and `tsc`-excluded Deno glue
   `index.ts` (router) + `runtime.ts` (supabase-js / provider `fetch`). The
   automated gate for the functions is **typecheck only** (**P3p**); the live
   provider round-trip and rate-with-photo flow are `M-provider-import` /
   `M-rate-e2e`.

**Design choices that keep the automated gate green and binary/network-free:**
the stats + activity-event invariants live in DB triggers (SQL-testable without
serving a function); provider HTTP and the Deno supabase client sit behind ports
in `tsc`-excluded files (same pattern as Phase 2's `ImageProcessor`); the
analytics emit is a pure function spy-tested in its package; the minimal search
is `GET /items/search?q=` mounted under the `items` function (Phase 6 owns the
canonical five-tab `/search`).

## Resolved scope decisions

These close the SPEC §Open questions so `/goal` is bounded:

1. **Subtitle index** → second trigram index `items_subtitle_trgm_idx`
   (`gin (subtitle gin_trgm_ops)`); search matches title OR subtitle. (SPEC OQ#1)
2. **Stats + activity-event mechanism** → **Postgres triggers** (migration
   `0019`), not handler logic. (SPEC OQ#2 / VERIFY `B-stats-event-mechanism`)
3. **`items` RLS** → unchanged (public catalog; service-mediated writes); full
   items RLS audit stays Phase 11. `test-ratings-rls` targets `ratings` /
   `activity_events` visibility. (SPEC OQ#3)
4. **Search endpoint** → `GET /items/search?q=` under the `items` function;
   Phase 6 builds the canonical `/search`. (SPEC OQ#4 / VERIFY
   `B-search-endpoint-shape`)
5. **Re-rate / delete** → the trigger updates the single event (`rated →
   reviewed` when a review is added) on re-rate and removes it on delete; the
   likes/comments tombstone is Phase 5. (SPEC OQ#5)
6. **Edge-function grouping** → two functions, `items` + `ratings`. (SPEC OQ#7)
7. **Provider keys + Places quota** → live path only (`M-provider-import`); the
   per-user quota + daily cap live in `items/runtime.ts`. Not in the automated
   gate. (SPEC OQ#6)

## Allowed Files

`/goal` may edit only files listed here (RULES R5). Four brand-new directories
are scoped as globs because every file under them is net-new and owned by this
phase; everything else is explicit. Files marked *(optional)* may be left
untouched.

| File | Why it may change | Acceptance link |
| --- | --- | --- |
| `packages/analytics/**` | New `@legible/analytics` package: `package.json`, `tsconfig.json`, `vitest.config.ts`, `src/index.ts` (`Captor`, `AnalyticsEvent`, `captureEvent`, `emitRatingCreated`, noop/console captor), `src/__tests__/*.test.ts` | P3m |
| `packages/providers/**` | New `@legible/providers` package: `package.json`, `tsconfig.json`, `vitest.config.ts`, `src/index.ts`, `src/types.ts` (`NormalizedItem`, `ExternalProvider`), `src/{tmdb,google-books,google-places,spotify}.ts`, `src/__tests__/*.test.ts`, `src/__tests__/fixtures.ts` | P3b |
| `packages/types/src/rating.ts` | Add `CreateRatingRequest`, `UpdateRatingRequest` types | P3o |
| `packages/types/src/item.ts` | Add `ImportExternalItemRequest`, `CreateCustomItemRequest`, `ItemSearchResult`, `ExternalProvider` types | P3o |
| `packages/types/src/index.ts` | Re-export the new types | P3o |
| `packages/validators/src/rating.ts` | Add `CreateRatingRequestSchema`, `UpdateRatingRequestSchema` (half-step value, `mediaAssetIds` max 6, visibility enum) | P3o, P3i |
| `packages/validators/src/item.ts` | Add `ImportExternalItemRequestSchema` (provider enum), `CreateCustomItemRequestSchema`, `ItemSearchResultSchema` | P3o |
| `packages/validators/src/index.ts` | Re-export the new schemas | P3o |
| `packages/validators/src/__tests__/schemas.test.ts` | Accept/reject tests for the new DTO schemas (D7 invalids, unknown provider/category) | P3o, P3i |
| `packages/validators/src/__tests__/fixtures.ts` | Reference + tampered fixtures for the new DTOs | P3o |
| `packages/validators/src/__tests__/equals.test.ts` | `z.infer` ⟷ `@legible/types` equivalence for the new DTOs | P3o |
| `supabase/migrations/20260528000018_item_search.sql` | `items_subtitle_trgm_idx` trigram index on `subtitle` | P3a, P3r |
| `supabase/migrations/20260528000019_rating_write_path.sql` | Trigger fns + `AFTER INSERT/UPDATE/DELETE` triggers on `ratings`: recompute `item_stats`/`user_stats`, sync one `activity_events` row | P3g, P3h, P3l |
| `supabase/scripts/db-assert-ratings.sql` | Schema assertions (subtitle index, ratings unique constraint, activity_events shape, stats tables, Phase-3 triggers) | P3r |
| `supabase/scripts/test-ratings-rls.sql` | Write-path + visibility SQL proofs | P3a, P3f, P3g, P3h, P3k, P3l, P3n |
| `supabase/package.json` | Add `@legible/providers` + `@legible/analytics` deps; add `db:assert-ratings` + `test:ratings-rls` scripts | P3p, P3r, write-path items |
| `supabase/seed.sql` | *(optional)* add a few demo tags / a `user_created` item / a rating-with-photo for local dev; must keep `db:assert-seed` thresholds satisfied | P3a (manual) |
| `supabase/functions/deno.json` | Add `@legible/providers` + `@legible/analytics` import-map entries | P3p |
| `supabase/functions/tsconfig.json` | Add `exclude` for the new `items/index.ts`, `items/runtime.ts`, `ratings/index.ts`, `ratings/runtime.ts` | P3p |
| `supabase/functions/items/**` | New `items` edge function: `types.ts`, `handlers.ts` (search / get / import-external / create-custom), `index.ts` (router, excluded), `runtime.ts` (supabase + provider fetch + Places quota, excluded) | P3c, P3d, P3p |
| `supabase/functions/ratings/**` | New `ratings` edge function: `types.ts`, `handlers.ts` (create / patch / delete; upsert + tag/photo attach + `emitRatingCreated`), `index.ts` (router, excluded), `runtime.ts` (excluded) | P3e, P3f, P3j, P3p |
| `.env.example` | Add server-only `TMDB_API_KEY`, `GOOGLE_PLACES_API_KEY`, `SPOTIFY_CLIENT_ID`, `SPOTIFY_CLIENT_SECRET` (empty) | P3c (manual) |
| `pnpm-lock.yaml` | Two new packages + their devDeps resolve into the lockfile | P3q |
| `package.json` | *(optional)* fold `db:assert-ratings` into the `supabase:assert` convenience script | P3q |
| `CURRENT.md` | Track active stage, turn, timestamp, activity log (R2) | All |
| `features/phase-3-rating-vertical-slice/PLAN.md` | Record approved scope updates if `/goal` finds a needed file outside this set (R5) | All |
| `features/phase-3-rating-vertical-slice/VERIFY.md` | `/goal`/verifier fill in Last-result + Evidence Log | All |
| `features/phase-3-rating-vertical-slice/NEXT_SESSION.md` | Turn status, evidence, blockers, next prompt (R3 exception) | All |

## Reused Utilities

| Utility | Used by step | Notes |
| --- | --- | --- |
| `@legible/config/tsconfig.base.json` | 1, 3, 8 | New packages + DTO files extend the shared strict base (`exactOptionalPropertyTypes`, `noUncheckedIndexedAccess`). |
| Root `eslint.config.mjs` (flat) | 1, 3, 13 | `eslint .` in new packages resolves the root flat config by walking up — no local eslint config (mirrors `@legible/media`/`validators`). |
| `vitest` 1.6.0 + the validators `vitest.config.ts` shape | 1–8 | New packages reuse the existing Vitest version + `include: ['src/**/*.test.ts']`, `environment: node`. |
| `@legible/types` `Category`/`Visibility` + `CATEGORY_VALUES`/`VISIBILITY_VALUES` | 2, 4–8 | Single source of truth for category/visibility enums in `NormalizedItem`, the DTO schemas, and the analytics event props. |
| Existing `RatingValueSchema` (`@legible/validators`) | 8 | Reuse the half-step refinement for `CreateRatingRequest.ratingValue`; do not re-derive. |
| Existing `items`/`ratings`/`tags`/`rating_tags`/`activity_events`/`item_stats`/`user_stats` schema (`…0004`/`0006`/`0007`/`0009`/`0011`) + baseline RLS (`…0014`) | 9–13 | Phase 3 only adds the subtitle index + the write-path triggers on top; the unique `(user_id, item_id)` constraint already exists. |
| Phase 2 `media_attachments` + tightened insert policy (`…0017`) + `media_visible_to` | 12, 13 | Rating gallery photos attach as `target_type='rating'`, `role='gallery'`; ownership-403 is the Phase-2 policy; `media_visible_to` already resolves a rating's visibility for its attached media. |
| `friendships` (`status='accepted'`, `requester_id`/`addressee_id`) | 12 | Seeded for any friend-visibility fixture; baseline RLS friend reads still arrive in Phase 4 (Phase 3 asserts the public/owner baseline). |
| Seed `auth.users` insert pattern + stable seed UUIDs (`b001…`, `aaaa…`) | 12 | `test-ratings-rls.sql` ephemeral fixtures mirror `seed.sql`; can also assert search hits against committed seed items (e.g. "Inception", subtitle "Sci-Fi Thriller"). |
| Media edge-function pattern (`types.ts` ports + `handlers.ts` typechecked; `index.ts`/`runtime.ts` `tsc`-excluded; `deno.json` import map) | 13 | `items`/`ratings` mirror it exactly, including the `path.replace(/^\/(functions\/v1\/)?<name>/, '')` mount-strip router. |
| Assertion-script idiom (`do $$ … raise exception/notice $$`, `BEGIN; … ROLLBACK;`, `docker exec … psql … < scripts/X.sql`, `set role authenticated` + jwt-claim sub) | 11, 12 | `db-assert-ratings`/`test-ratings-rls` mirror `db-assert-media`/`test-media-rls`. |

## Steps Ordered

### Step 1 - Scaffold the `@legible/analytics` package

- Files: `packages/analytics/package.json`, `packages/analytics/tsconfig.json`, `packages/analytics/vitest.config.ts`, `packages/analytics/src/index.ts`, `pnpm-lock.yaml`
- Change: Create the package mirroring `@legible/validators` — `type: module`,
  `main`/`types`/`exports` → `./src/index.ts`, scripts `lint`/`typecheck`/`test`
  (`vitest run`), devDeps `@legible/config`/`eslint` 9.12.0/`typescript`
  5.4.5/`vitest` 1.6.0, dep `@legible/types` `workspace:*` (for `Category`/
  `Visibility` in event props). `tsconfig.json` extends the shared base
  (Bundler/ESNext, `noEmit`); `vitest.config.ts` copies the validators shape.
  Run `pnpm install` (non-frozen) to register the workspace + update the lock.
- Reuses: `@legible/config`, Vitest 1.6.0, validators `vitest.config.ts` shape
- Acceptance link: P3q

### Step 2 - Implement + test the analytics captor

- Files: `packages/analytics/src/index.ts`, `packages/analytics/src/__tests__/captor.test.ts`
- Change: Export a `Captor` interface (`capture(event: AnalyticsEvent): void`),
  an `AnalyticsEvent` union beginning with `{ name: 'rating_created'; properties:
  { itemId: string; category: Category; ratingValue: number; hasReview: boolean;
  photoCount: number; visibility: Visibility } }`, `captureEvent(captor, event)`,
  a pure `emitRatingCreated(captor, input)` that builds the `rating_created`
  event and forwards it via the captor, and a default `noopCaptor` (+ optional
  `consoleCaptor`). Test: a spy captor receives exactly one `rating_created` with
  the expected properties when `emitRatingCreated` is called; `noopCaptor` is
  safe to call.
- Reuses: `@legible/types` `Category`/`Visibility`
- Acceptance link: P3m

### Step 3 - Scaffold the `@legible/providers` package

- Files: `packages/providers/package.json`, `packages/providers/tsconfig.json`, `packages/providers/vitest.config.ts`, `packages/providers/src/index.ts`, `packages/providers/src/types.ts`, `pnpm-lock.yaml`
- Change: Same scaffolding as Step 1 (dep `@legible/types`). `src/types.ts`
  exports `ExternalProvider = 'tmdb' | 'google_books' | 'google_places' |
  'spotify'` and `NormalizedItem` (the subset of `items` an import writes:
  `category: Category`, `source: ExternalProvider`, `sourceId: string`, `title`,
  `subtitle?`, `imageUrl?`, `description?`, `locationLat?`, `locationLng?`,
  `city?`, `region?`, `country?`, `metadata: Record<string, unknown>`). Wire
  exports through `src/index.ts`.
- Reuses: `@legible/config`, `@legible/types` `Category`
- Acceptance link: P3q, P3b

### Step 4 - TMDB normalizer + test

- Files: `packages/providers/src/tmdb.ts`, `packages/providers/src/__tests__/fixtures.ts`, `packages/providers/src/__tests__/tmdb.test.ts`, `packages/providers/src/index.ts`
- Change: `normalizeTmdb(payload, kind: 'movie' | 'tv') → NormalizedItem` →
  category `movie`/`show`, `source = 'tmdb'`, `sourceId = String(payload.id)`,
  title from `title`/`name`, subtitle from release/first-air year + genre, image
  from `poster_path`. `fixtures.ts` holds a committed TMDB movie + tv JSON
  sample. Test asserts category, stable `sourceId`, title/subtitle/image mapping.
- Reuses: `NormalizedItem`, `@legible/types`
- Acceptance link: P3b

### Step 5 - Google Books normalizer + test

- Files: `packages/providers/src/google-books.ts`, `packages/providers/src/__tests__/fixtures.ts`, `packages/providers/src/__tests__/google-books.test.ts`, `packages/providers/src/index.ts`
- Change: `normalizeGoogleBooks(volume) → NormalizedItem` → category `book`,
  `source = 'google_books'`, `sourceId = volume.id`, title from
  `volumeInfo.title`, subtitle from authors + published year, image from
  `volumeInfo.imageLinks.thumbnail`. Add a committed volume fixture + test.
- Reuses: `NormalizedItem`
- Acceptance link: P3b

### Step 6 - Google Places normalizer + test

- Files: `packages/providers/src/google-places.ts`, `packages/providers/src/__tests__/fixtures.ts`, `packages/providers/src/__tests__/google-places.test.ts`, `packages/providers/src/index.ts`
- Change: `normalizeGooglePlaces(place) → NormalizedItem` → category
  `restaurant`/`bar`/`place` (mapped from `types`), `source = 'google_places'`,
  `sourceId = place.place_id`, title from `name`, subtitle from
  `formatted_address`, `locationLat`/`locationLng` from `geometry.location`,
  `city`/`region`/`country` from address components where present. Add a
  committed place fixture + test asserting the location/category mapping.
- Reuses: `NormalizedItem`
- Acceptance link: P3b

### Step 7 - Spotify normalizer + test

- Files: `packages/providers/src/spotify.ts`, `packages/providers/src/__tests__/fixtures.ts`, `packages/providers/src/__tests__/spotify.test.ts`, `packages/providers/src/index.ts`
- Change: `normalizeSpotify(obj, kind: 'album' | 'track') → NormalizedItem` →
  category `album`/`song`, `source = 'spotify'`, `sourceId = obj.id`, title from
  `name`, subtitle from primary artist + release year (album) / artist (track),
  image from `images[0].url` (album) or `album.images[0].url` (track). Add
  committed album + track fixtures + test.
- Reuses: `NormalizedItem`
- Acceptance link: P3b

### Step 8 - Add rating/item DTO types, schemas, and tests

- Files: `packages/types/src/rating.ts`, `packages/types/src/item.ts`, `packages/types/src/index.ts`, `packages/validators/src/rating.ts`, `packages/validators/src/item.ts`, `packages/validators/src/index.ts`, `packages/validators/src/__tests__/schemas.test.ts`, `packages/validators/src/__tests__/fixtures.ts`, `packages/validators/src/__tests__/equals.test.ts`
- Change: Add the §18 DTO types + matching Zod schemas — `CreateRatingRequest`
  (`itemId` uuid, `ratingValue` via `RatingValueSchema`, optional `reviewText`,
  `mediaAssetIds` `.max(6)` of uuids, `tagIds` uuids, `experiencedAt`,
  `visibility` enum, optional `addToRankingIds`), `UpdateRatingRequest`
  (partial editable subset), `ImportExternalItemRequest` (`provider` enum,
  `externalId`, `category`), `CreateCustomItemRequest` (`category`, non-empty
  `title`, optional descriptors/location/metadata), `ItemSearchResult`
  (`id`/`category`/`title`/`subtitle?`/`imageUrl?`). Add accept (valid fixture)
  and reject cases (out-of-range / non-half-step `ratingValue`, missing
  `itemId`, bad `visibility`, 7 `mediaAssetIds`, unknown `provider`/`category`).
- **Equivalence decision (resolved during implementation):** the new DTOs are
  **request** shapes, not entity rows, so they are intentionally **not** added to
  `equals.test.ts` — Zod `.optional()` infers `field?: T | undefined`, which
  cannot structurally `Equals<>` the `exactOptionalPropertyTypes` hand DTO
  (`field?: T`). This is the same reason the existing media request DTOs are
  excluded from `equals.test.ts`, and why `supabase/functions/items/types.ts`
  re-declares its parsed input with explicit `| undefined`. P3o ("Validators test
  + types typecheck pass") is satisfied by the accept/reject coverage in
  `schemas.test.ts`; `equals.test.ts` is left untouched.
- Reuses: existing `RatingValueSchema`, `VisibilitySchema`, `CategorySchema`,
  validators test harness
- Acceptance link: P3o, P3i

### Step 9 - Migration: item subtitle search index

- Files: `supabase/migrations/20260528000018_item_search.sql`
- Change: `create index items_subtitle_trgm_idx on items using gin (subtitle
  gin_trgm_ops);` (the `pg_trgm` extension is already enabled in `…0001`). This
  lets the minimal search match `title` OR `subtitle` via trigram. No tsvector /
  generated column (that is Phase 6).
- Reuses: `pg_trgm` extension, existing `items_title_trgm_idx`
- Acceptance link: P3a, P3r

### Step 10 - Migration: rating write-path triggers

- Files: `supabase/migrations/20260528000019_rating_write_path.sql`
- Change: Create three `security definer set search_path = public` functions and
  wire them to `ratings`:
  - `recompute_item_stats(p_item_id uuid)` — upsert `item_stats` from aggregates
    over `ratings` for the item (`rating_count`, `rating_avg`, `review_count`);
  - `recompute_user_stats(p_user_id uuid)` — upsert `user_stats`
    (`rating_count`, `review_count`) for the user;
  - `sync_rating_activity()` — trigger fn: on `INSERT` create one
    `activity_events` row (`actor_id = user_id`, `verb = case when review_text
    is not null then 'reviewed' else 'rated'`, `target_type = 'rating'`,
    `target_id = id`, `item_id`, `visibility`); on `UPDATE` update that row's
    `verb`/`visibility`; on `DELETE` remove it; then call the two recompute fns
    for the affected item(s)/user(s).

  Attach as `after insert or update or delete on ratings for each row`. Re-rate
  via `insert … on conflict (user_id, item_id) do update` fires the `UPDATE`
  branch → one event updated, `rating_count` unchanged. Functions are
  `create or replace` (idempotent on re-reset).
- Reuses: existing `ratings`/`activity_events`/`item_stats`/`user_stats` schema
- Acceptance link: P3g, P3h, P3l

### Step 11 - `db-assert-ratings.sql` + `db:assert-ratings` script

- Files: `supabase/scripts/db-assert-ratings.sql`, `supabase/package.json`
- Change: `do $$ … $$` block (raise exception on missing object) asserting:
  `items_subtitle_trgm_idx` present; the `ratings` unique `(user_id, item_id)`
  constraint present in `pg_constraint`; `activity_events` has the expected
  columns; `item_stats`/`user_stats` tables present; the `sync_rating_activity`
  trigger + the two recompute functions present in `pg_proc`/`pg_trigger`. Add
  `db:assert-ratings` to `supabase/package.json` using the `docker exec … psql …
  < scripts/db-assert-ratings.sql` idiom.
- Reuses: assertion-script idiom, `db-assert-schema.sql` style
- Acceptance link: P3r

### Step 12 - `test-ratings-rls.sql` + `test:ratings-rls` script

- Files: `supabase/scripts/test-ratings-rls.sql`, `supabase/package.json`
- Change: `BEGIN; … ROLLBACK;` script seeding ephemeral fixtures (auth.users +
  profiles for owner/friend/stranger, items, an `accepted` friendship, a media
  asset owned by the owner). `do $$` / assertion blocks prove:
  - **search** (P3a): a trigram/`ILIKE` query over `title`/`subtitle` finds a
    seeded item by partial title and by a subtitle substring; a nonsense query
    finds none;
  - **upsert + stats** (P3g/P3l): insert a rating → `item_stats.rating_count =
    1`, `rating_avg` set, `user_stats.rating_count = 1`; upsert the same
    `(user_id, item_id)` with a new value → still one `ratings` row,
    `rating_count` unchanged, `rating_avg` recomputed;
  - **activity-event lifecycle** (P3h): exactly one `activity_events` row with
    verb `rated` after insert; adding `review_text` flips it to `reviewed` with
    no second row; deleting the rating removes the event; stats decrement;
  - **tags** (P3k): inserting the same `rating_tags` pair twice de-dups (PK);
  - **gallery attach ownership** (P3f): under `set local role authenticated` +
    jwt-claim sub, an owner attach of `role='gallery'`, `target_type='rating'`
    succeeds and a cross-owner attach is rejected (Phase-2 policy);
  - **baseline visibility** (P3n): under `set local role authenticated` as the
    stranger, a `public` rating + its event are selectable, a `private`/`friends`
    rating + event are not.

  Add `test:ratings-rls` to `supabase/package.json` (same docker/psql idiom).
- Reuses: seed `auth.users` pattern, Phase-2 attach policy, baseline RLS,
  `test-media-rls.sql` `set role` idiom
- Acceptance link: P3a, P3f, P3g, P3h, P3k, P3l, P3n

### Step 13 - `items` + `ratings` edge functions

- Files: `supabase/functions/deno.json`, `supabase/functions/tsconfig.json`, `supabase/functions/items/types.ts`, `supabase/functions/items/handlers.ts`, `supabase/functions/items/index.ts`, `supabase/functions/items/runtime.ts`, `supabase/functions/ratings/types.ts`, `supabase/functions/ratings/handlers.ts`, `supabase/functions/ratings/index.ts`, `supabase/functions/ratings/runtime.ts`, `supabase/package.json`
- Change: Add `@legible/providers` + `@legible/analytics` to the `deno.json`
  import map and to `supabase/package.json` deps (so `tsc` resolves them). Add
  the four new `index.ts`/`runtime.ts` files to `functions/tsconfig.json`
  `exclude`. **`items`**: `types.ts` ports (`AuthedUser`, `ItemsDbGateway` with
  `searchItems(q)`, `getItem(id)`, `upsertExternalItem(NormalizedItem)`,
  `insertCustomItem(input, ownerId)`; `ProviderFetcher` with
  `fetch(provider, externalId)`); `handlers.ts` — `handleSearch` (trigram
  query → `ItemSearchResult[]`), `handleGetItem`, `handleImportExternal`
  (validate, reject unknown provider, fetch, `normalize*`, upsert on
  `(source, source_id)`), `handleCreateCustom` (validate, insert `user_created`).
  **`ratings`**: `types.ts` ports (`RatingsDbGateway` with
  `upsertRating`, `getRating`, `deleteRating`, `applyTags`,
  `attachGalleryPhotos` (asserts owner + ≤ 6), `assetOwner`; `Captor`);
  `handlers.ts` — `handleCreateRating` (validate, owner-check assets, upsert,
  apply tags, attach ≤ 6 gallery photos, `emitRatingCreated(ctx.analytics, …)`),
  `handlePatchRating` (owner 403 guard), `handleDeleteRating` (owner 403 guard).
  `index.ts` is the `Deno.serve` router (mount-strip per the media pattern);
  `runtime.ts` wires supabase-js, the provider `fetch` + Places per-user quota,
  and the captor (`console`/noop). The activity-event + stats writes are **not**
  in the handler — the DB triggers own them.
- Reuses: media edge-function pattern, `@legible/providers`, `@legible/analytics`,
  `@legible/validators`, Phase-2 attach policy
- Acceptance link: P3c, P3d, P3e, P3f, P3j, P3p

### Step 14 - Bookkeeping, env, and final sweep

- Files: `.env.example`, `features/phase-3-rating-vertical-slice/VERIFY.md`, `features/phase-3-rating-vertical-slice/NEXT_SESSION.md`, `CURRENT.md`, `supabase/seed.sql` *(optional)*, `package.json` *(optional)*
- Change: Add the four server-only provider env vars to `.env.example` (empty
  values, never `EXPO_PUBLIC_*`). Optionally seed a couple of tags / a
  `user_created` item / a rating-with-photo for local dev (keep `db:assert-seed`
  thresholds). Optionally fold `db:assert-ratings` into the root
  `supabase:assert`. Each `/goal` turn, update `NEXT_SESSION.md`
  (turn/status/evidence/blockers) and `CURRENT.md` (R2) and record verifier
  evidence in `VERIFY.md`. Run the full verification sequence below.
- Reuses: n/a
- Acceptance link: All

## Test Plan

| Test file or command | Coverage | Acceptance link |
| --- | --- | --- |
| `packages/analytics/src/__tests__/captor.test.ts` | `rating_created` build + exactly-one forward via spy captor | P3m |
| `packages/providers/src/__tests__/{tmdb,google-books,google-places,spotify}.test.ts` | Per-provider normalization → category, stable `(source, sourceId)`, title/subtitle/image/location | P3b |
| `packages/validators/src/__tests__/schemas.test.ts` | DTO accept/reject (D7 invalids, > 6 photos, unknown provider/category) | P3o, P3i |
| `packages/validators/src/__tests__/equals.test.ts` | `z.infer` ⟷ `@legible/types` equivalence for new DTOs | P3o |
| `pnpm --filter supabase run db:assert-ratings` | Subtitle index, ratings unique constraint, activity_events shape, stats tables, write-path triggers | P3r |
| `pnpm --filter supabase run test:ratings-rls` | Search hit; upsert/stats; activity-event lifecycle; tag de-dup; gallery-attach ownership; baseline visibility | P3a, P3f, P3g, P3h, P3k, P3l, P3n |
| `pnpm --filter supabase run typecheck` | `items`/`ratings` handlers typecheck importing `@legible/providers`+`analytics`+`validators`, no `any` | P3c, P3d, P3e, P3f, P3j, P3p |
| `pnpm run lint` / `typecheck` / `test` / `pnpm exec prettier --check .` / `pnpm install --frozen-lockfile` / `pnpm -r list --depth -1` | Repo-wide regression gates | P3q |
| Manual `M-provider-import` (see VERIFY) | Live provider import + dedupe + Places quota | D2 (full confidence) |
| Manual `M-rate-e2e` (see VERIFY) | Live authenticated rate-with-photo round-trip | D4/D6 (full confidence) |

## Verification Sequence

Run in this order during `/goal` (mirrors the required commands in
[`VERIFY.md`](VERIFY.md); ensure the local Supabase stack is up before the
SQL-backed steps):

1. `pnpm install --frozen-lockfile`
2. `pnpm -r list --depth -1`
3. `pnpm run lint`
4. `pnpm run typecheck`
5. `pnpm exec prettier --check .`
6. `pnpm run test`
7. `pnpm --filter @legible/providers run test`
8. `pnpm --filter @legible/analytics run test`
9. `pnpm --filter @legible/validators run test`
10. `pnpm --filter @legible/types run typecheck`
11. `pnpm --filter supabase run typecheck`
12. `pnpm --filter supabase run db:reset`
13. `pnpm --filter supabase run db:assert-ratings`
14. `pnpm --filter supabase run test:ratings-rls`

## Rollback Plan

- All package, DTO, and edge-function tracks are additive net-new files;
  reverting is deleting them + their lockfile entries.
- Both migrations are forward-only and idempotent: `0018` is a single
  `create index` (use `if not exists`); `0019` uses `create or replace function`
  and `drop trigger if exists` before `create trigger`. Local rollback is
  `supabase db reset`. Nothing is in production.
- If the trigger approach proves awkward to assert (Step 10/11), the fallback is
  to move stats/activity-event writes into the `ratings` handler in one
  transaction and prove them via `M-rate-e2e` — but only after recording the
  change back into this PLAN (R5), since it would shift P3g/P3h/P3l off the
  automated gate.
- If the `set role authenticated` attach test (Step 12) is fiddly against the
  local stack, fall back to the schema-level proof (the Phase-2 attach policy
  `with_check` already references asset ownership) as the P3f floor and record
  the functional attach under `M-rate-e2e`; note it back into this PLAN first.

## Deferred Work

- Mobile rate-and-post UI + client upload state machine (Phase 4+, once auth
  exists).
- Canonical five-tab `/search` with tsvector relevance, typo tolerance, external
  fallback inside search, and visibility scoping (Phase 6) — Phase 3 ships only
  `GET /items/search?q=`.
- `search_executed` PostHog event (Phase 6); `save_*` / feed events (Phase 5);
  accolade XP recalc on rating events (Phase 9).
- `addToRankingIds` is accepted in the DTO but a documented no-op until rankings
  exist (Phase 7).
- Live provider import (incl. Places billing cap + Spotify OAuth) is exercised
  only by `M-provider-import`; the automated gate uses committed fixtures.
- Avatar-via-media B1 partial (Phase 4); per-user rate limiting middleware +
  full items RLS audit (Phase 11).
