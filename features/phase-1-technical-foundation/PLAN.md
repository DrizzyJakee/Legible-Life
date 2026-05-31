# PLAN: phase-1-technical-foundation

> Approval artifact: `/Users/jacobaskin/.claude/plans/dazzling-churning-cerf.md`
> (user-approved 2026-05-28). This PLAN.md is the binding feature plan; if the
> two disagree, this file wins.

## Strategy

Bootstrap the Legible Life repo bottom-up so every later phase has its
dependencies in place: (1) root PNPM workspace + lint/format/typecheck/test
plumbing, (2) shared `packages/*` (`config`, `types`, `validators`, `ui`),
(3) Supabase migrations covering every table + index from
`legible_life_agentic_context_v1_1.md` §10 plus forward-compat columns plus
baseline RLS plus deterministic `seed.sql` plus SQL assertion scripts,
(4) `apps/mobile` Expo + Expo Router shell with the locked five-tab nav,
(5) `apps/web` empty workspace placeholder for Phase 11, (6) feature
workflow docs. Every artifact is created from scratch — no merges. Bundle
identifier is deliberately the sentinel `TBD-replace-before-eas-build` so
Phase 12 must replace it.

## Mid-phase rescope — 2026-05-28T17:25Z

User direction during turn 5: **defer Sentry + PostHog SDK install, init,
and smoke script entirely to Phase 12** (beta polish + TestFlight). With
zero users in Phases 1–11, crash reporting and product analytics are
pre-launch instrumentation; standing them up now requires creating real
third-party accounts that won't be used until pre-beta. Deferring removes
P1z / P1aa / P1ab / P1ac (4 acceptance items) from Phase 1 and project
acceptance item **O1** moves into Phase 12 ownership.

This rescope expands Allowed Files for this single mid-phase iteration so
the change can land:
- `features/phase-1-technical-foundation/SPEC.md` (remove observability scope)
- `features/phase-1-technical-foundation/ACCEPTANCE.md` (drop 4 items)
- `project/SPEC.md` (move observability into Phase 12 §Observability)
- `project/ACCEPTANCE.md` (move O1 to Phase 12)
- `ROADMAP.md` (move Sentry/PostHog SDK init from Phase 1 to Phase 12)
- `apps/mobile/scripts/smoke-observability.ts` (delete)
- `apps/mobile/src/observability/**` (delete)
- `features/phase-1-technical-foundation/RISKS.md` (strike stale Sentry/PostHog risks)
- `README.md` (drop the `smoke:observability` line)

Step 10 of §Steps Ordered is removed; Step 11 (tab-shell test) drops the
RN-SDK mocks that were only needed because of the SDK init imports.

## Allowed Files

`/goal` may edit **only** files listed in this table. The diff-reviewer
subagent treats any modified file outside this table as a blocker.

