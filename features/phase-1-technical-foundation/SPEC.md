# SPEC: phase-1-technical-foundation

> Phase 1 of the Legible Life roadmap. Source-of-truth design lives in
> [`../../project/SPEC.md`](../../project/SPEC.md), [`../../project/ACCEPTANCE.md`](../../project/ACCEPTANCE.md), and
> [`../../ROADMAP.md`](../../ROADMAP.md). Where this phase doc conflicts with the
> project docs, the project docs win and this phase doc must be amended.

## Problem

Legible Life has zero implementation. Before any product surface (auth, rating
flow, feed, lists, profile, accolades, notifications) can be built, the
codebase needs a deterministic foundation: a PNPM workspace that builds, an
Expo + React Native + TypeScript-strict mobile shell that boots into the locked
five-tab navigation with the bell, a Supabase project whose migrations apply
cleanly and whose `seed.sql` produces realistic demo content, and the shared
`packages/types` and `packages/validators` packages so every later phase reuses
the same Zod-validated DTOs. Until this is in place, every later phase will
re-derive the same plumbing inconsistently.

**Rescope note (2026-05-28T17:25Z):** Sentry + PostHog SDK install, init, env
vars, and the headless smoke check were originally scoped here. User direction
during turn 5 moved this work to **Phase 12 (beta polish + TestFlight)** since
neither SDK is exercised by Phases 1–11. Acceptance items P1z / P1aa / P1ab /
P1ac and project item O1 ownership moved with it.

## Goals

- A single `pnpm install` at the repo root resolves `apps/mobile`, `apps/web`
  (scaffolded placeholder only — full scaffold lands in Phase 11), and all
  `packages/*` workspaces, with `pnpm install --frozen-lockfile` succeeding in
  CI-equivalent conditions.
- `pnpm --filter mobile run ios` opens the iOS simulator and shows the
  Legible-themed five-tab navigation (Home · Search · + · Lists · Profile) with
  the notifications bell pinned top-right. Tabs are tappable; each tab renders
  a placeholder screen with the tab name. No real product logic yet.
- `pnpm --filter supabase run db:reset` (wrapping `supabase db reset`) applies
  every initial migration cleanly against a local Supabase stack and runs
  `seed.sql` to populate ≥ 5 demo profiles, ≥ 40 items spread across all MVP
  categories, ≥ 25 ratings, ≥ 5 rankings, ≥ 3 accolade definitions.
- `packages/types` exposes shared TS types (DB row types + DTOs from
  `legible_life_agentic_context_v1_1.md` §18 that are needed for Phase 1
  primitives — e.g. `Profile`, `Item`, `Rating`, `Ranking`, `MediaAsset`,
  `Visibility`, `Category`). `packages/validators` exposes the matching Zod
  schemas and re-exports inferred types via `z.infer`. Both packages are
  consumed by `apps/mobile` and at least one `supabase/functions/*` skeleton
  function without any `any`.
- Repo-wide `pnpm run lint`, `pnpm run typecheck`, and `pnpm run test` exit 0.
  Lint and typecheck cover every workspace; the test runner is set up even if
  the only initial tests are smoke tests for Zod schemas in `packages/validators`.
- `CURRENT.md` and `NEXT_SESSION.md` carry the active feature pointer through
  the full /scope → /plan → /goal → /handoff loop.

_(Removed 2026-05-28: Sentry + PostHog SDK init + headless smoke script — see Phase 12.)_

## Non-goals

This phase deliberately ships *only* the foundation. The following are
explicitly out of scope here and land in the phases noted:

- **Auth UI beyond a stub.** No real sign-up, sign-in, sign-in-with-Apple,
  username validation, or profile-edit screen. Supabase Auth tables exist (via
  the platform default) and a minimal stubbed "you are not logged in" screen
  may exist, but the sign-up flow itself lands in Phase 4.
