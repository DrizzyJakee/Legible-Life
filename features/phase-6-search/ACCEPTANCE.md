# ACCEPTANCE: phase-6-search

Every item is independently verifiable and gets a checkbox the `/goal` loop ticks.
These decompose project [`ACCEPTANCE.md`](../../project/ACCEPTANCE.md) items
**I1–I5** and partial **O3** (`search_executed`) into testable Phase-6 behaviors.
Each item names the automated command(s) from [`VERIFY.md`](VERIFY.md) that prove
it (or the manual check when it cannot be automated deterministically).

> Verification posture mirrors Phase 4/5: pure DTOs + the sparse-fallback helper +
> provider search-by-query normalizers are Vitest-tested (no network); relevance,
> typo tolerance, and visibility scoping are psql-proven against the local stack;
> the five-tab Search screen + sectioned Top + tap-routing + non-blocking external
> append are RNTL-tested against a mocked Supabase client; the live five-tab
> search and the live external provider search are manual checks.

## Search surface & navigation (I1, I2)

- [ ] P6a — The Search screen renders **exactly five tabs in order: Top, People,
  Lists, Titles, Places** — no extra tabs and no filter chips (RNTL). _(I1)_
- [ ] P6b — The **Top** tab is **sectioned People-first**: a People section renders
  first (when people match), then Lists, then Titles/Places, each capped, with a
  "see all" that switches to the matching tab (RNTL). _(I2)_
- [ ] P6c — The **People** tab returns profiles matching `username` / `display_name`
  via tsvector + trigram relevance ordering; People is never gated (search includes
  people from day one) (psql `test:search-relevance`). _(I2, I3)_

## Relevance & typo tolerance (I3)

- [ ] P6d — The **Lists** tab returns rankings matching `title` / `description`,
  relevance-ordered, with creator + preview items in the `SearchResult` `ranking`
  shape (psql `test:search-relevance`). _(I3)_
- [ ] P6e — The **Titles** tab returns items matching `title` / `subtitle`,
  relevance-ordered, each result including `category` and image (psql). _(I3)_
- [ ] P6f — The **Places** tab returns location-bearing items (the
  `restaurant`/`bar`/`place` category set) matching the query, relevance-ordered
  (psql). _(I3)_
- [ ] P6g — **Typo tolerance:** a query within **edit distance ≤ 2** of a seeded
  title/name still returns the row (a `pg_trgm` similarity threshold), proven on a
  deliberately misspelled-vs-correct seed pair (psql `test:search-relevance`).
  _(I3)_
- [ ] P6h — **Relevance ordering:** for the same query, an exact / prefix match
  ranks **above** a fuzzy (typo) match (psql `test:search-relevance`). _(I3)_

## Non-blocking external fallback (I4)

- [ ] P6i — The first-pass `GET /search` returns local results **without awaiting
  any provider call** and signals sparse Titles/Places (`count < N`); the mobile
  screen renders local rows before any external rows (handler/helper unit test +
  RNTL render-order assertion). _(I4)_
- [ ] P6j — External fallback **triggers only when local `count < N`** for a
  category: the pure `shouldFallBackExternal(localCount, category)` helper returns
  false when local results are plentiful and true when sparse (Vitest). _(I4)_
- [ ] P6k — Provider **search-by-query** normalizers (TMDB / Google Books / Google
  Places / Spotify) map provider *search* payloads → `external_item`
  `SearchResult`s (`provider`, `externalId`, `category`, `title`, `subtitle?`,
  `imageUrl?`) against committed fixtures, no network (Vitest
  `@legible/providers`). _(I4, D2-adjacent)_
- [ ] P6l — Tapping an `external_item` imports it via the unchanged Phase 3
  `POST /items/import-external` and routes into the Phase 5 rate flow pre-filled
  (RNTL). _(I4)_

## Visibility scoping (I5)