| File | Why it may change | Acceptance link |
| --- | --- | --- |
| `CURRENT.md` | Active-work pointer, activity log. | All |
| `features/phase-1-technical-foundation/PLAN.md` | Record approved scope updates if `/goal` discovers a required file outside the current allowed set. | All |
| `features/phase-1-technical-foundation/NEXT_SESSION.md` | Turn status, acceptance mirror, verifier evidence, blockers, next paste-prompt. | All |
| `features/phase-1-technical-foundation/VERIFY.md` | **Evidence Log section only.** Automated command table is locked at scope time. | All |
| `package.json` | Root workspace manifest, fan-out scripts (`lint`, `typecheck`, `test`, `format`, `format:check`), `packageManager` pin. | P1a, P1c, P1v, P1w, P1x, P1y |
| `pnpm-workspace.yaml` | Declares `apps/*`, `packages/*`, `supabase`. | P1a, P1b |
| `pnpm-lock.yaml` | Created/updated by `pnpm install`. | P1a |
| `.gitignore` | Ignores `node_modules`, `.env*` (except `.env.example`), build outputs, Expo + RN caches. | P1a |
| `.gitattributes` | Line-ending and binary file rules. | P1a |
| `.npmrc` | pnpm settings (`strict-peer-dependencies`, `auto-install-peers`, etc.). | P1a |
| `.nvmrc` | Node 20 LTS pin. | P1a |
| `.env.example` | Documents every env var from SPEC §Dependencies with placeholder values. | P1z, P1aa, P1ab |
| `.prettierrc.json` | Root Prettier config (re-exports from `packages/config`). | P1y |
| `.prettierignore` | Excludes lockfile, build outputs, `*.sql`. | P1y |
| `eslint.config.mjs` | Root ESLint flat config (re-exports from `packages/config`). | P1v |
| `tsconfig.base.json` | Root tsconfig base (re-exports from `packages/config/tsconfig.base.json`). | P1w |
| `tsconfig.json` | Root tsconfig that references each workspace tsconfig (project references). | P1w |
| `README.md` | Top-level developer entry point (install, scripts, layout). | n/a (informational) |
| `packages/config/**` | Shared ESLint/Prettier/tsconfig base. | P1c, P1v, P1w, P1y |
| `packages/types/**` | Hand-authored TS types for the Phase-1 DTOs. | P1q, P1u |
| `packages/validators/**` | Zod schemas, `Equals<A,B>` type tests, Vitest smoke tests. | P1r, P1s, P1t, P1u |
| `packages/ui/**` | Theme tokens (colors, spacing, fonts). | P1f |
| `apps/mobile/**` | Expo + Expo Router app shell, Bell, Jest config, tab-shell render test. | P1d, P1e, P1f, P1g, P1t |
| `features/phase-1-technical-foundation/SPEC.md` | **Rescope (2026-05-28T17:25Z)**: remove observability scope. | n/a |
| `features/phase-1-technical-foundation/ACCEPTANCE.md` | **Rescope**: drop P1z, P1aa, P1ab, P1ac. | n/a |
| `project/SPEC.md` | **Rescope**: move Sentry/PostHog wiring from Phase 1 into Phase 12. | O1 |
| `project/ACCEPTANCE.md` | **Rescope**: O1 ownership moves to Phase 12. | O1 |
| `ROADMAP.md` | **Rescope**: Phase 1 acceptance no longer cites O1; Phase 12 picks it up. | O1 |
| `apps/web/**` | Empty workspace stub (`package.json`, README, `.gitkeep`) for Phase 11. | P1a, P1b |
| `supabase/**` | `config.toml`, `.gitignore`, supabase workspace `package.json`, 14 forward-only migrations, `seed.sql`, two SQL assertion scripts, `_smoke` edge function stub. | P1h, P1i, P1j, P1k, P1l, P1m, P1n, P1o, P1p, P1u |

Notes:

- Directory globs (`packages/config/**`, `packages/types/**`, etc.) cover
  every file inside subtrees that are wholly created by this phase. Any new
  file inside these subtrees is implicitly allowed.
- `features/phase-1-technical-foundation/VERIFY.md` is **only** editable in
  the Evidence Log section. The automated command table is frozen at scope
  time; if `/goal` discovers a placeholder, it must update PLAN.md first.
- `features/phase-1-technical-foundation/ACCEPTANCE.md` is **not** in the
  allowed list. ACCEPTANCE is the spec; checkbox progress is mirrored in
  NEXT_SESSION.md, which is allowed.

## Reused Utilities

| Utility | Used by step | Notes |
| --- | --- | --- |
| DDL blocks from `legible_life_agentic_context_v1_1.md` §10 | Step 6 (migrations) | Source-of-truth for every table + index. |
| Project SPEC token palette (cream/terracotta/charcoal) | Step 5 (`packages/ui`) | `color.background = #F8F1E6`, `color.accent = #C9583C`, `color.text = #171A1D`, etc. |
| `.agent/templates/{PLAN,NEXT_SESSION}.md` | Step 13 (workflow docs) | Templates already loaded into this PLAN.md and into NEXT_SESSION.md. |

## Steps Ordered

### Step 1 — Root workspace bootstrap

