# SPEC: phase-6-search

> Phase 6 of the Legible Life roadmap. Source-of-truth design lives in
> [`../../project/SPEC.md`](../../project/SPEC.md),
> [`../../project/ACCEPTANCE.md`](../../project/ACCEPTANCE.md) (items **I1–I5** and
> partial **O3** — `search_executed`),
> [`../../ROADMAP.md`](../../ROADMAP.md) (Phase 6 detail + Phasing Decision #2 —
> "Search is split"), and
> [`../../legible_life_agentic_context_v1_1.md`](../../legible_life_agentic_context_v1_1.md)
> §12 (Search and Discovery — search-must-cover, the locked tab set, the MVP
> Postgres full-text + trigram backend, and the search-then-external-fallback
> flow), §18 (`GET /search?q=&tab=…` + the `SearchResult` union), and §10
> (`profiles` / `items` / `rankings` DDL + the existing trigram GIN indexes).
> Where this phase doc conflicts with the project docs, the project docs win and
> this phase doc must be amended.

## Problem

Phase 3 shipped a **minimal** item search — `GET /items/search?q=` (trigram
ILIKE on `items.title || subtitle`, good enough for the `+` rate flow) — and
Phase 4/5 made the social graph and the feed real. But the **Search tab is still
the Phase 1 placeholder**: a user cannot find a *person* to friend/follow, cannot
discover a *list*, cannot search *titles* or *places* with relevance ordering or
typo tolerance, and there is no external fallback when the local catalog misses.
The project's second locked navigation surface — **Search → Top / People / Lists
/ Titles / Places** (agentic context §12, locked from day one with People
included) — does not exist.

This phase ships the **full five-tab Search surface**. It adds Postgres
**full-text (tsvector) + trigram** relevance ordering across `profiles`,
`rankings`, and `items` (the trigram GIN indexes already exist from Phases
1/3 — this phase adds the tsvector generated columns + the relevance functions),
**typo tolerance within edit distance ≤ 2** for common cases (a trigram
similarity threshold), a **non-blocking external fallback** that hydrates items
from TMDB / Google Books / Google Places / Spotify when local results are sparse
for a category *without blocking the local-result render*, and **viewer-
visibility scoping** so a new read path never leaks `private`/`friends`-only
content. It lands the real **Search screen** (debounced query, the five locked
tabs, a sectioned People-first **Top** tab, per-entity result rows) wired to a
new `search` edge function (`GET /search?q=&tab=…`), and emits the
`search_executed` engagement event (partial O3).

Building it backend-first behind typed contracts with pure, deterministically
testable logic (DTOs + provider search-by-query normalizers + the sparse-
fallback decision helper) + psql relevance / typo / visibility proofs + RNTL
screen tests is the explicit mitigation for the headline risk that **a new read
path leaks private/friends content** and for the **"search hot path"** perf risk
(generated-column tsvector + trigram index). The phase is **S/M** (smaller than
Phases 4/5): no new mobile auth or feed assembly, and it reuses the Phase 3
item-import + the Phase 5 rate flow unchanged.

## Goals

- **Search has exactly five tabs.** **Top · People · Lists · Titles · Places**, in
  that order, no extra tabs or filter chips (locked navigation). The Search screen
  replaces the Phase 1 placeholder with a debounced query input + a segmented
  control driven by `GET /search?q=&tab=…` (I1).
- **Top mixes entities and surfaces People prominently.** The **Top** tab is
  **sectioned People-first**: a People section first, then Lists, then
  Titles/Places, each capped to a few rows with a "see all" affordance into the
  matching tab (scope decision 3; I2). "Search must include People from day one"
  is honored — People is never behind a flag.
- **Relevance + typo tolerance.** Results are ordered by relevance combining
  **full-text `tsvector` rank** + **trigram similarity**; a query within **edit
  distance ≤ 2** of a seeded title/name still hits common cases (a `pg_trgm`
  similarity threshold) (I3). Exact/prefix matches rank above fuzzy matches.
