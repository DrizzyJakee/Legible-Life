# VERIFY: phase-6-search

Every automated command below is parsed by the `verifier` subagent. A feature is
verified only when every required automated command exits 0. Manual checks are
recorded separately and surfaced by `/handoff` but not run automatically.

The automated set is intentionally **deterministic without network, live provider
keys, or a device** (scope decisions 1–4): the `SearchResult` / `SearchTab` /
`SearchResponse` DTOs + the pure `shouldFallBackExternal` sparse-decision helper
are unit-tested in `@legible/validators`; the provider **search-by-query**
normalizers are fixture-tested in `@legible/providers`; the `search_executed`
event is spy-tested in `@legible/analytics`; relevance ordering, typo tolerance
(edit distance ≤ 2), visibility scoping (private/friends/blocked-both-ways/
muted-still-findable), and the sparse-trigger threshold are proven by psql SQL
tests against the local stack; the five locked tabs, the sectioned People-first
Top, result rows + tap-routing, and the non-blocking external append are tested in
`apps/mobile` with React Native Testing Library against a **mocked Supabase
client**. The live five-tab search is the manual check `M-search-e2e`, and the
live external provider search is `M-search-external`.

> Prerequisite: the SQL- and serve-backed commands (`db:reset`, `db:assert-search`,
> `test:search-rls`, `test:search-relevance`, `test:functions-boot`) require the
> local Supabase stack to be up (`supabase start`), exactly as Phase 1–5 did
> (`M-supabase-services-up`). Before `check:vendor-sync` / `test:functions-boot`,
> run `vendor:shared` so `supabase/functions/_shared/` reflects the Phase-6 package
> edits (the landed `B-edge-fn-bundling` mechanism).

## Automated Commands