- **Files.** `package.json`, `pnpm-workspace.yaml`, `.gitignore`,
  `.gitattributes`, `.npmrc`, `.nvmrc`, `.env.example`, `.prettierrc.json`,
  `.prettierignore`, `eslint.config.mjs`, `tsconfig.base.json`,
  `tsconfig.json`, `README.md`.
- **Change.** `pnpm-workspace.yaml` declares `apps/*`, `packages/*`, and the
  `supabase` workspace. Root `package.json` pins
  `packageManager: "pnpm@10.33.0"`. **PLAN-level deviation from SPEC §Dependencies
  and the "9.x" guidance in ACCEPTANCE P1c:** local install is pnpm 10.33.0
  (current stable as of 2026-05); pinning a 9.x patch while running pnpm 10
  triggers an interactive `node_modules` purge prompt on each install that
  breaks non-interactive verifier runs. The concrete pin is PLAN.md's call
  per the parenthetical in P1c ("concrete pin chosen in PLAN.md"); 10.33.0
  is the chosen pin. ACCEPTANCE P1c is satisfied by the declaration of a
  concrete pnpm pin. Root `package.json` provides fan-out scripts: `lint`,
  `typecheck`, `test`, `format`, `format:check`. `.gitignore` covers `node_modules`, `.env*`
  except `.env.example`, build outputs, Expo + RN caches, `.DS_Store`,
  `.expo/`, `dist/`, `.next/`. `.env.example` documents every env var from
  SPEC §Dependencies (`EXPO_PUBLIC_SUPABASE_URL`,
  `EXPO_PUBLIC_SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY`,
  `EXPO_PUBLIC_APP_ENV`). _(Sentry + PostHog env vars were here pre-rescope
  on 2026-05-28; moved to Phase 12 — see "Mid-phase rescope" note above.)_
  Root ESLint flat config and root Prettier config re-export from
  `@legible/config`.
- **Reuses.** None.
- **Acceptance link.** P1a, P1b, P1c, P1v, P1w, P1x, P1y.

### Step 2 — Shared config package (`packages/config`)

- **Files.** `packages/config/package.json`,
  `packages/config/tsconfig.base.json`, `packages/config/eslint.config.mjs`,
  `packages/config/prettier.config.mjs`.
- **Change.** Publishes shareable ESLint flat config (TS-strict,
  `react-hooks`, `import`, expo-aware), Prettier config (2-space, single
  quotes, trailing commas), and a `tsconfig.base.json` enabling `strict`,
  `noUncheckedIndexedAccess`, `exactOptionalPropertyTypes`,
  `forceConsistentCasingInFileNames`, ES2022 target, `moduleResolution`
  appropriate per workspace (bundler for apps, nodenext for packages).
- **Reuses.** None.
- **Acceptance link.** P1c, P1v, P1w, P1y.

### Step 3 — Types package (`packages/types`)

- **Files.** `packages/types/package.json`, `packages/types/tsconfig.json`,
  `packages/types/src/index.ts`, `packages/types/src/visibility.ts`,
  `packages/types/src/category.ts`, `packages/types/src/profile.ts`,
  `packages/types/src/item.ts`, `packages/types/src/rating.ts`,
  `packages/types/src/ranking.ts`, `packages/types/src/media.ts`,
  `packages/types/src/accolade.ts`, `packages/types/src/util.ts`.
- **Change.** Hand-authored TypeScript types for `Visibility`, `Category`,
  `Profile`, `Item`, `Rating`, `Ranking`, `RankingItem`, `MediaAsset`,
  `MediaAttachment`, `AccoladeDefinition`. Field shapes mirror DDL in
  `legible_life_agentic_context_v1_1.md` §10. `util.ts` exports
  `Equals<A, B> = (<T>() => T extends A ? 1 : 2) extends (<T>() => T extends B ? 1 : 2) ? true : false`
  for compile-time schema equivalence assertions. Package name `@legible/types`.
- **Reuses.** §10 DDL.
- **Acceptance link.** P1q, P1u.

### Step 4 — Validators package (`packages/validators`)

