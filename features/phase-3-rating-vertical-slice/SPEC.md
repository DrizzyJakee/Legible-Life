# SPEC: phase-3-rating-vertical-slice

> Phase 3 of the Legible Life roadmap. Source-of-truth design lives in
> [`../../project/SPEC.md`](../../project/SPEC.md),
> [`../../project/ACCEPTANCE.md`](../../project/ACCEPTANCE.md) (items **D1–D7**,
> partial **O3** `rating_created`), [`../../ROADMAP.md`](../../ROADMAP.md)
> (Phase 3 detail + Phasing Decision #2 on the search split), and
> [`../../legible_life_agentic_context_v1_1.md`](../../legible_life_agentic_context_v1_1.md)
> §10 (items/ratings/tags/activity DDL), §12 (MVP search backend + create-if-not-found),
> §17 (external integrations), §18 (`CreateRatingRequest`, `SearchResult`),
> and §5 (rating data flow). Where this phase doc conflicts with the project
> docs, the project docs win and this phase doc must be amended.

## Problem

Phases 1 and 2 landed the schema (`items`, `ratings`, `tags`, `rating_tags`,
`activity_events`, `item_stats`, `user_stats` all migrated in Phase 1 with
baseline RLS) and the entire media pipeline. But there is still **no way to
populate an item, find it, or rate it**: no external-provider import, no local
item search, no `/ratings` endpoints, no rating → `activity_events` → stats
write path, and no `rating_created` analytics event. The rate-and-post loop is
the product's core verb (project SPEC "Rate a known item in under 10 s") and
every later phase — Phase 5 feed cards, Phase 8 profile activity/Top 5s, Phase 9
accolade XP — consumes ratings and activity events that do not yet exist.

This phase implements the **rate-and-post happy path as a self-contained
backend vertical**: populate items (TMDB / Google Books / Google Places /
Spotify normalization + `create-custom`), a minimal local item search good
enough for the `+` flow, `POST/PATCH/DELETE /ratings` with 0.5-step validation
and unique-`(user_id, item_id)` upsert, optional review / photos (0–6 via the
Phase 2 media pipeline) / tags / visibility / `experienced_at`, the single
`activity_events` row with verb `rated` or `reviewed`, synchronous
`item_stats` / `user_stats` recompute, and the `rating_created` PostHog event
emitted through a stub captor. Building it behind typed edge-function contracts
with pure, deterministically testable logic is the explicit mitigation for the
project RISKS "Ratings feel like homework" (enforce the budget as acceptance),
"External provider rate-limit or ToS", and "Concurrent rating writes".

## Goals

- **Items get populated.** `POST /items/import-external` accepts a known
  provider + external id + category (never an arbitrary URL — SSRF guard),
  normalizes the provider payload into an `items`-shaped row, and upserts on
  stable `(source, source_id)` so importing the same result twice yields one
  row. `POST /items/create-custom` creates an item in any category with
  `source = 'user_created'` and `created_by` set, as the always-available
  fallback when external search misses.
- **Items are findable.** A minimal local item search matches by
  `items.title` and `items.subtitle` using trigram indexing, returning id,
  category, title, subtitle, and image — enough to drive the `+ → search →
  select` step. (The full five-tab Search UI with tsvector relevance ordering,
  typo tolerance ≤ 2, non-blocking external fallback, and visibility scoping is
  **Phase 6**, per ROADMAP Phasing Decision #2.)
- **Items can be rated.** `POST /ratings` (the §18 `CreateRatingRequest`)
  creates a rating with value 0.5–5.0 in 0.5 steps, optional `reviewText`,
  optional `mediaAssetIds` (0–6, attached as `gallery`-role
  `media_attachments` through the Phase 2 pipeline), optional `tagIds`, a
  `visibility` selector, and optional `experiencedAt`. `PATCH /ratings/:id`
  edits and `DELETE /ratings/:id` removes, both owner-only (403 otherwise).
- **Re-rating is idempotent.** The unique `(user_id, item_id)` constraint plus
  a server-side upsert means re-rating the same item updates the existing row
  (no duplicate) and does not double-count: `item_stats.rating_count` is
  unchanged on re-rate, `rating_avg` is recomputed. This directly handles the
  "Concurrent rating writes" RISK and the re-rating edge case.
- **The post lands in the ledger.** A new rating writes exactly one
  `activity_events` row with verb `rated` (or `reviewed` when `reviewText` is
  present) and visibility matching the rating. Re-rating updates that event
  rather than creating a second; deleting the rating removes/tombstones it.
  `item_stats` and `user_stats` recompute synchronously on every
  create / update / delete (the §5 data flow).
- **The event fires.** The ratings create handler emits a `rating_created`
  PostHog event with structured properties through a typed **stub captor** in a
  new `@legible/analytics` package; the real PostHog client is swapped in at
  Phase 12 (project SPEC §Observability "Wiring schedule").
- **Verified deterministically.** Provider normalization, rating/DTO
  validation, and the analytics emit are pure and unit-tested without network
  or a live storage server; the rating → activity_event → stats → tags write
  path and baseline visibility are proven by a psql SQL test; the live
  provider round-trip and the full authenticated rate-with-photo flow are
  documented manual checks. Mirrors Phase 2's verification posture.

## Non-goals

This phase ships the **backend rating vertical only**. Phase 3 runs *before*
auth/accounts (Phase 4), so there is no logged-in mobile user to drive a rate
screen. Explicitly out of scope here (and the phase that owns each):

- **Mobile rate-and-post UI** — the `+` tab flow (search field, star picker,
  review composer, photo grid via Phase 2, visibility selector, publish), and
  the `MediaPicker` client upload state machine. There is no real sign-in until
  **Phase 4**; the mobile rate flow lands after auth exists. The `+` tab today
  remains the Phase 1 placeholder. (Scope decision 1 — confirmed at scope time.)
- **The full five-tab Search UI** (Top / People / Lists / Titles / Places),
  tsvector + relevance ordering, typo tolerance within edit distance ≤ 2, and
  **non-blocking external fallback inside search** — all **Phase 6** (ROADMAP
  Phasing Decision #2 + ACCEPTANCE I1–I5). Phase 3 ships only the minimal local
  item lookup the `+` flow needs.
- **Avatar-via-media (B1 partial).** The ROADMAP indicatively tagged Phase 3
  with "B1 (avatar via media)", but profile edit has no surface until **Phase 4**;
  the avatar-attach path and its B1 partial move to Phase 4 (scope decision 4).
  Phase 3 exercises the media pipeline only via **rating gallery photos**.
- **Feed, post detail, likes, comments, saves, reactions** — **Phase 5**
  (F/G items). Phase 3 writes `activity_events`; it does not read them into a
  feed or render a post detail. `DELETE` removes the event in Phase 3; the
  soft-tombstone-with-placeholder behavior for deleted ratings that already
  have likes/comments is refined in Phase 5 when those interactions exist.
- **Lists/rankings, accolade XP recalc, notifications** — Phases 7 / 9 / 10.
  `addToRankingIds` on `CreateRatingRequest` is accepted in the DTO shape but
  is a no-op until rankings exist (Phase 7); Phase 3 ignores it and documents
  the deferral.
- **Real PostHog/Sentry SDKs.** No SDK install or init; `rating_created` is
  emitted through the `@legible/analytics` stub captor; edge functions log via
  structured `console.*`. Full wiring + sanity sweep is **Phase 12**.
- **Live external-provider keys in the automated gate.** Provider normalization
  is fixture-tested; live import against real provider APIs (and the Google
  Places quota/billing cap + Spotify client-credentials flow) is the manual
  check `M-provider-import` (scope decision 2).
- **Admin item merge/dedupe.** Duplicate items created via `create-custom` are
  merged by admins in **Phase 11**; Phase 3 only sets `source = 'user_created'`.

## User stories

- As **the build agent**, I need stable `/items/*` and `/ratings` surfaces with
  typed DTOs so Phase 4's profile activity and Phase 5's feed can read ratings
  and `activity_events` without re-deriving the write path.
- As **an authenticated user (via a later phase's UI)**, I want to search for a
  title, import it from an external provider if it is not local yet, give it a
  star rating with an optional review and photos, set its visibility, and have
  it recorded — appearing in my activity ledger within seconds.
- As **a user**, I want re-rating something I already rated to update my
  existing rating, not create a duplicate or inflate my rating count.
- As **a security reviewer**, I need `import-external` to accept only known
  providers and ids (no arbitrary URL fetch — SSRF), and rating reads/writes to
  pass the baseline RLS visibility check, so the rate path does not open a hole.
- As **the developer (Jake)**, I need the headline guarantees (half-step
  validation, single-row upsert, exactly-one activity event, stats not
  double-counted, `rating_created` fires once) proven by automated tests the
  verifier runs deterministically, plus documented manual live-provider and
  rate-with-photo checks.

## Data model

Phase 1 already created `items`
([`...000004_items.sql`](../../supabase/migrations/20260528000004_items.sql)),
`ratings` ([`...000006_ratings.sql`](../../supabase/migrations/20260528000006_ratings.sql)),
`tags` / `rating_tags`
([`...000007_tags.sql`](../../supabase/migrations/20260528000007_tags.sql)),
`activity_events`
([`...000009_activity_events.sql`](../../supabase/migrations/20260528000009_activity_events.sql)),
and `item_stats` / `user_stats`
([`...000011_stats.sql`](../../supabase/migrations/20260528000011_stats.sql)),
with baseline RLS on `ratings` / `activity_events`
([`...000014_baseline_rls.sql`](../../supabase/migrations/20260528000014_baseline_rls.sql)).
Phase 3 reuses these and adds the following **forward-only** migrations.

### Search support (new migration)

The Phase-1 `items_title_trgm_idx` covers `title` only; D1 requires matching by
**title and subtitle**. Add trigram coverage for subtitle — either a second
`items_subtitle_trgm_idx` (`gin (subtitle gin_trgm_ops)`) or a combined
expression index over `coalesce(title,'') || ' ' || coalesce(subtitle,'')`.
**Exact form is a PLAN decision** (see §Open questions). No tsvector /
generated column — that is Phase 6.

### Rating write path: stats + activity event (new migration OR handler logic)

On rating create / update / delete the server must, synchronously (§5 data
flow):

- upsert the rating on unique `(user_id, item_id)` (the constraint exists);
- write exactly one `activity_events` row per *new* rating (verb `rated`, or
  `reviewed` when `review_text` is present, visibility = rating visibility);
  update that row on re-rate; remove/tombstone it on delete;
- recompute `item_stats` (`rating_count`, `rating_avg`, `review_count`) for the
  item and `user_stats` (`rating_count`, `review_count`) for the actor.

**Mechanism (Postgres trigger vs edge-function handler) is a PLAN decision**
(see §Open questions). If triggers are chosen, they ship as a forward-only
migration; if handler logic, the edge function owns it inside one transaction.
Either way the behavior is identical and SQL-testable.

### `items` (no schema change)

- `source` / `source_id`: external imports set `(source, source_id)` to the
  provider + external id; the existing `unique (source, source_id)` makes import
  idempotent. `create-custom` sets `source = 'user_created'`, `source_id = null`.
- `created_by`: set to the caller for `create-custom` (and left null for
  service imports). Items are a **shared public catalog** — not
  visibility-scoped — so they are readable by all; writes are mediated by the
  edge function (service role). Whether `items` needs an explicit permissive
  select policy or stays RLS-disabled is a PLAN confirmation (see §Open
  questions); it does not change the catalog being world-readable.
- `metadata jsonb`: holds category-specific provider attributes (TMDB runtime,
  Places hours, Spotify track count, etc.); `image_url` and
  `location_lat`/`lng`/`city`/`region`/`country` are populated from the
  normalized payload where the provider supplies them.

### MVP limits (enforced server-side)

`rating_value ∈ {0.5,1.0,…,5.0}` · `visibility ∈ {private,friends,public}`
(default `friends`) · `mediaAssetIds` length 0‥6 (gallery role) · `tagIds`
de-duplicated · external import restricted to providers
`{tmdb, google_books, google_places, spotify}`.

## Interface

### Edge functions (Supabase Deno runtime, under `supabase/functions/`)

New functions following the Phase-2 pattern: a typechecked handler module
(imports `@legible/validators` / `@legible/providers` / `@legible/analytics`)
plus a Deno entrypoint with injected ports (auth, db, captor) so handlers are
unit-testable without a live runtime. Bodies follow agentic context §18.
Grouping into `items` and `ratings` functions (vs one combined) is a PLAN
detail; the routes below are binding.

| Method + path | Behavior |
| --- | --- |
| `GET /search` (minimal, titles) | Auth optional/required per PLAN. Local trigram match over `items.title`/`subtitle`; returns `{ id, category, title, subtitle, imageUrl }[]`. **No external fallback, no people/lists/places tabs** (Phase 6). |
| `POST /items/import-external` | Auth required. Validate `ImportExternalItemRequest` (`provider` ∈ allowlist, `externalId`, `category`). Fetch from the provider (live path), normalize via `@legible/providers`, upsert on `(source, source_id)`. Return the `Item`. Reject unknown providers / arbitrary URLs (SSRF guard). |
| `POST /items/create-custom` | Auth required. Validate `CreateCustomItemRequest`. Insert an item with `source = 'user_created'`, `created_by = caller`. Return the `Item`. |
| `GET /items/:id` | Auth required. Return the item (+ optional stats summary). |
| `POST /ratings` | Auth required. Validate `CreateRatingRequest`. Upsert on `(user_id, item_id)`. Attach 0–6 `mediaAssetIds` as `gallery` `media_attachments` (caller must own each — Phase 2 ownership-403). Apply `tagIds`. Write the single `activity_events` row. Recompute stats. Emit `rating_created`. Return the `Rating`. Reject the D7 invalids with 4xx + no side effects. |
| `PATCH /ratings/:id` | Auth required; owner only (403 otherwise). Update value/review/visibility/tags/photos; update the activity event + stats. |
| `DELETE /ratings/:id` | Auth required; owner only (403 otherwise). Remove the rating, its `activity_events` row, `rating_tags`, and gallery attachments; recompute stats. |

`addToRankingIds` is accepted in the DTO but **ignored** in Phase 3 (rankings
are Phase 7); the deferral is documented, not silently dropped.

### DTOs (`@legible/types` + `@legible/validators`, following §18)

- `CreateRatingRequest` — `{ itemId: string; ratingValue: number (0.5‥5.0 half-step); reviewText?: string; mediaAssetIds?: string[] (0‥6); tagIds?: string[]; experiencedAt?: string; visibility: Visibility; addToRankingIds?: string[] }`.
- `UpdateRatingRequest` — partial of the editable rating fields for `PATCH`.
- `ImportExternalItemRequest` — `{ provider: 'tmdb' | 'google_books' | 'google_places' | 'spotify'; externalId: string; category: Category }`.
- `CreateCustomItemRequest` — `{ category: Category; title: string; subtitle?: string; description?: string; imageUrl?: string; locationLat?: number; locationLng?: number; city?: string; region?: string; country?: string; metadata?: Record<string, unknown> }`.
- `ItemSearchResult` — `{ id: string; category: Category; title: string; subtitle?: string; imageUrl?: string }` (the local subset of §18 `SearchResult`).

Reuse the existing `Visibility`, `Category`, `Item`, `Rating` types
(`@legible/types`) and `RatingValueSchema` / `ItemSchema` / `RatingSchema`
(`@legible/validators`). New schemas accept a valid fixture and reject the D7
invalids (out-of-range / non-half-step value, missing `itemId`, bad
`visibility`, > 6 `mediaAssetIds`) plus unknown `provider` / `category`.

### `@legible/providers` package (new, runtime-agnostic)

Pure normalization importable by both Deno edge functions and Node/Vitest. No
network — each function takes an already-fetched provider payload and returns a
normalized item shape:

- `normalizeTmdb(payload, kind: 'movie' | 'tv') → NormalizedItem` — category
  `movie`/`show`, `source = 'tmdb'`, `source_id = String(payload.id)`, title,
  subtitle (year), `image_url` from the poster path.
- `normalizeGoogleBooks(volume) → NormalizedItem` — category `book`,
  `source = 'google_books'`, title, subtitle (authors), cover image.
- `normalizeGooglePlaces(place) → NormalizedItem` — category `restaurant` /
  `bar` / `place`, `source = 'google_places'`, title, subtitle (address),
  `location_lat`/`lng`/`city`/`region`/`country`.
- `normalizeSpotify(obj, kind: 'album' | 'track') → NormalizedItem` — category
  `album`/`song`, `source = 'spotify'`, title, subtitle (artist), cover image.

`NormalizedItem` maps cleanly onto an `items` insert and always yields a stable
`(source, source_id)`. Uses only APIs available in both Node 20 and Deno. Live
HTTP fetch + per-provider quota/cap live in the **edge function** (exercised by
`M-provider-import`), keeping the package deterministically testable.

### `@legible/analytics` package (new, stub captor)

A tiny typed event captor that is a no-op/`console.*` sink until Phase 12:

- `type AnalyticsEvent = { name: 'rating_created'; properties: {...} } | …`
  (event-name union grows in Phases 5/6/7/8).
- `captureEvent(captor, event)` / a `Captor` interface so handlers depend on an
  injected captor (testable with a spy) and Phase 12 swaps the no-op for the
  real PostHog client. `rating_created` properties: `{ itemId, category,
  ratingValue, hasReview, photoCount, visibility }`.

### CLI / scripts touched

- `supabase/package.json`: add `db:assert-ratings` (asserts subtitle trigram
  coverage, the `ratings` unique `(user_id, item_id)` constraint, the
  `activity_events` shape, `item_stats`/`user_stats` presence, and any Phase 3
  stats/event trigger if PLAN chooses triggers) and `test:ratings-rls` (psql
  test of the rating write path + baseline visibility). Same pattern Phase 1/2
  used for `db:assert-schema` / `db:assert-media` / `test:media-rls`.
- New packages get standard `test` / `typecheck` / `lint` scripts so repo-wide
  `pnpm -r` gates pick them up.

## Dependencies

### Tooling / runtime (unchanged from Phase 1/2)

- pnpm 10.x, Node 20 LTS, `supabase` CLI + Docker for the local stack; Deno
  runtime bundled with the Supabase CLI for `functions` typecheck/serve.

### New libraries

- `zod` ^3 (already present) for the new DTO schemas. The pure
  `@legible/providers` and `@legible/analytics` packages need **no** new runtime
  library (normalization is field mapping; the captor is an interface).
- The live `import-external` path uses `fetch` (built into Deno) — no HTTP
  client dependency. Provider SDKs are **not** added.

### Services

- External providers (live path only, behind `M-provider-import`): **TMDB**
  (api key), **Google Books** (keyless), **Google Places** (billed key + quota
  cap), **Spotify** (client-credentials). Automated verification does **not**
  call any provider (fixtures + SQL only).
- **Supabase** local stack for `db:reset` / `db:assert-ratings` /
  `test:ratings-rls` and the manual rate-with-photo check.

### Env vars

- New, server-only (edge function env; never `EXPO_PUBLIC_*`):
  `TMDB_API_KEY`, `GOOGLE_PLACES_API_KEY`, `SPOTIFY_CLIENT_ID`,
  `SPOTIFY_CLIENT_SECRET`. Added to `.env.example` with empty values. Google
  Books needs none. Their absence does not affect the automated gate.
- Reuse `SUPABASE_SERVICE_ROLE_KEY`, `EXPO_PUBLIC_SUPABASE_URL`,
  `EXPO_PUBLIC_SUPABASE_ANON_KEY` from Phase 1.

## Observability

- **Logs.** Edge functions emit structured `console.*` JSON (request id, route,
  outcome, item/rating id, provider; never secrets or full payloads). Sentry
  breadcrumbs wired in Phase 12.
- **Metrics.** Phase 3 owns the `rating_created` PostHog event (project O3
  partial), emitted through the `@legible/analytics` stub captor with
  structured properties. No real PostHog client until Phase 12. `search_executed`
  is Phase 6, `save_*` events Phase 5 — not emitted here.
- **Alerts.** None in Phase 3. (Google Places spend alerting is documented in
  RISKS for the live path; the quota cap, not an alert, is the in-phase control.)

## Deployment

- **Feature flag.** None — backend plumbing with no user-facing surface to gate
  (the mobile rate UI that would be flagged is Phase 4+).
- **Migration.** Yes — the search-support index, and (if PLAN chooses triggers)
  the stats/activity-event recompute. All forward-only SQL under
  `supabase/migrations/`. Local rollback = `supabase db reset`.
- **Rollback plan.** Nothing is in production. Schema additions are additive
  (a new index; optional triggers guarded with `create or replace`). A later
  phase needing to change a Phase-3 object writes a new forward-only migration.

## Out of scope / future work

- Mobile rate-and-post UI + client upload state machine (Phase 4+ once auth
  exists).
- Full five-tab Search UI, tsvector relevance, typo tolerance, external
  fallback inside search, visibility scoping in search (Phase 6).
- Avatar-via-media B1 partial (Phase 4); feed / post detail / likes / comments /
  saves / reactions (Phase 5); rankings + `addToRankingIds` (Phase 7); accolade
  XP recalc on rating events (Phase 9); notifications (Phase 10); admin item
  merge/dedupe (Phase 11).
- Real PostHog/Sentry SDK install + sanity sweep (Phase 12).
- Async/queue-based stats or accolade recompute if volume outgrows the
  synchronous path (documented trigger in RISKS).

## Decisions locked at /scope-feature

User-confirmed during the scope interview (2026-05-28):

1. **Phase 3 is the backend rating vertical only — no mobile UI.** Because
   auth/accounts land in Phase 4, there is no logged-in user to drive a rate
   screen; the rate flow is exercised via authenticated API calls (seeded
   users / service tokens) with a manual live check, mirroring Phase 2. N8/N9
   simulator timing is already deferred to Phase 12.
2. **Providers are pure-normalized + fixture-tested; live import is manual.**
   `@legible/providers` normalizes all four providers (TMDB/Google Books/Google
   Places/Spotify) against committed fixture JSON in the automated gate; the
   live `POST /items/import-external` round-trip against real provider APIs
   (incl. Places billing cap + Spotify OAuth) is `M-provider-import`. No
   provider keys are needed for the automated gate.
3. **`rating_created` is emitted through a new `@legible/analytics` stub
   captor.** Handlers depend on an injected typed captor (unit-tested with a
   spy); the real PostHog client is swapped in at Phase 12. No SDK now.
4. **Rating photos in; avatar-via-media moves to Phase 4.** Phase 3 wires
   create-rating → 0–6 `gallery` attachments through the existing
   `/media/attachments` pipeline; the ROADMAP's indicative "B1 (avatar via
   media)" partial moves to Phase 4 where profile edit actually lands.

## Open questions / blockers

Unknowns recorded in prose for `/plan-feature` to resolve or for `/goal` to
surface — **not** placeholders in any executable area.

1. **Subtitle search index form.** Second `gin (subtitle gin_trgm_ops)` index
   vs a combined `coalesce(title,'')||' '||coalesce(subtitle,'')` expression
   index. PLAN picks one; both satisfy D1's "title/subtitle within a trigram
   index". No tsvector (Phase 6).
2. **Stats + activity-event mechanism.** Postgres triggers (one migration, DB
   guarantees the invariant) vs edge-function handler logic in one transaction
   (testable via the function, no trigger). PLAN decides; affects whether there
   is a stats migration and what `db:assert-ratings` asserts.
3. **`items` RLS posture.** Confirm whether `items` stays RLS-disabled
   (service-mediated writes) or gets an explicit permissive select + restricted
   insert policy. Catalog stays world-readable either way; PLAN confirms the
   policy so `test:ratings-rls` asserts the right thing.
4. **Minimal search endpoint shape.** `GET /search?tab=titles` (the real search
   route, titles-only subset that Phase 6 extends) vs a dedicated `GET /items?q=`.
   PLAN picks the name that lets Phase 6 extend rather than replace.
5. **Re-rate verb transition + delete semantics.** Confirm: re-rating that adds
   `review_text` flips the existing event's verb `rated → reviewed` (no second
   event); `DELETE` removes the event in Phase 3 (the likes/comments
   soft-tombstone is Phase 5, where those interactions first exist).
6. **Provider keys + Places quota location.** Real TMDB / Places / Spotify keys
   for `M-provider-import`; the per-user quota + daily cap for Google Places
   lives in the edge function. Not needed for the automated gate; PLAN notes
   where the cap is enforced.
7. **Edge-function grouping.** One `items` + one `ratings` function vs a single
   combined function. PLAN decides; routes above are binding regardless.
