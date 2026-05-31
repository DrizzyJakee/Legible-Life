# VERIFY: phase-3-rating-vertical-slice

Every automated command below is parsed by the `verifier` subagent. A feature
is verified only when every required automated command exits 0. Manual checks
are recorded separately and surfaced by `/handoff` but not run automatically.

The automated set is intentionally **deterministic without network or a live
storage server** (scope decisions 1–3): provider normalization is fixture-tested
in `@legible/providers`, the `rating_created` emit is spy-tested in
`@legible/analytics`, the rating DTOs are tested in `@legible/validators`, and
the rating → `activity_events` → stats → tags write path plus baseline
visibility are proven by a psql SQL test against the local stack. The live
provider import and the authenticated rate-with-photo round-trip are the manual
checks `M-provider-import` and `M-rate-e2e`.

> Prerequisite: the SQL-backed commands (`db:reset`, `db:assert-ratings`,
> `test:ratings-rls`) require the local Supabase stack to be up
> (`supabase start`), exactly as Phase 1/2 did (`M-supabase-services-up`).

## Automated Commands

| Command | Purpose | Required | Last result |
| --- | --- | --- | --- |
| `pnpm install --frozen-lockfile` | Workspace install resolves cleanly against the committed lockfile (new `@legible/providers` + `@legible/analytics`). | yes | Not run |
| `pnpm -r list --depth -1` | Every workspace registers, including the two new packages. | yes | Not run |
| `pnpm run lint` | ESLint passes repo-wide (new packages + edge functions). | yes | Not run |
| `pnpm run typecheck` | `tsc --noEmit` passes repo-wide; TS strict everywhere. | yes | Not run |
| `pnpm exec prettier --check .` | Prettier formatting check passes repo-wide. | yes | Not run |
| `pnpm run test` | All workspace test scripts exit 0 (includes the new `@legible/providers` and `@legible/analytics` suites and the `@legible/validators` rating/item-DTO suite). | yes | Not run |
| `pnpm --filter @legible/providers run test` | Provider normalization: TMDB movie/tv, Google Books, Google Places, Spotify album/track fixtures map to the right category, a stable `(source, source_id)`, title/subtitle/image/location. Backs P3b. | yes | Not run |
| `pnpm --filter @legible/analytics run test` | The stub captor records `rating_created` with structured properties via an injected spy and defaults to a no-op/console sink. Backs P3m. | yes | Not run |
| `pnpm --filter @legible/validators run test` | New DTO schemas (`CreateRatingRequest`, `UpdateRatingRequest`, `ImportExternalItemRequest`, `CreateCustomItemRequest`, `ItemSearchResult`) accept valid fixtures and reject the D7 invalids + unknown provider/category. Backs P3o, P3i. | yes | Not run |
| `pnpm --filter @legible/types run typecheck` | Shared types package (with the new rating/item DTOs) compiles in isolation. | yes | Not run |
| `pnpm --filter supabase run typecheck` | Supabase edge-function workspace typechecks under its Deno tsconfig with the new `items` + `ratings` functions importing `@legible/providers`, `@legible/analytics`, `@legible/validators`, no `any`. Backs P3p. | yes | Not run |
| `pnpm --filter supabase run db:reset` | Local stack applies every migration (including the Phase 3 search-support index and any stats/activity-event trigger) cleanly and runs `seed.sql`. Backs P3r. | yes | Not run |
| `pnpm --filter supabase run db:assert-ratings` | SQL assertion: `items_subtitle_trgm_idx` present; `ratings` unique `(user_id, item_id)` constraint present; `activity_events` shape present; `item_stats`/`user_stats` tables present; the Phase 3 rating write-path triggers (`sync_rating_activity` + the two recompute functions, migration `0019`) present. Backs P3r, D1/D5/D6 schema. | yes | Not run |
| `pnpm --filter supabase run test:ratings-rls` | psql SQL test exercising the rating write path across seeded users: minimal title/subtitle search hit (P3a), single-row upsert on re-rate with stats unchanged (P3g, P3l), exactly-one activity event with correct verb/visibility incl. re-rate verb transition + delete removal (P3h), tag de-dup (P3k), gallery-attach ownership under `set role authenticated` (P3f), and baseline public-vs-non-owner visibility (P3n). | yes | Not run |

Rules for this table:

- Put each executable command in backticks in the `Command` column.
- Replace blank rows before `/scope-feature` or `/plan-feature` finishes.
- Do not leave placeholder commands in this table.
- Keep optional or manual checks out of this table unless they are safe for the
  verifier to run.

> `db:assert-ratings` and `test:ratings-rls` are concrete scripts added to
> `supabase/package.json` during `/goal` — the same established pattern Phase 1
> used for `db:assert-schema` / `db:assert-seed` and Phase 2 used for
> `db:assert-media` / `test:media-rls`, both of which were listed at scope time
> and written during implementation. They are real commands, not placeholders.

## Manual Checks

These cannot be automated deterministically and must be surfaced by `/handoff`.

- **M-provider-import.** With provider keys present in the edge-function env, run
  `POST /items/import-external` against each real provider (TMDB + Google Books
  at minimum; Google Places with a quota-capped key; Spotify with the
  client-credentials flow). Confirm: the normalized item persists with the right
  category and `(source, source_id)`; a second import of the same external id
  dedupes to one row; an unknown provider / arbitrary URL is rejected; Places
  calls are quota-capped. Backs full-confidence D2 beyond the fixture units.
- **M-rate-e2e.** With the local Supabase stack up (`supabase start`) and the
  `/ratings` + `/items/*` functions served (`supabase functions serve`),
  authenticate as a seeded user and run the full path: optionally
  `import-external` or `create-custom` an item → `POST /ratings` with a
  `mediaAssetId` produced by the Phase 2 upload pipeline → confirm the rating
  row, the single `activity_events` row, the `gallery` `media_attachments`, the
  recomputed `item_stats`/`user_stats`, and a `rating_created` log line. Backs
  full-confidence D4/D6.
- **M-supabase-services-up.** Before running the SQL-backed verifier commands,
  start the local stack via `supabase start` and confirm services are healthy
  (carried over from Phase 1/2).

## Open / Blocked

Prose blockers — **not** placeholder commands in the table above.

- **B-provider-keys.** Real TMDB / Google Places / Spotify keys are required for
  `M-provider-import` only. The automated gate uses committed fixtures and never
  calls a provider, so missing keys do not block verification.
- **B-places-billing.** Google Places is billed; the live path wraps calls in
  the `items` edge function with a per-user quota + daily cap (PLAN Step 13).
  Affects `M-provider-import` breadth, not the automated gate.

Resolved at `/plan-feature` (no longer open):

- **B-stats-event-mechanism** → **resolved: Postgres triggers** (migration
  `0019`; `db:assert-ratings` asserts the trigger + recompute functions,
  `test:ratings-rls` asserts the behavior). See PLAN §Resolved scope decisions.
- **B-search-endpoint-shape** → **resolved: `GET /items/search?q=`** under the
  `items` function; Phase 6 owns the canonical `/search`. See PLAN.

## Evidence Log

Newest first. The verifier or `/goal` updates this with exact commands, exit
codes, and relevant output excerpts.

### Not run yet

- No verification evidence recorded yet. Scope stage only.
