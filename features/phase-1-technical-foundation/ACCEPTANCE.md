# ACCEPTANCE: phase-1-technical-foundation

Decomposes project ACCEPTANCE items **A1, A2, A3, A4, A5** into
independently verifiable checkboxes. Every checkbox below has a concrete
observable signal. Items prefixed `P1*` are this phase's local checkboxes;
their parent project-level item is noted in parentheses.

**Rescope 2026-05-28:** project item **O1** (Sentry + PostHog SDK + synthetic
smoke) moved entirely to Phase 12. Phase-1 items P1z, P1aa, P1ab, P1ac are
dropped (no SDK install in Phase 1).

## Monorepo bootstrap (A1)

- [ ] P1a — `pnpm install --frozen-lockfile` at the repo root exits 0 and
  resolves the `apps/mobile`, `apps/web`, `packages/types`,
  `packages/validators`, `packages/config`, `packages/ui`, and `supabase`
  workspaces. (A1)
- [ ] P1b — `pnpm-workspace.yaml` lists every workspace path and is committed.
  `pnpm -r list --depth -1` prints each workspace by name. (A1)
- [ ] P1c — Root `package.json` declares `packageManager: "pnpm@9.x"` (concrete
  pin chosen in PLAN.md) and provides `lint`, `typecheck`, and `test` scripts
  that fan out via `pnpm -r run …`. (A1)

## Mobile shell boots (A2)

- [ ] P1d — `pnpm --filter mobile run typecheck` exits 0; `apps/mobile`
  TypeScript runs in `strict: true` mode (verified by a deliberately
  narrowed example file or by inspecting `tsconfig.json`). (A2, A5)
- [ ] P1e — `pnpm --filter mobile run lint` exits 0. (A2, A5)
- [ ] P1f — A Jest snapshot test (or RNTL render test) for the tab layout
  renders five tabs with labels exactly `Home`, `Search`, `+`, `Lists`,
  `Profile` in that order, plus a bell element pinned in the top-right header
  region. (A2)
- [x] P1g — Manual check (recorded in VERIFY.md Manual Checks): app boots
  on phone via Expo Go (SDK 54) and shows the five-tab Legible-themed shell
  (Home / Search / + / Lists / Profile) with the bell in the top-right.
  User-confirmed 2026-05-28 during `/handoff`. (Equivalent to iOS-sim boot
  per A2; same render path.) (A2)

## Supabase migrations + seed (A3)

- [ ] P1h — `supabase db reset` against the local stack applies every Phase 1
  migration cleanly with no error output and ends with `seed.sql` executed
  successfully. (A3)
- [ ] P1i — Every table from agentic context §10 exists after reset:
  `profiles`, `friendships`, `follows`, `items`, `media_assets`,
  `media_attachments`, `ratings`, `tags`, `rating_tags`, `rankings`,
  `ranking_items`, `activity_events`, `comments`, `reactions`, `saves`,
  `item_stats`, `user_stats`, `accolades`, `user_accolades`, `notifications`.
  Verified by a SQL count of expected tables in `information_schema.tables`.
  (A3)
- [ ] P1j — Every index from agentic context §10 exists after reset. Verified
  by counting rows in `pg_indexes` matching the index-name allowlist embedded
  in the verifier query. (A3)
- [ ] P1k — Baseline RLS is enabled (i.e. `rowsecurity = true`) on `ratings`,
  `rankings`, `ranking_items`, `activity_events`, `comments`, `saves`,
  `media_assets`, `media_attachments`. Verified by `pg_tables.rowsecurity`.
  (A3)
- [ ] P1l — `seed.sql` populates ≥ 5 rows in `profiles`. Verified by `select
  count(*) >= 5 from profiles`. (A3)
- [ ] P1m — `seed.sql` populates ≥ 40 rows in `items` covering every MVP
  category in `{movie, show, album, song, book, restaurant, bar, place,
  event, podcast, game, other}` with at least one item per category.
  Verified by `select count(*) >= 40 from items` AND `select count(distinct
  category) = 12 from items where category in (…the twelve…)`. (A3)
- [ ] P1n — `seed.sql` populates ≥ 25 rows in `ratings`. Verified by `select
  count(*) >= 25 from ratings`. (A3)
- [ ] P1o — `seed.sql` populates ≥ 5 rows in `rankings`, each with at least
  3 `ranking_items`. Verified by `select count(*) >= 5 from rankings` AND a
  per-ranking item-count check. (A3)
- [ ] P1p — `seed.sql` populates ≥ 3 rows in `accolades` with non-null,
  non-empty `rule` JSON. Verified by `select count(*) >= 3 from accolades
  where rule is not null and rule::text <> '{}'`. (A3)

## Shared packages (A4)

- [ ] P1q — `@legible/types` builds via `pnpm --filter @legible/types run
  typecheck` and exposes the types listed in SPEC §Interface (`Profile`,
  `Item`, `Rating`, `Ranking`, `RankingItem`, `MediaAsset`,
  `MediaAttachment`, `AccoladeDefinition`, `Visibility`, `Category`). (A4)
- [ ] P1r — `@legible/validators` exposes a Zod schema for each type in P1q;
  `z.infer` types match the hand-authored types from `@legible/types`
  (verified by a compile-time `Equals<A, B>` assertion test). (A4)
- [ ] P1s — `@legible/validators` smoke tests assert that each schema accepts
  a reference fixture and rejects a tampered fixture; the suite runs via
  `pnpm --filter @legible/validators run test` with exit 0. (A4)
- [ ] P1t — `apps/mobile` imports at least one type from `@legible/types` and
  at least one schema from `@legible/validators`, and `pnpm --filter mobile
  run typecheck` confirms no `any` is required at the import site. (A4)
- [ ] P1u — A stub `supabase/functions/_smoke/index.ts` (or equivalent edge
  function name agreed in PLAN.md) imports the same shared types/validators
  and `deno check` (or `supabase functions deploy --dry-run`, whichever PLAN
  picks) passes. (A4)

## Lint, typecheck, format (A5)

- [ ] P1v — `pnpm run lint` exits 0 across all workspaces. (A5)
- [ ] P1w — `pnpm run typecheck` exits 0 across all workspaces. (A5)
- [ ] P1x — `pnpm run test` exits 0 (the suite is small at this phase but the
  command must succeed end-to-end). (A5)
- [ ] P1y — Repo-wide Prettier check (`pnpm exec prettier --check .`) exits
  0. (A5)

## Observability (O1) — RESCOPED TO PHASE 12 (2026-05-28)

Items P1z, P1aa, P1ab, P1ac were removed when project item O1 moved to
Phase 12. See `features/phase-12-beta-polish-and-testflight/` (once scoped)
for their replacements. Phase 1 ACCEPTANCE total: **25 items (was 29)**.