- **External fallback is non-blocking.** When local results for a category
  (Titles / Places) are **sparse (count < N)**, the app hydrates `external_item`
  candidates from TMDB / Google Books / Google Places / Spotify **without blocking
  the local-result render** — the local rows paint first, the external candidates
  arrive in a second pass and tap-to-import via the existing Phase 3
  `POST /items/import-external` (scope decision 1; I4).
- **Search is visibility-scoped.** No `private` content surfaces; `friends`-only
  **rankings** surface only to accepted friends; **blocked** users are excluded in
  **both directions** across all tabs; **muted** users still appear (mute affects
  the feed only — search is intentional lookup) (scope decision 4; I5).
- **Tap targets are real where they can be.** A **People** result opens the
  existing Phase 4 minimal profile; a **Lists** result opens the Phase 7
  list-detail stub route (as Phase 5 established); a **Title / Place** result
  routes into the **Phase 5 rate flow with the item pre-filled** (consistent with
  post-detail "rate it too"); an **external_item** imports via Phase 3 then routes
  into the same rate flow (scope decision 2).
- **The search event fires.** `search_executed` emits once per executed search
  with structured properties `{ tab, queryLength, resultCount }` — **never the raw
  query text** — through the `@legible/analytics` stub captor (partial O3); the
  real PostHog client is still Phase 12.
- **Verified deterministically.** `SearchResult` / `SearchTab` DTOs + the
  sparse-fallback decision helper + the provider search-by-query normalizers are
  pure and unit-tested (no network); relevance ordering, typo tolerance,
  visibility scoping, blocked-both-ways exclusion, and muted-still-findable are
  proven by psql SQL tests against the local stack; the five locked tabs, the
  sectioned Top, result rows, tap-routing, and the non-blocking external append
  are covered by RNTL screen tests against a **mocked Supabase client**. The live
  five-tab search and the live external provider search are documented manual
  checks. Mirrors the Phase 4/5 verification posture.

## Non-goals

This phase lands **the five-tab Search surface, its relevance/typo backend, the
non-blocking external fallback mechanism, and visibility scoping**. It does
**not** build surfaces other phases own. Explicitly out of scope here (and the
phase that owns each):

- **A managed search engine (Meilisearch / Typesense / OpenSearch).** MVP is
  Postgres full-text + trigram per project SPEC; the managed engine is the
  documented post-MVP seam, not built here.
- **Item detail screen + `GET /items/:id/friend-score` / `global-score`.** Phase 6
  Title/Place taps route into the **Phase 5 rate flow** (scope decision 2); the
  scored item-detail surface lands with its later owner (not Phase 6).
- **Full Lists / rankings + Lists Hub + List·Map** — **Phase 7** (H1–H9). Lists
  results render and link to a Phase 7 list-detail **stub** route; list creation
  and the hub are Phase 7.
- **Full profile-identity surface** — **Phase 8** (B5, J1–J5). People results link
  to the **minimal** profile the Phase 4 `GET /profiles/:username` returns.
- **Notifications / accolades / privacy-admin** — Phases 10 / 9 / 11.
- **Search analytics funnels + the real PostHog client** — **Phase 12**. Phase 6
  emits the `search_executed` event *name* through the stub captor only.
- **`GET /search` p95 SLO gate (N4 < 600 ms).** Phase 6 commits the query shape
  (index-backed tsvector + trigram, single round trip per tab) and an
  `EXPLAIN ANALYZE` sanity note; the formal k6/autocannon budget gate is
  **Phase 12**.
- **Category/tag search as its own tab.** §12 lists "Categories/tags" among
  search-must-cover, but the **locked tab set is the five tabs only** (I1). Tag
  matches fold into Titles relevance where cheap; a dedicated category browser is
  post-MVP.
- **Admin merge/dedup of `external_item` imports.** Importing an `external_item`
  reuses the Phase 3 idempotent upsert on `(source, source_id)`; admin
  merge/dedupe of near-duplicates is **Phase 11**.