- **Files.** `packages/validators/package.json`,
  `packages/validators/tsconfig.json`,
  `packages/validators/vitest.config.ts`,
  `packages/validators/src/index.ts`,
  `packages/validators/src/visibility.ts`,
  `packages/validators/src/category.ts`,
  `packages/validators/src/profile.ts`,
  `packages/validators/src/item.ts`, `packages/validators/src/rating.ts`,
  `packages/validators/src/ranking.ts`, `packages/validators/src/media.ts`,
  `packages/validators/src/accolade.ts`,
  `packages/validators/src/__tests__/equals.test-d.ts`,
  `packages/validators/src/__tests__/schemas.test.ts`,
  `packages/validators/src/__tests__/fixtures.ts`.
- **Change.** One Zod schema per type from Step 3. Schema and matching
  `z.infer<typeof X>` are co-exported. `equals.test-d.ts` uses `Equals<A,B>`
  from `@legible/types/util` to compile-fail if `z.infer<typeof XSchema>` and
  the hand-authored `X` type drift. `schemas.test.ts` (Vitest) asserts each
  schema accepts a reference fixture and rejects a tampered fixture (wrong
  type, missing required field, out-of-range numeric). Package name
  `@legible/validators`.
- **Reuses.** `@legible/types`.
- **Acceptance link.** P1r, P1s, P1t.

### Step 5 — UI package (`packages/ui`)

- **Files.** `packages/ui/package.json`, `packages/ui/tsconfig.json`,
  `packages/ui/src/index.ts`, `packages/ui/src/tokens.ts`.
- **Change.** Exports a `tokens` object with `color`, `spacing`, `radius`,
  `fontSize`, `fontWeight`, `fontFamily` sub-objects. Colors per project SPEC:
  `background #F8F1E6`, `surface #FFF9F0`, `surfaceMuted #F1E7D8`,
  `text #171A1D`, `textMuted #61666B`, `accent #C9583C`,
  `accentDark #A94731`, `border #E4D8C8`, `gold #C78F2E`. Font family is the
  system default / SF Pro fallback. Package name `@legible/ui`.
- **Reuses.** None.
- **Acceptance link.** P1f.

### Step 6 — Supabase migrations + workspace

- **Files.** `supabase/config.toml`, `supabase/.gitignore`,
  `supabase/package.json`, and 14 forward-only migrations under
  `supabase/migrations/`:
  - `20260528000001_extensions.sql` — `pgcrypto`, `pg_trgm`.
  - `20260528000002_profiles.sql`
  - `20260528000003_social_graph.sql` — `friendships`, `follows`.
  - `20260528000004_items.sql`
  - `20260528000005_media.sql` — `media_assets`, `media_attachments`.
  - `20260528000006_ratings.sql`
  - `20260528000007_tags.sql` — `tags`, `rating_tags`.
  - `20260528000008_rankings.sql` — `rankings`, `ranking_items`; includes
    forward-compat columns `rankings.featured_by_legible boolean not null
    default false` and `rankings.source_ranking_id uuid references
    rankings(id) on delete set null`.
  - `20260528000009_activity_events.sql`
  - `20260528000010_comments_reactions_saves.sql`
  - `20260528000011_stats.sql` — `item_stats`, `user_stats`.
  - `20260528000012_accolades.sql` — `accolades`, `user_accolades`.
  - `20260528000013_notifications.sql`
  - `20260528000014_baseline_rls.sql` — enables RLS on `ratings`,
    `rankings`, `ranking_items`, `activity_events`, `comments`, `saves`,
    `media_assets`, `media_attachments` and installs conservative
    owner-only / public-only starter policies.
- **Change.** Every §10 DDL block lands verbatim, with every index. The two
  forward-compat columns avoid later destructive migrations. The supabase
  workspace `package.json` exposes:
  - `db:reset` → `supabase db reset --local`
  - `db:lint` → `supabase migration lint`
  - `db:assert-schema` → `supabase db psql --local -f scripts/db-assert-schema.sql`
  - `db:assert-seed` → `supabase db psql --local -f scripts/db-assert-seed.sql`
  - `typecheck` → no-op `exit 0` (no TS in this workspace yet beyond the
    `_smoke` edge function stub, which is typechecked separately).