- **Rate / feed / lists / profile / notifications product surfaces.** Each tab
  renders only a placeholder. Phases 3 / 5 / 7 / 8 / 10 own the real surfaces.
- **External metadata provider integrations** (TMDB, Google Books, Google
  Places, Spotify). Land in Phase 3.
- **Media pipeline implementation** (upload URL, EXIF strip, renditions,
  ownership-403). Migrations land here; pipeline logic lands in Phase 2.
- **RLS policy enforcement beyond a baseline.** Baseline RLS is enabled on the
  visibility-sensitive tables (`ratings`, `rankings`, `activity_events`,
  `comments`, `saves`, `media_assets`, `media_attachments`) with permissive
  read-own / read-public starter policies that are tightened in Phases 2 / 3 /
  5 / 11. A full RLS audit and the CI regression suite live in Phase 11.
- **`apps/web` Next.js scaffold.** Only a placeholder workspace folder exists;
  the real Next.js app lands in Phase 11.
- **EAS Build / TestFlight configuration.** Bundle identifier is deliberately
  left as a sentinel (`TBD-replace-before-eas-build` per locked decision —
  see §Open questions / blockers) so Phase 12 must explicitly replace it.
  No EAS profile, build, or App Store metadata work runs here.
- **Performance budgets (p95 SLOs).** Indexes from §10 land here so Phase 12
  can measure against a stable shape; no k6/autocannon scripts here.
- **Brand assets.** Custom logo and licensed fonts are deferred to Phase 12.
  Phase 1 uses placeholder theme tokens and the system / SF Pro font.

## User stories

- As **the build agent**, I need a clean monorepo so every later phase
  installs, lints, type-checks, and tests against a deterministic baseline.
- As **the developer (Jake)**, I want `pnpm install && pnpm --filter mobile
  run ios` to produce a booting iOS simulator app with the locked navigation
  shell, so I can verify visual identity decisions early.
- As **the build agent**, I need every Phase 1 migration to apply via
  `supabase db reset` against a local stack, so I never wedge a hosted dev
  project with a half-applied schema.
- As **the build agent**, I need `packages/types` + `packages/validators` in
  place so Phase 2 and onward never duplicate Zod schemas or DTO types between
  mobile and edge functions.

## Data model

The initial migration set lands every table and every index from
`legible_life_agentic_context_v1_1.md` §10. ROADMAP Phase 1 detail explicitly
calls for "all indexes from SPEC §10 in initial migrations". The full set:

### Extensions
- `pgcrypto`, `pg_trgm`.

### Tables (with indexes per §10)
- `profiles` — username + display_name trigram indexes.
- `friendships`, `follows` — requester/addressee/following indexes.
- `items` — title trigram, category, metadata gin indexes.
- `media_assets`, `media_attachments` — owner, target, and asset indexes.
- `ratings` — user/created, item, visibility indexes.
- `tags`, `rating_tags`.
- `rankings`, `ranking_items` — user/created, title trigram, ranking/position indexes.
- `activity_events` — actor/created, visibility/created, item, ranking indexes.
- `comments` — target/created index.
- `reactions` — target index, unique (user_id, target_type, target_id, reaction_type).
- `saves` — user/created index.
- `item_stats`, `user_stats`.
- `accolades`, `user_accolades`.
- `notifications` — recipient/created index and unread partial index.

### Forward-compat columns (added now to avoid later destructive migrations)
- `rankings.featured_by_legible boolean not null default false` — required by
  ACCEPTANCE H7; landing it now keeps Phase 7 additive.
- `rankings.source_ranking_id uuid references rankings(id) on delete set null`
  — required by Phase 7 make-my-version (ACCEPTANCE H4); landing it now keeps
  the schema stable.
- `saves.source_user_id`, `saves.source_activity_id` are already in §10.
- `profiles.is_admin boolean not null default false` is deferred to Phase 11
  per ROADMAP (operational concerns table), not added here.