- [ ] P6m — A **non-friend** viewer never sees a `private` or `friends`-only
  ranking in Lists/Top; an **accepted friend** sees the `friends`-only ranking; the
  **owner** sees their own (psql `test:search-rls`). _(I5)_
- [ ] P6n — **Blocked** users are excluded in **both** directions across all tabs: a
  blocked user's profile and lists do not appear for the blocker, and the blocker's
  do not appear for the blocked user (psql `test:search-rls`). _(I5)_
- [ ] P6o — **Muted** users **still appear** in search results (mute affects the
  feed only); items and people are a public catalog with no per-viewer visibility
  (psql `test:search-rls`). _(scope decision 4)_

## Tap targets (scope decision 2)

- [ ] P6p — Tapping a **People** result routes to the existing profile; a **Lists**
  result to the Phase 7 list-detail stub route; a **Title/Place** result into the
  Phase 5 rate flow with the item pre-filled (RNTL). _(scope decision 2)_

## Observability (partial O3)

- [ ] P6q — `search_executed` emits **once per executed search** with structured
  properties `{ tab, queryLength, resultCount }` and **never the raw query text**
  (Vitest `@legible/analytics` spy + the handler path). _(partial O3)_

## Contracts, schema, edge cases & gates

- [ ] P6r — `SearchTab` / `SearchResult` / `SearchResponse` DTOs + Zod schemas
  accept valid fixtures and reject invalids (bad tab, empty/below-min `q`, unknown
  `SearchResult.type`, `external_item` with unknown provider/category) (Vitest
  `@legible/validators`). _(I1, I4)_
- [ ] P6s — The new `search` edge function typechecks under the Deno tsconfig
  importing `@legible/types` / `@legible/validators` / `@legible/providers` /
  `@legible/analytics`, with **no `any`** (`pnpm --filter supabase run typecheck`).
- [ ] P6t — `db:reset` applies the tsvector-columns + `search_*`-functions
  migration(s) cleanly and runs the extended `seed.sql` (additional people /
  rankings across visibilities + a blocked-author list / Titles + Places items +
  the typo fixture pair) (`pnpm --filter supabase run db:reset`).
- [ ] P6u — `db:assert-search`: the tsvector generated columns + GIN indexes are
  present on `items` / `rankings` / `profiles`; the `search_*` SQL function(s) are
  present and `SECURITY DEFINER`; relevance + visibility wiring is in place (psql).
- [ ] P6v — **Below-min / empty query** returns empty results with no DB hit and no
  crash; the empty-state renders (handler/helper unit test + RNTL). _(edge case)_
- [ ] P6w — **Repo-wide gates green:** `pnpm install --frozen-lockfile`,
  `pnpm -r list --depth -1`, `pnpm run lint`, `pnpm run typecheck`,
  `pnpm exec prettier --check .`, and `pnpm run test` all exit 0 (Phase-6 roll-up;
  TS strict, no `any`, no new unlocked dependency).

## Manual (surfaced by `/handoff`, not auto-run)

- [ ] M-search-e2e — Live five-tab search against a served stack + the mobile
  build: People/Lists/Titles/Places return relevance-ordered, visibility-scoped
  results; Top is sectioned People-first; tapping routes correctly; the
  `search_executed` log line fires. **Gated on `B-edge-fn-bundling`** (served
  workers 503 on boot), exactly like Phase 5's `M-feed-e2e`. Backs full-confidence
  **I1–I3 / I5 / O3** beyond the mocked-client + psql automated gate.
- [ ] M-search-external — Live external provider search-by-query (needs the Phase 3
  provider keys): a Titles/Places query with a sparse local catalog hydrates real
  TMDB / Google Books / Google Places / Spotify `external_item` candidates that
  append **without blocking** the local results and import + rate correctly. Backs
  full-confidence **I4** beyond the fixture-tested normalizers + the
  `shouldFallBackExternal` unit test.
- [ ] M-supabase-services-up — Start the local stack (`supabase start`) and confirm
  healthy before the SQL-backed verifier commands (carried over from Phase 1–5).