- **Reuses.** `legible_life_agentic_context_v1_1.md` §10.
- **Acceptance link.** P1h, P1i, P1j, P1k.

### Step 7 — Supabase seed + assertion scripts

- **Files.** `supabase/seed.sql`,
  `supabase/scripts/db-assert-schema.sql`,
  `supabase/scripts/db-assert-seed.sql`.
- **Change.** `seed.sql` populates the deterministic fixture set:
  - ≥ 5 demo profiles with stable UUIDs.
  - ≥ 40 items distributed across all 12 MVP categories (`movie`, `show`,
    `album`, `song`, `book`, `restaurant`, `bar`, `place`, `event`,
    `podcast`, `game`, `other`) with ≥ 1 per category.
  - ≥ 25 ratings of mixed visibility (`private`, `friends`, `public`).
  - ≥ 5 rankings (mixed categories), each with ≥ 3 `ranking_items`.
  - ≥ 3 accolade definitions (Movie Critic L1, Book Worm L1, Food
    Connoisseur L1) with non-empty `rule` JSON.
  - Skeleton `item_stats` and `user_stats` rows.

  Inserts use `on conflict do nothing` so re-running is safe.
  `db-assert-schema.sql` uses `do $$ begin if (select count(*) from ...) <> N
  then raise exception '...' end if; end $$` blocks to fail on any missing
  table / index / RLS flag. `db-assert-seed.sql` does the same for seed
  thresholds.
- **Reuses.** Migration schema from Step 6.
- **Acceptance link.** P1l, P1m, P1n, P1o, P1p.

### Step 8 — Edge function stub (`supabase/functions/_smoke`)

- **Files.** `supabase/functions/_smoke/index.ts`.
- **Change.** Minimal Deno edge function that imports at least one type from
  `@legible/types` (via a relative path or `npm:` specifier per Supabase's
  Deno import conventions) and at least one Zod schema from
  `@legible/validators`. Compile-clean for `deno check`. Body returns a
  static JSON response; it is not deployed in Phase 1.
- **Reuses.** `@legible/types`, `@legible/validators`.
- **Acceptance link.** P1u.

### Step 9 — Mobile app: Expo + Expo Router + tab shell

- **Files.** `apps/mobile/package.json`, `apps/mobile/tsconfig.json`,
  `apps/mobile/app.json`, `apps/mobile/babel.config.js`,
  `apps/mobile/metro.config.js`, `apps/mobile/eslint.config.mjs`,
  `apps/mobile/index.ts`, `apps/mobile/app/_layout.tsx`,
  `apps/mobile/app/(tabs)/_layout.tsx`,
  `apps/mobile/app/(tabs)/home.tsx`,
  `apps/mobile/app/(tabs)/search.tsx`,
  `apps/mobile/app/(tabs)/plus.tsx`,
  `apps/mobile/app/(tabs)/lists.tsx`,
  `apps/mobile/app/(tabs)/profile.tsx`,
  `apps/mobile/src/components/Bell.tsx`,
  `apps/mobile/src/components/TabBarIcon.tsx`,
  `apps/mobile/src/components/PlaceholderScreen.tsx`,
  `apps/mobile/assets/.gitkeep`.
- **Change.** Expo SDK pinned to current stable resolved during `/goal`
  (verifier asserts via `pnpm install --frozen-lockfile`). Expo Router
  file-based routing. `(tabs)/_layout.tsx` declares the five tabs in the
  locked order **Home · Search · + · Lists · Profile** with exact labels.
  The Bell renders in the tab layout header so it persists across tabs. Each
  tab body renders `<PlaceholderScreen name="…" description="…lands in Phase
  N" />`. `app.json` sets `ios.bundleIdentifier =
  "TBD-replace-before-eas-build"` and `expo.scheme = "legiblelife-dev"`.
  Tokens consumed from `@legible/ui`. At least one screen imports a type
  from `@legible/types` and a schema from `@legible/validators`.