- **Search history / suggestions / autocomplete-as-you-type beyond a debounce.**
  Post-MVP.

## User stories

- As **a user**, I want to open Search, type a name, and immediately see the
  **people** who match so I can friend or follow them — People is the first thing I
  see.
- As **a user**, I want to search **lists**, **titles**, and **places** with
  relevance ordering, and still find something when I **misspell** it by a letter
  or two.
- As **a user**, when the local catalog doesn't have the movie/book/album/place I
  searched, I want the app to **offer web results** I can tap to add — without the
  local results feeling slow while it does.
- As **a user**, I want tapping a result to **do the obvious thing**: open a
  profile, open a list, or drop me into rating that title/place.
- As **a security reviewer**, I need every search read to enforce visibility
  server-side (`can_view` for lists, blocked-both-ways exclusion) so this new read
  path never leaks `private`/`friends` content.
- As **the build agent**, I need a stable `GET /search?q=&tab=…` returning a typed
  `SearchResult` union and a pure sparse-fallback decision so Phase 7's list
  surfaces and Phase 8's profile surfaces consume search without re-deriving
  relevance or visibility.

## Data model

The tables already exist from Phase 1 §10 migrations: `profiles`
([`...000002`](../../supabase/migrations/20260528000002_profiles.sql) — with
`profiles_username_trgm_idx` + `profiles_display_name_trgm_idx`), `items`
([`...000004`](../../supabase/migrations/20260528000004_items.sql) — with
`items_title_trgm_idx`, `items_category_idx`, `location_lat`/`location_lng`/`city`)
+ `items_subtitle_trgm_idx`
([`...000018`](../../supabase/migrations/20260528000018_item_search.sql)), and
`rankings` ([`...000008`](../../supabase/migrations/20260528000008_rankings.sql) —
with `rankings_title_trgm_idx`). Phase 4 shipped `can_view(viewer, owner,
visibility)` / `are_friends` and the `blocks` / `mutes` tables
([`...000022`](../../supabase/migrations/20260528000022_friend_visibility.sql),
[`...000020`](../../supabase/migrations/20260528000020_block_mute.sql)). Phase 6
reuses all of these and adds the following **forward-only** migration(s) (exact
file split is a PLAN decision; the objects below are binding).

### Full-text columns + indexes (the relevance upgrade)

The existing trigram GIN indexes give fuzzy matching but no relevance rank. Phase
6 adds **generated `tsvector` columns + GIN indexes** so relevance ordering is
index-backed (RISKS "search hot path"):

- `items` — a `tsvector` over `title` (weight A) + `subtitle` (weight B) + (cheap)
  `metadata`-derived tag text; GIN index.
- `rankings` — a `tsvector` over `title` (weight A) + `description` (weight B); GIN
  index.
- `profiles` — a `tsvector` over `username` (weight A) + `display_name` (weight A);
  GIN index. (Trigram on username/display_name already exists for typo tolerance.)

Whether each is a stored **generated column** (`generated always as
(to_tsvector(...)) stored`) vs. a trigger-maintained column, the exact weight
labels, and whether `items` folds in tag text are **PLAN decisions**; the
invariant — *relevance is `tsvector`-ranked + trigram-similarity, index-backed* —
is binding and SQL-testable. `pg_trgm` is already enabled (migration 0001).

### Search SQL functions (visibility-scoped, relevance-ordered)

`SECURITY DEFINER`, `STABLE`, pinned `search_path` functions (mirroring the
Phase-2 `media_visible_to` / Phase-4 `can_view` / Phase-5 `feed_*` pattern), one
per entity, taking `(viewer uuid, q text, lim int)` and returning relevance-
ordered rows:

- **People** — `profiles` matched by tsvector + trigram on username/display_name,
  excluding **blocked** (either direction) via the `blocks` table; **muted are NOT
  excluded** (scope decision 4). Profiles have no per-row visibility (public
  identity).