| Command | Purpose | Required | Last result |
| --- | --- | --- | --- |
| `pnpm install --frozen-lockfile` | Workspace install resolves cleanly against the committed lockfile (no new runtime dep expected; any new package must be locked). Backs P6w. | yes | Not run |
| `pnpm -r list --depth -1` | Every workspace registers, including any new package. Backs P6w. | yes | Not run |
| `pnpm run lint` | ESLint passes repo-wide (the new `search` edge function + the Search screen + package additions). Backs P6w. | yes | Not run |
| `pnpm run typecheck` | `tsc --noEmit` passes repo-wide; TS strict everywhere, no `any`. Backs P6w. | yes | Not run |
| `pnpm exec prettier --check .` | Prettier formatting check passes repo-wide. Backs P6w. | yes | Not run |
| `pnpm run test` | All workspace test scripts exit 0 (includes the new validators / providers / analytics / mobile suites). Backs P6w. | yes | Not run |
| `pnpm --filter @legible/validators run test` | `SearchTab` / `SearchResult` / `SearchResponse` schemas accept valid fixtures and reject invalids (bad tab, empty/below-min `q`, unknown `SearchResult.type`, `external_item` with unknown provider/category); the pure `shouldFallBackExternal(localCount, category)` helper returns false when plentiful and true when sparse. Backs P6r, P6j, P6v (helper half). | yes | Not run |
| `pnpm --filter @legible/providers run test` | The provider search-by-query normalizers (TMDB / Google Books / Google Places / Spotify) map provider *search* payloads → `external_item` results against committed fixtures, no network (alongside the existing import-by-id normalizers). Backs P6k. | yes | Not run |
| `pnpm --filter @legible/analytics run test` | The stub captor records `search_executed` with structured properties `{ tab, queryLength, resultCount }` (and never the raw query) via an injected spy, defaulting to a no-op sink (alongside the existing events). Backs P6q. | yes | Not run |
| `pnpm --filter @legible/types run typecheck` | Shared types package (with the new `SearchTab` / `SearchResult` / `SearchResponse` DTOs) compiles in isolation. Backs P6r. | yes | Not run |
| `pnpm --filter mobile run test` | React Native Testing Library suite: Search screen renders exactly Top/People/Lists/Titles/Places with no extra chips (P6a); Top is sectioned People-first with "see all" (P6b); local results render before the external "From the web" section appends (P6i); tapping an `external_item` imports then routes to rate pre-filled (P6l); People→profile / Lists→list-detail-stub / Title·Place→rate-pre-filled routing (P6p); below-min/empty query shows the empty-state with no fetch (P6v). Backs P6a, P6b, P6i, P6l, P6p, P6v. | yes | Not run |
| `pnpm --filter supabase run check:vendor-sync` | After re-vendoring (`vendor:shared`), the `supabase/functions/_shared/` copy of the Phase-6-modified packages (types / validators / analytics / providers) matches source — the served `search` worker resolves `@legible/*` there (the landed `B-edge-fn-bundling` fix). Backs P6s, P6w. | yes | Not run |
| `pnpm --filter supabase run typecheck` | The Supabase edge-function workspace typechecks under its Deno tsconfig with the new `search` function (`GET /search?q=&tab=…` + the external second pass) importing `@legible/types` / `@legible/validators` / `@legible/providers` / `@legible/analytics`, no `any`. Backs P6s. | yes | Not run |
| `pnpm --filter supabase run db:reset` | Local stack applies every migration — incl. the tsvector generated columns + GIN indexes on `items`/`rankings`/`profiles` and the `search_*` SQL function(s) — cleanly and runs the extended `seed.sql` (additional people / rankings across visibilities + a blocked-author list / Titles + Places items / the misspelled-vs-correct typo pair). Backs P6t. | yes | Not run |
| `pnpm --filter supabase run db:assert-search` | SQL assertion: tsvector generated columns + GIN indexes present on `items` / `rankings` / `profiles`; the `search_*` SQL function(s) present and `SECURITY DEFINER`; relevance + visibility wiring in place. Backs P6u, and the schema side of P6s. | yes | Not run |
| `pnpm --filter supabase run test:search-rls` | psql SQL test across self-contained `BEGIN…ROLLBACK` fixtures (the `test-feed-rls` pattern): a non-friend never sees private/friends-only rankings; an accepted friend sees friends-only; owner sees own (P6m); blocked users excluded both directions across all tabs (P6n); muted users still appear; items/people are public-catalog (P6o). | yes | Not run |
| `pnpm --filter supabase run test:search-relevance` | psql SQL test (self-contained `BEGIN…ROLLBACK` fixtures incl. a misspelled-vs-correct pair): People/Lists/Titles/Places return relevance-ordered matches (P6c/P6d/P6e/P6f); a query within edit distance ≤ 2 of a fixture title/name still hits (P6g); an exact/prefix match ranks above a fuzzy match (P6h); the sparse-category count (`count < N`) that drives external fallback is computed correctly on a sparse fixture (P6i schema half). | yes | Not run |
| `pnpm --filter supabase run test:functions-boot` | All deployable edge functions — incl. the new `search` — boot under `supabase functions serve --no-verify-jwt` (positive `serving the request` proof; HTTP 401/404, no 503/module error). Automates the boot half of what `M-search-e2e` covered, now that `B-edge-fn-bundling` has landed. Backs P6s. | yes | Not run |

Rules for this table:

- Put each executable command in backticks in the `Command` column.
- Replace blank rows before `/scope-feature` or `/plan-feature` finishes.
- Do not leave placeholder commands in this table.
- Keep optional or manual checks out of this table unless they are safe for the
  verifier to run.

> `db:assert-search`, `test:search-rls`, and `test:search-relevance` are concrete
> scripts added to `supabase/package.json` during `/goal` — the same established
> pattern Phase 1 used for `db:assert-schema` / `db:assert-seed`, Phase 2 for
> `db:assert-media` / `test:media-rls`, Phase 3 for `db:assert-ratings` /
> `test:ratings-rls`, Phase 4 for `db:assert-social` / `test:social-rls`, and Phase
> 5 for `db:assert-feed` / `test:feed-rls` / `test:fyp` (all listed at scope time
> and written during implementation). They are real commands, not placeholders. The
> `--filter` strings (`mobile`, `supabase`, `@legible/types`, `@legible/validators`,
> `@legible/providers`, `@legible/analytics`) match the exact invocations that have
> already passed in Phases 1–5.