- **Reuses.** `@legible/ui`, `@legible/types`, `@legible/validators`.
- **Acceptance link.** P1d, P1e, P1g, P1t.

### ~~Step 10 — Mobile observability + smoke script~~ — REMOVED 2026-05-28

_(User-directed rescope: Sentry + PostHog SDK install + smoke check moved
entirely to Phase 12. See "Mid-phase rescope" note at top of this PLAN.
Acceptance items P1z / P1aa / P1ab / P1ac no longer exist in Phase 1.)_

### Step 11 — Mobile tests (Jest + jest-expo + RNTL)

- **Files.** `apps/mobile/jest.config.js`, `apps/mobile/jest.setup.ts`,
  `apps/mobile/src/__tests__/tab-shell.test.tsx`.
- **Change.** Jest configured with the `jest-expo` preset; setup file mocks
  Expo Router, `expo-image`, and async-storage modules. The render test
  renders `(tabs)/_layout` and asserts the five tab labels appear in order
  `Home`, `Search`, `+`, `Lists`, `Profile` and that a `Bell` element exists
  in the header region.
- **Reuses.** `@testing-library/react-native`.
- **Acceptance link.** P1f.

### Step 12 — Web placeholder workspace

- **Files.** `apps/web/package.json`, `apps/web/README.md`,
  `apps/web/.gitkeep`.
- **Change.** Minimal `package.json` (private, `name: "@legible/web"`) with
  no-op `typecheck`/`lint`/`test` scripts that exit 0 so `pnpm -r` fan-out
  does not fail. README notes "Next.js scaffold lands in Phase 11."
- **Reuses.** None.
- **Acceptance link.** P1a, P1b.

### Step 13 — Feature workflow docs already in place

- **Files.** `features/phase-1-technical-foundation/PLAN.md` (this file —
  already being written), `features/phase-1-technical-foundation/NEXT_SESSION.md` (acceptance
  mirror to be refreshed by `/goal` each turn).
- **Change.** PLAN.md exists after this step. NEXT_SESSION.md is updated by
  `/goal` each turn to reflect acceptance checkbox progress, verifier
  evidence, and the next paste-prompt.
- **Reuses.** `.agent/templates/PLAN.md`, `.agent/templates/NEXT_SESSION.md`.
- **Acceptance link.** All (workflow plumbing).

### Step 14 — Verifier-evidence first run (final `/goal` turn)

- **Files.** `features/phase-1-technical-foundation/VERIFY.md` (Evidence Log
  only), `features/phase-1-technical-foundation/NEXT_SESSION.md`,
  `CURRENT.md`.
- **Change.** After all prior steps land, the `/goal` loop runs the 14
  automated commands in VERIFY in the order listed in §Verification
  Sequence, records each command's exit code + relevant output excerpt in
  VERIFY.md Evidence Log, mirrors acceptance progress to NEXT_SESSION.md,
  and ticks every P1* checkbox there as it passes. (Was 15 pre-rescope.)
- **Reuses.** `verifier` subagent.
- **Acceptance link.** All checkboxes.

## Test Plan

| Test file or command | Coverage | Acceptance link |
| --- | --- | --- |
| `pnpm install --frozen-lockfile` | Workspace resolution + lockfile consistency. | P1a |
| `pnpm -r list --depth -1` | Every workspace registered. | P1b |
| `pnpm run lint` / `pnpm run typecheck` / `pnpm run test` | Repo-wide quality gates. | P1c, P1v, P1w, P1x |
| `pnpm exec prettier --check .` | Format consistency. | P1y |
| `pnpm --filter mobile run typecheck` / `lint` / `test` | Mobile-specific gates incl. tab-shell render test. | P1d, P1e, P1f |
| `pnpm --filter @legible/types run typecheck` | Types package compiles in isolation. | P1q |
| `pnpm --filter @legible/validators run test` | Zod schemas + `Equals<A,B>` equivalence + fixture parsing. | P1r, P1s, P1t |
| `pnpm --filter supabase run db:reset` | Migrations + seed apply cleanly. | P1h |
| `pnpm --filter supabase run db:assert-schema` | All §10 tables + indexes + baseline RLS present. | P1i, P1j, P1k |
| `pnpm --filter supabase run db:assert-seed` | Seed counts meet thresholds. | P1l, P1m, P1n, P1o, P1p |
| Manual `pnpm --filter mobile run ios` | iOS simulator boots into the five-tab shell with bell. | P1g |