- **Lists** — `rankings` matched by tsvector + trigram on title/description,
  scoped by `can_view(viewer, rankings.user_id, rankings.visibility)` (private
  hidden, friends-only to accepted friends, blocked-both-ways excluded). Preview
  items hydrated per the `SearchResult` `ranking` shape.
- **Titles** — `items` matched by tsvector + trigram on title/subtitle; items are
  a **public catalog** (no per-viewer visibility); includes `category` + `image`.
- **Places** — `items` whose category ∈ the location-bearing set
  (`restaurant` / `bar` / `place`; the exact set is a PLAN decision) matched the
  same way; surfaces city/location where present.

Relevance = a documented blend of `ts_rank`(/`ts_rank_cd`) over the tsvector
query + `word_similarity`/`similarity` for typo tolerance, with a similarity
threshold tuned so **edit distance ≤ 2** common cases still hit (I3). Exact/prefix
matches outrank fuzzy. The precise blend, threshold, and whether **Top** is one
aggregating function vs. a server-side union of the four is a **PLAN decision**;
the ordering + typo + scoping invariants are binding and SQL-testable
(`test:search-relevance`, `test:search-rls`).

### Non-blocking external fallback (I4)

A **pure decision helper** — e.g. `shouldFallBackExternal(localCount, category) →
boolean` with the per-category sparse threshold `N` — decides when to hydrate
external candidates. The local `/search` response **never awaits a provider call**
(it returns local rows + a sparse signal); the external candidates are fetched in
a **second pass** (a `?external=1` mode on `/search` vs. a dedicated route is a
PLAN decision) using **provider search-by-query** normalizers added to
`@legible/providers` (TMDB search, Google Books volumes query, Google Places text
search, Spotify search). Each provider result normalizes to a `SearchResult`
`external_item` (`{ provider, externalId, category, title, subtitle?, imageUrl? }`)
that tap-imports via the **unchanged Phase 3 `POST /items/import-external`**. The
helper + the normalizers are pure and Vitest-tested (no network); live provider
calls are the manual check `M-search-external`. The threshold `N`, the second-pass
endpoint shape, and the provider→category mapping are **PLAN decisions**; the
*non-blocking* + *count < N trigger* + *tap-to-import* invariants are binding.

### MVP limits (enforced server-side)

Minimum query length (e.g. ≥ 2 chars) before any DB hit · per-tab result cap
(e.g. ≤ 25) · Top per-section cap (e.g. ≤ 3–5) · external fallback bounded by the
Phase 3 per-invocation Places budget + provider rate limits · `search_executed`
logs `queryLength` not raw text.

## Interface

### Edge function (Supabase Deno runtime, under `supabase/functions/`)

A new `search` function following the Phase 2/3/4/5 ports pattern: a typechecked
handler module (importing `@legible/types` / `@legible/validators` /
`@legible/providers` / `@legible/analytics`) plus a Deno entrypoint with injected
ports (auth, db, providers, captor) so handlers are unit-testable without a live
runtime. Body follows agentic context §18.

| Method + path | Behavior |
| --- | --- |
| `GET /search?q=&tab=top\|people\|lists\|titles\|places` | Auth required. Validate `q` (min length) + `tab`. Return relevance-ordered, **visibility-scoped** results for the tab: **People** (profiles, blocked-both-ways excluded), **Lists** (`can_view`-scoped rankings + preview items), **Titles** (items), **Places** (location-bearing items), **Top** (sectioned People-first union). Local results only — **never awaits a provider call**; includes a sparse signal for Titles/Places when local `count < N`. Emit `search_executed { tab, queryLength, resultCount }`. |
| `GET /search?q=&tab=titles\|places&external=1` (shape is a PLAN decision) | Auth required. The **non-blocking second pass**: run **provider search-by-query** for the sparse category and return `external_item` `SearchResult`s. Bounded by provider budgets; needs provider keys (manual/live path). |

The rate flow + item import **reuse the existing Phase 3 `items` / `ratings`
functions unchanged** (no new rating/import backend). `GET /items/search?q=` from
Phase 3 stays for the `+` compose entry; the canonical five-tab `/search` is new
and owned here.