### Baseline RLS
Enable RLS on `ratings`, `rankings`, `ranking_items`, `activity_events`,
`comments`, `saves`, `media_assets`, `media_attachments`. Add a minimal
starter policy set:

- `select` allowed when `visibility = 'public'` OR `auth.uid() = user_id`
  (owner) for each owner-keyed table.
- `insert` / `update` / `delete` allowed only when `auth.uid() = user_id` /
  `auth.uid() = owner_id` / `auth.uid() = actor_id` as appropriate.

These starter policies are deliberately conservative. The full friend-aware
visibility policies land alongside the friend graph in Phase 4 and are
audited in Phase 11.

### Seed content

`supabase/seed.sql` populates a deterministic demo dataset:

- ≥ 5 demo profiles with stable UUIDs (so later phases can reference them).
- ≥ 40 items spread across **all** MVP categories: `movie`, `show`, `album`,
  `song`, `book`, `restaurant`, `bar`, `place`, `event`, `podcast`, `game`,
  `other`. At least one item per category.
- ≥ 25 ratings spread across the seeded users and items, with mixed
  visibilities so privacy regression tests in later phases have data to chew
  on.
- ≥ 5 rankings (a mix of categories), each with ≥ 3 `ranking_items`.
- ≥ 3 accolade definitions (e.g. Movie Critic L1, Book Worm L1, Food
  Connoisseur L1) with their `rule` JSON populated per the rule schema
  documented in agentic context §16.
- Skeleton `item_stats` and `user_stats` rows for each seeded item / user
  (counters can be zeroed; Phase 3 recomputes them on first event).

Seed correctness is enforced by SQL count assertions in the seed file itself
(see VERIFY).

## Interface

### CLI scripts (in repo-root `package.json` and per-workspace `package.json`)

| Script | Purpose |
| --- | --- |
| `pnpm install` | Bootstrap workspaces. |
| `pnpm install --frozen-lockfile` | Verify lockfile is consistent (CI / verifier). |
| `pnpm run lint` | Run ESLint repo-wide (`pnpm -r run lint`). |
| `pnpm run typecheck` | Run `tsc --noEmit` repo-wide (`pnpm -r run typecheck`). |
| `pnpm run test` | Run all workspace test scripts (`pnpm -r run test`). |
| `pnpm --filter mobile run ios` | Open the iOS simulator with the Expo dev client. Manual / not parsed by the verifier. |
| `pnpm --filter mobile run typecheck` | Mobile-specific typecheck. |
| `pnpm --filter mobile run lint` | Mobile-specific ESLint. |
| `pnpm --filter mobile run test` | Mobile-specific tests (`jest-expo` preset). |
| `pnpm --filter @legible/types run typecheck` | Types package compiles. |
| `pnpm --filter @legible/validators run test` | Zod validator smoke tests. |
| `pnpm --filter supabase run db:reset` | Wraps `supabase db reset` against the local Supabase stack. |
| `pnpm --filter supabase run db:lint` | Wraps `supabase db lint` (or `supabase migration lint`) to validate migration SQL. |

### Mobile shell

- `apps/mobile` uses Expo Router with the locked five-tab layout:
  `(tabs)/home`, `(tabs)/search`, `(tabs)/plus`, `(tabs)/lists`, `(tabs)/profile`.
- Top-right bell is rendered in the tab layout header (not in any tab body) so
  it persists across tabs.