_(Removed 2026-05-28 rescope: the `smoke:observability` row and the manual Sentry/PostHog dashboard row — observability moved to Phase 12. Test plan rows expand to the 14 distinct automated commands in VERIFY.md plus 1 manual iOS-sim check.)_

## Verification Sequence

Mirrors VERIFY.md. `/goal` runs these in order; the verifier records
exit codes + output excerpts in VERIFY.md Evidence Log.

1. `pnpm install --frozen-lockfile`
2. `pnpm -r list --depth -1`
3. `pnpm run lint`
4. `pnpm run typecheck`
5. `pnpm exec prettier --check .`
6. `pnpm run test`
7. `pnpm --filter mobile run typecheck`
8. `pnpm --filter mobile run lint`
9. `pnpm --filter mobile run test`
10. `pnpm --filter @legible/types run typecheck`
11. `pnpm --filter @legible/validators run test`
12. `pnpm --filter supabase run db:reset`
13. `pnpm --filter supabase run db:assert-schema`
14. `pnpm --filter supabase run db:assert-seed`

_(Removed 2026-05-28 rescope: position 15 `pnpm --filter mobile run smoke:observability` — observability moved to Phase 12.)_

Manual checks (`M-iOS-sim-boot`, `M-supabase-services-up`) are surfaced by
`/handoff` and run by the developer.

_(Removed 2026-05-28: M-sentry-dashboard, M-posthog-dashboard — observability moved to Phase 12.)_

## Rollback Plan

Phase 1 is purely additive scaffolding. To revert:

- Delete `apps/`, `packages/`, `supabase/`.
- Delete root config files (`package.json`, `pnpm-workspace.yaml`,
  `pnpm-lock.yaml`, `.eslintrc.*`, `tsconfig.*`, `.env.example`,
  `.prettierrc.json`, `.prettierignore`, `eslint.config.mjs`,
  `.npmrc`, `.nvmrc`, `.gitignore`, `.gitattributes`, `README.md`).
- Reset feature workflow docs to their scope-stage state.
- Reset local Supabase stack with `supabase stop && supabase start` (or
  `supabase db reset --local` against an empty migration set).

Nothing is in production; no remote state changes.

## Deferred Work

- Real auth UI (Phase 4).
- Media pipeline implementation, EXIF strip, signed URLs (Phase 2).
- External metadata provider integrations (Phase 3).
- Full RLS audit + friend-aware visibility policies (Phases 4 / 11).
- `apps/web` Next.js scaffold + admin route (Phase 11).
- EAS Build + TestFlight + App Store metadata (Phase 12).
- Performance budget scripts (k6 / autocannon) (Phase 12).
- Custom brand assets (logo, licensed fonts) (Phase 12).
- Bundle identifier replacement (Phase 12).
- Sentry + PostHog SDK install + init + smoke check (Phase 12 — rescoped 2026-05-28).

## Blockers to surface before `/loop /goal`

_(All Phase 1 external prerequisites are now resolved at handoff time:
supabase CLI installed + local stack running; Sentry/PostHog blockers
removed by the 2026-05-28 rescope.)_

1. _(Removed 2026-05-28: Sentry project + DSN — rescoped to Phase 12.)_
2. _(Removed 2026-05-28: PostHog project + key + host — rescoped to Phase 12.)_
3. **`supabase` CLI + Docker** — Resolved during turn 5: `brew install
   supabase/tap/supabase`; user ran `supabase start` and the local stack
   is up. Manual Check `M-supabase-services-up` in VERIFY.md still
   documents the prerequisite for fresh-clone reviewers.