### DTOs (`@legible/types` + `@legible/validators`, following §18)

- `SearchTab` — `'top' | 'people' | 'lists' | 'titles' | 'places'`.
- `SearchResult` — the §18 union:
  - `{ type: 'person'; id; username; displayName; avatarUrl? }`
  - `{ type: 'ranking'; id; title; creator: PublicProfile; previewItems: ItemPreview[] }`
  - `{ type: 'item'; id; category: Category; title; subtitle?; imageUrl?; score? }`
  - `{ type: 'external_item'; provider: ExternalProvider; externalId; category: Category; title; subtitle?; imageUrl? }`
- `ItemPreview` — minimal `{ id; title; imageUrl? }` for ranking previews (reuse if
  one already exists; PLAN confirms).
- `SearchResponse` — per-tab body: a flat `SearchResult[]` for People/Lists/Titles/
  Places, and a **sectioned** shape for Top (`{ people; lists; titles }` capped)
  plus the sparse signal for Titles/Places. Exact field names are a PLAN decision;
  the union + the locked tab set are binding.
- Reuse the Phase 4 `PublicProfile` / `Visibility` and the Phase 3 `Category` /
  `ExternalProvider` / `EXTERNAL_PROVIDER_VALUES` types unchanged.

New schemas accept valid fixtures and reject: bad `SearchTab`; empty / below-min
`q`; a `SearchResult` with an unknown `type`; an `external_item` with an unknown
`provider` or `category`.

### `@legible/providers` (extend with search-by-query)

Today the package normalizes a fetched-by-id provider payload into a
`NormalizedItem` (Phase 3). Phase 6 adds **search-by-query** normalizers that take
a provider *search* response and return `external_item` candidates (or
`NormalizedItem[]`): `searchTmdb`, `searchGoogleBooks`, `searchGooglePlaces`,
`searchSpotify` (exact names/shapes are a PLAN decision). Pure + isomorphic, no
network in the package; tested against committed fixtures. The live provider HTTP
calls live in the `search` edge function's runtime port (excluded from tsc), like
the Phase 3 `ProviderFetcher`.

### `@legible/analytics` (extend the stub captor)

Add `search_executed` to the `AnalyticsEvent` union with structured properties
`{ tab: SearchTab; queryLength: number; resultCount: number }` (never the raw
query) + an `emitSearchExecuted` helper mirroring `emitRatingCreated`, spy-tested;
`noopCaptor` stays the default until Phase 12. Whether it fires server-side (in
the `search` function) or client-side is a PLAN decision; the **once-per-executed-
search** semantics + the **no-raw-query** rule are binding (partial O3).

### Mobile app (`apps/mobile`, Expo Router)

- **Search screen.** Replace the Phase 1 `app/(tabs)/search.tsx` placeholder with a
  real screen: a debounced query input + a **Top · People · Lists · Titles ·
  Places** segmented control (no extra chips — I1), each tab a `useQuery` against
  `GET /search`. Empty-state (no query / no results) shows an inviting nudge.
- **Result rows.** `PersonRow` (avatar, display name, @username → profile),
  `ListRow` (cover/collage placeholder, title, creator, preview items → Phase 7
  list-detail stub), `ItemRow` (image, title, subtitle, category → rate flow
  pre-filled), `ExternalItemRow` (image, title, provider badge → import → rate).
- **Top tab — sectioned, People-first.** People section first, then Lists, then
  Titles/Places, each capped with a "see all" that switches to the matching tab
  (scope decision 3; I2).
- **Non-blocking external append.** On Titles/Places, render local results
  immediately; when the response signals sparse, fire the second-pass external
  query and **append** an `external_item` section ("From the web") under the local
  rows — the local list never waits on the provider call (I4). Empty/error of the
  external pass degrades gracefully (no crash, local results stay).