## Manual Checks

These cannot be automated deterministically and must be surfaced by `/handoff`.

- **M-search-e2e.** With the local Supabase stack up (`supabase start`) and the
  `search` + Phase 3 `items`/`ratings` functions served (`supabase functions
  serve`), run the live path with the real mobile build: type a query and confirm
  People / Lists / Titles / Places return relevance-ordered, visibility-scoped
  results; Top is sectioned People-first; tapping a person opens the profile, a
  list opens the (Phase 7 stub) list detail, a title/place opens the rate flow
  pre-filled; confirm the `search_executed` log line fires with `{ tab,
  queryLength, resultCount }`. `B-edge-fn-bundling` is **resolved** (the served
  `search` worker now boots; its boot is automated by `test:functions-boot`), so
  this check is the full **device UI round-trip** layered on top of the automated
  boot. Backs full-confidence **I1–I3 / I5 / O3**.
- **M-search-external.** With the Phase 3 provider keys in edge-function env, run a
  Titles/Places query whose local catalog is sparse and confirm the external
  fallback hydrates real TMDB / Google Books / Google Places / Spotify
  `external_item` candidates that **append without blocking** the local results,
  and that tapping one imports (Phase 3 `POST /items/import-external`) + routes into
  the rate flow. Backs full-confidence **I4** beyond the fixture-tested normalizers
  + the `shouldFallBackExternal` unit test.
- **M-supabase-services-up.** Before running the SQL-backed verifier commands,
  start the local stack via `supabase start` and confirm services are healthy
  (carried over from Phase 1–5).

## Open / Blocked

Prose blockers — **not** placeholder commands in the table above.

- **B-supabase-services-up.** The local stack must be up (`supabase start`) before
  `db:reset` / `db:assert-search` / `test:search-rls` / `test:search-relevance`
  run.
- **B-provider-keys-for-search (soft).** The **live** external search-by-query
  needs the Phase 3 provider keys in edge-function env. The automated gate (local
  search + the sparse-trigger logic + the normalizers against fixtures + the
  rate/import reuse) does **not** depend on them; only the live half of
  `M-search-external` does, exactly as Phase 3 documented for import.
- **B-edge-fn-bundling — RESOLVED (2026-05-29).** The fix landed (done, awaiting
  its own `/handoff`): `@legible/*` is now vendored into `supabase/functions/_shared/`
  and served workers boot. Phase 6 consequences: (a) its package edits must be
  re-vendored via `vendor:shared` (guarded by `check:vendor-sync`); (b)
  `search/handlers.ts` imports `./types.ts` with the explicit extension; (c)
  `test:functions-boot` now boot-tests the `search` worker as part of the automated
  gate. No longer a blocker — `M-search-e2e` is the remaining device-UI round-trip.

Open scope questions handed to `/plan-feature` (see [`SPEC.md`](SPEC.md) §Open
questions): tsvector home + relevance blend + the edit-distance-≤-2 similarity
threshold; the search SQL function shape + how Top aggregates; the external
second-pass endpoint shape + sparse signal; the provider search-by-query surface +
category mapping; the sparse threshold `N` + the `shouldFallBackExternal` home; the
Places category set; Top caps + section order; the `SearchResult`/`SearchResponse`
DTO home + shape; the `search_executed` firing site + properties; the min query
length + debounce; and the tap-target routes. `/plan-feature` resolves these and
may normalize this table accordingly.

## Evidence Log

Newest first. The verifier or `/goal` updates this with exact commands, exit
codes, and relevant output excerpts.

### Not run yet

- No verification evidence recorded yet. Scope stage only.