- Each tab body renders a placeholder screen labeled with the tab name and a
  one-sentence description of what that tab will do (e.g. "Home — feed of
  friends, following, FYP — lands in Phase 5").
- Theme tokens (placeholder palette): cream `#F8F1E6`, terracotta `#C9583C`,
  charcoal `#171A1D`, system / SF Pro font. Tokens live in `packages/ui` from
  day one (locked decision — see §"Decisions locked at /scope-feature") so
  both `apps/mobile` and the future `apps/web` (Phase 11) share one source.

### Shared packages

- `packages/types` (`@legible/types`): exports DB row types and the small set
  of DTOs needed downstream (`Visibility`, `Category`, `Profile`, `Item`,
  `Rating`, `Ranking`, `RankingItem`, `MediaAsset`, `MediaAttachment`,
  `AccoladeDefinition`). Built with `tsc` (no bundler).
- `packages/validators` (`@legible/validators`): Zod schemas for every type
  above. `z.infer` re-exports are the single source of truth for runtime +
  compile-time agreement. Smoke tests assert that each schema accepts a
  reference fixture and rejects a tampered fixture.
- `packages/config` (`@legible/config`): shareable `eslint`, `prettier`,
  `tsconfig.base.json`.

### Observability surface

_Removed 2026-05-28: see Phase 12. The mobile shell does not import any
observability SDKs in Phase 1._

## Dependencies

### Tooling
- `pnpm` 9.x (package manager — repo enforces via `packageManager` in root
  `package.json`).
- Node 20 LTS.
- `supabase` CLI ≥ current stable (1.x line at scope time).
- Docker Desktop (or equivalent) for local Supabase stack.

### Mobile libraries
- `expo` — pin to the latest stable Expo SDK at the time of `/plan-feature`
  (likely Expo SDK 52 in May 2026; confirm in PLAN.md research). Tracks RN
  version per SDK.
- `expo-router` — latest stable for the chosen SDK.
- `react`, `react-native` — pinned by Expo SDK.
- `@tanstack/react-query` ^5
- `react-hook-form` ^7
- `zod` ^3
- `expo-image` (used in later phases; install now so renditions can be added
  without churn).
- _(Sentry / PostHog deps removed 2026-05-28; install lands in Phase 12.)_

### Tooling libraries
- `typescript` ^5.4
- `eslint` ^9 with `@typescript-eslint`, `eslint-config-expo`,
  `eslint-plugin-react-hooks`, `eslint-plugin-import`.
- `prettier` ^3
- `vitest` ^1 (logic / Zod schema tests in `packages/*`).
- `jest` + `jest-expo` (RN component tests in `apps/mobile` — the Expo default).
- `@testing-library/react-native` (component tests).

### Services
- **Supabase** project. Local-first via `supabase` CLI for daily dev; a hosted
  Supabase project for staging/prod is created out-of-band and connected via
  env vars but is **not** required for Phase 1 verification (verifier runs the
  local stack). The hosted dev project URL/keys, when created, live in
  `.env.local` (gitignored).
- _(Sentry / PostHog projects no longer required in Phase 1 — moved to Phase 12.)_

### Env vars (loaded from `.env.local`, gitignored)
- `EXPO_PUBLIC_SUPABASE_URL`, `EXPO_PUBLIC_SUPABASE_ANON_KEY` (mobile-safe).
- `SUPABASE_SERVICE_ROLE_KEY` (server-only; never `EXPO_PUBLIC_*`).
- `EXPO_PUBLIC_APP_ENV` ∈ {`dev`, `staging`, `prod`}.
- _(Sentry + PostHog env vars dropped 2026-05-28; reintroduced in Phase 12.)_

A committed `.env.example` documents every required key with placeholder
values. `.env.local` is in `.gitignore`.

## Observability

- **Logs.** Mobile uses `console.warn`/`console.error`. Sentry breadcrumbs
  are wired in Phase 12.
- **Metrics.** No product events fire yet. PostHog SDK install lands in
  Phase 12; phases that emit event names before then use a no-op stub.
- **Crash/error.** No SDK in Phase 1. Sentry SDK install + init lands in
  Phase 12.
- **Alerts.** None in Phase 1.

## Deployment

- **Feature flag.** None — this phase only ships scaffolding.
- **Migration.** Yes — the initial migration set is the bulk of this phase.
  All migrations are forward-only SQL files committed under
  `supabase/migrations/`. The local stack is reset via `supabase db reset`
  during dev; a hosted dev/staging/prod project never has destructive
  migrations applied without a backup (operational concern from project
  RISKS).
- **Rollback plan.** Because nothing is in production, "rollback" means
  `supabase db reset` against the local stack. The Phase 1 schema changes are
  additive; if a later phase needs to drop a column added here, a new
  forward-only migration handles it.

## Out of scope / future work

- Real auth UI (Phase 4).
- Media pipeline implementation (Phase 2).
- External metadata provider integrations (Phase 3).
- Real feed / search / lists / profile / accolades / notifications surfaces
  (Phases 3 – 10).
- Full RLS audit and friend-aware visibility policies (Phases 4 / 11).
- `apps/web` Next.js scaffold and admin route (Phase 11).
- EAS Build / TestFlight profiles (Phase 12).
- k6 / autocannon performance scripts (Phase 12).
- Real brand assets (logo, licensed fonts) — Phase 12.

## Decisions locked at /scope-feature

User-confirmed during the scope interview (2026-05-28):

1. **Supabase dev environment: local CLI + Docker.** All Phase 1 verification
   runs `supabase db reset` against a local Supabase stack. Hosted Supabase
   projects (dev / staging / prod) are created out-of-band when later phases
   need them; not required for Phase 1 verification.
2. **Migration scope: all of agentic context §10 + indexes land in Phase 1.**
   Plus forward-compat columns `rankings.featured_by_legible` (Phase 7) and
   `rankings.source_ranking_id` (Phase 7 "Make My Version" attribution) so
   later phases are purely additive.
3. **Theme tokens live in `packages/ui` from day one.** Both `apps/mobile`
   and the future `apps/web` (Phase 11) share the same token source. Custom
   logo and licensed brand fonts are deferred to Phase 12; Phase 1 uses the
   locked Legible palette (cream `#F8F1E6`, terracotta `#C9583C`, charcoal
   `#171A1D`, etc. per project SPEC) and the system / SF Pro default font.
4. **Secrets handling: `.env.local` git-ignored, `.env.example` committed.**
   No `direnv` / `dotenv-vault` in MVP.
5. **Test framework split: Vitest for `packages/*`, Jest + `jest-expo` for
   `apps/mobile`.** Playwright deferred until Phase 11.

## Open questions / blockers

These are *not* placeholders in executable areas. They are unknowns recorded
in prose for `/plan-feature` to resolve or for `/goal` to surface as a
blocker.

1. **Expo SDK pin.** Latest stable at scope time is assumed to be Expo SDK 52.
   `/plan-feature` should confirm by running `npx create-expo-app --help` or
   reading the Expo release notes during read-only research, and PLAN.md
   should pin the exact major.minor.
2. **pnpm exact minor.** Root `package.json` will declare
   `packageManager: "pnpm@9.x"`. `/plan-feature` should resolve "9.x" to a
   concrete `9.<minor>.<patch>` pin (latest stable).
3. _(Removed 2026-05-28: Sentry + PostHog project creation. Observability moved to Phase 12.)_
4. **Bundle identifier.** **User has chosen to NOT commit a bundle ID in
   Phase 1.** `app.json` / `app.config.ts` should leave `ios.bundleIdentifier`
   either omitted or set to an explicit `TBD-replace-before-eas-build`
   sentinel. Phase 12 (EAS Build / TestFlight) is the explicit gate where
   the user provides the final bundle ID and Apple Developer team. PLAN.md
   should pick a non-committal sentinel and call this out so Phase 12 can't
   accidentally ship with a wrong identifier.
5. **`supabase` CLI prerequisite.** The `supabase` CLI and Docker must be
   installed on the developer's machine for the verifier's `db:reset` step
   to run. This is a developer-environment prerequisite, not a code blocker;
   PLAN.md documents the install commands.