- **Tap routing.** Person → existing profile route; ranking → Phase 7 list-detail
  stub; item → `rate` route pre-filled (Phase 5 `rateHref`); external_item →
  `POST /items/import-external` → `rate` pre-filled (scope decision 2).

### CLI / scripts touched

- `supabase/package.json`: add `db:assert-search` (asserts the tsvector generated
  columns + GIN indexes on `items`/`rankings`/`profiles`, the `search_*` SQL
  functions present + `SECURITY DEFINER`, and the visibility wiring), `test:search-
  rls` (psql proof of visibility scoping: private hidden, friends-only to friends,
  blocked-both-ways excluded, muted-still-findable, items/people public), and
  `test:search-relevance` (psql proof of relevance ordering + typo tolerance ≤
  edit distance 2 on a seeded fuzzy fixture + the sparse-trigger threshold). Same
  `docker exec … psql` pattern Phases 1–5 used for `db:assert-*` / `test:*`.
- `supabase/seed.sql`: extend so search has enough material — additional
  `profiles` (incl. a near-spelling pair for the typo fixture), `rankings` across
  visibilities (public / friends / private + a blocked-author list), and `items`
  across Titles + Places categories, plus a deliberately misspelled-vs-correct
  pair so `test:search-relevance` is deterministic. Listed in PLAN Allowed Files.
- New package scripts (none expected; `@legible/providers` / `@legible/analytics`
  / `@legible/validators` already have `test` / `typecheck` / `lint`).

## Dependencies

### Tooling / runtime (unchanged from Phase 1–5)

- pnpm 10.x, Node 20 LTS, the `supabase` CLI + Docker for the local stack; the Deno
  runtime bundled with the CLI for `functions` typecheck/serve; jest-expo + React
  Native Testing Library (already wired) for the Search screen tests.

### Libraries

- **No new runtime library is expected.** The mobile app already has
  `@tanstack/react-query` ~5 (search queries + the non-blocking second pass),
  `expo-image` ~3 (result thumbnails), and `@supabase/supabase-js` ~2. A debounce
  is hand-rolled or via an existing util (no new dep). The relevance is in **SQL**
  (tsvector + `pg_trgm`, already enabled) — no search library. If PLAN finds a
  small primitive gap (e.g. a debounced input or a segmented control already used
  by Home), it reuses `@legible/ui` rather than adding a dep.
- `zod` ^3 (already present) for the new `SearchResult` / `SearchTab` schemas.

### Services

- **Supabase** local stack for `db:reset` / `db:assert-search` / `test:search-rls`
  / `test:search-relevance` and the manual live e2e check.
- **External metadata providers** (TMDB / Google Books / Google Places / Spotify)
  for the **live** external fallback only — same keys as Phase 3, in edge-function
  env. The automated gate (local search + the sparse-trigger logic + the
  normalizers against fixtures) does **not** require them.

### Env vars

- Reuse `EXPO_PUBLIC_SUPABASE_URL`, `EXPO_PUBLIC_SUPABASE_ANON_KEY`,
  `SUPABASE_SERVICE_ROLE_KEY` from Phase 1 and the Phase 3 provider keys
  (`TMDB_API_KEY` / `GOOGLE_PLACES_API_KEY` / `SPOTIFY_CLIENT_ID` /
  `SPOTIFY_CLIENT_SECRET`) for the live external search. No new env var expected;
  provider keys stay server-side, never `EXPO_PUBLIC_*`.

## Observability

- **Logs.** The `search` edge function emits structured `console.*` JSON (request
  id, route, tab, viewer id, query length, result count, whether external fallback
  ran; **never the raw query text or secrets**). Sentry breadcrumbs in Phase 12.
- **Metrics.** Phase 6 owns one engagement event (partial O3): `search_executed`
  `{ tab, queryLength, resultCount }` through the `@legible/analytics` stub captor.
  No real PostHog client until Phase 12.
- **Alerts.** None in Phase 6. Provider spend/rate-limit alerting (Places) is the
  operational follow-up carried from Phase 3.

## Deployment

- **Feature flag.** None required — Search is foundational, not gated. The external
  fallback degrades gracefully when provider keys are absent (local results still
  render), which is the de-facto kill switch for the external path.
- **Migration.** Yes — the tsvector generated columns + GIN indexes + the
  `search_*` SQL functions, forward-only under `supabase/migrations/`. Additive
  (new columns/indexes/functions); no destructive change to existing tables. Local
  rollback = `supabase db reset`.
- **Rollback plan.** Nothing is in production. Schema additions are additive;
  the Search screen ships behind the same EAS/dev build. The external fallback can
  be effectively disabled by removing provider keys; no migration needed.

## Out of scope / future work

- Managed search engine (Meilisearch / Typesense / OpenSearch) — post-MVP.
- Item-detail screen + `friend-score` / `global-score` endpoints — later owner;
  Phase 6 Title/Place taps route into the Phase 5 rate flow.
- Full Lists / Lists Hub / List·Map (Phase 7); full profile-identity (Phase 8).
- `GET /search` p95 SLO gate N4 (Phase 12) — Phase 6 commits the query shape + an
  `EXPLAIN ANALYZE` note.
- Real PostHog / Sentry SDK + the `search_executed` funnel assembly (Phase 12).
- A dedicated Categories/tags tab (locked tab set is the five tabs); tag matches
  fold into Titles relevance only.
- Admin merge/dedup of imported `external_item`s (Phase 11).
- Search history / suggestions / typeahead beyond a debounce; per-user search rate
  limiting beyond Supabase defaults + the Phase 3 Places budget (Phase 11/12).

## Decisions locked at /scope-feature

User-confirmed during the scope interview (2026-05-29):

1. **The non-blocking external fallback ships as a full mechanism** (scope decision
   1): provider **search-by-query** normalizers added to `@legible/providers`;
   `/search` returns local results immediately and signals sparse categories; a
   **non-blocking second pass** returns `external_item` candidates that tap-import
   via the unchanged Phase 3 `POST /items/import-external`. **Live** provider calls
   are the manual check `M-search-external` (need keys); the automated gate proves
   the `count < N` trigger, the pure `shouldFallBackExternal` helper, the
   normalizers (against fixtures), and the non-blocking render order. Fully
   satisfies I4.
2. **Title / Place result taps reuse the Phase 5 rate flow with the item
   pre-filled** (scope decision 2) — no new item-detail screen this phase
   (consistent with post-detail "rate it too"). People → the existing Phase 4
   minimal profile; Lists → the Phase 7 list-detail **stub** route (as Phase 5
   established); external_item → import (Phase 3) → rate pre-filled.
3. **The Top tab is sectioned, People-first** (scope decision 3): a People section
   first, then Lists, then Titles/Places, each capped with a "see all" into the
   matching tab. Deterministic + SQL-testable; satisfies "surface People
   prominently" (I2) literally. (Not a blended cross-entity relevance score.)
4. **Search visibility = blocked-both-ways excluded; muted still findable**
   (scope decision 4): blocked users are excluded in **both** directions across all
   tabs; **muted** users **still appear** in search (mute affects the feed only —
   search is intentional lookup). Items + people are a **public catalog** (no
   per-viewer visibility); only **Lists** (rankings) are `can_view`-scoped (private
   hidden, friends-only to accepted friends). `search_executed` logs `tab` +
   `queryLength` + `resultCount`, never the raw query text.

## Open questions / blockers

Unknowns recorded in prose for `/plan-feature` to resolve or for `/goal` to
surface — **not** placeholders in any executable area.

1. **tsvector home + relevance blend.** Stored **generated columns** vs.
   trigger-maintained tsvector; the `ts_rank`(/`ts_rank_cd`) vs.
   `word_similarity` weighting; the exact `pg_trgm` similarity threshold that
   makes **edit distance ≤ 2** common cases hit (I3) while keeping precision; and
   whether `items` folds tag/`metadata` text into its vector. PLAN pins these so
   `test:search-relevance` asserts ordering + typo deterministically.
2. **Search SQL function shape.** One polymorphic `search(viewer, q, tab, lim)`
   function vs. per-entity `search_people` / `search_lists` / `search_titles` /
   `search_places`, and how **Top** aggregates the four in one round trip
   (sectioned). PLAN pins the object(s) `db:assert-search` asserts.
3. **External second-pass endpoint shape.** A `?external=1` mode on
   `GET /search?tab=titles|places` vs. a dedicated `GET /search/external`; how the
   sparse signal is returned on the first pass; and how the client fires the second
   pass without blocking the local render. PLAN decides; the non-blocking + tap-
   to-import invariants are binding.
4. **Provider search-by-query surface.** Which provider *search* endpoints (TMDB
   `/search/{movie,tv}`, Google Books `volumes?q=`, Google Places Text Search,
   Spotify `/search`), where the live HTTP lives (the `search` runtime port,
   excluded from tsc, like Phase 3's `ProviderFetcher`), and the per-provider →
   `Category` mapping. PLAN confirms; the normalizers are pure + fixture-tested.
5. **Sparse threshold `N` per category + the decision-helper home.** The value of
   `N` (e.g. < 5 local for Titles, < 3 for Places) and where
   `shouldFallBackExternal(localCount, category)` lives (`@legible/validators`
   shared constants vs. a small search util). PLAN picks so the Vitest target is
   concrete.
6. **Places tab definition.** Which item categories count as "places"
   (`restaurant` / `bar` / `place`; is `event` included?), and whether Places is a
   filtered Titles query or its own SQL function surfacing city/location. PLAN
   confirms.
7. **Top tab caps + section order + "see all".** Per-section row cap (≤ 3–5), the
   People-first order, and the "see all → switch tab" affordance. PLAN confirms the
   RNTL-asserted shape.
8. **`SearchResult` / `SearchResponse` DTO home + shape.** The §18 union home
   (`@legible/types`) + the Top sectioned response field names + whether `ranking`
   `previewItems` are hydrated in the same round trip (no N+1). PLAN pins.
9. **`search_executed` firing site + properties.** Server-side (in the `search`
   function) vs. client-side, and the property set (`tab`, `queryLength`,
   `resultCount` — never raw query). PLAN confirms what the analytics/handler test
   asserts.
10. **Min query length + debounce.** The minimum `q` length before a DB hit
    (e.g. ≥ 2) and the client debounce interval; the below-min path returns empty
    without a DB hit. PLAN confirms.
11. **Tap-target routes confirmation.** Person → profile, ranking → Phase 7
    list-detail stub, item → rate pre-filled, external_item → import → rate are
    acceptable Phase 6 targets (deep item-detail is a later phase).

## Blockers

- **B-supabase-services-up.** The local stack must be up (`supabase start`) before
  the SQL-backed verifier commands (`db:reset`, `db:assert-search`,
  `test:search-rls`, `test:search-relevance`) run — carried over from Phase 1–5.
- **B-provider-keys-for-search (soft).** The **live** external search (TMDB /
  Google Books / Google Places / Spotify search-by-query) needs the Phase 3
  provider keys in edge-function env. The automated gate (local search + the
  sparse-trigger logic + the normalizers against fixtures + the rate/import
  reuse) does **not** require them; only the live half of `M-search-external` does,
  exactly as Phase 3 documented for import.
- **B-edge-fn-bundling (cross-cutting, carried from Phase 5).** The served
  edge-runtime container bind-mounts only `supabase/functions`, so `@legible/*`
  resolves outside the mount and served workers 503 on boot. This blocks the
  **live** `M-search-e2e` (served `search` function) — exactly as it blocks Phase
  5's `M-feed-e2e` — but **not** the automated gate (the `search` handler is
  typecheck-only; the SQL is psql-proven; the mobile screen mocks the API). Owned
  by `features/edge-function-package-bundling`; sequence before any live serve /
  TestFlight.
