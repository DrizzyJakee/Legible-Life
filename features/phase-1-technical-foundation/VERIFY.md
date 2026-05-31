# VERIFY: phase-1-technical-foundation

Every automated command below is parsed by the `verifier` subagent. A feature
is verified only when every required automated command exits 0. Manual checks
are recorded separately and surfaced by `/handoff` but not run automatically.

## Automated Commands

| Command | Purpose | Required | Last result |
| --- | --- | --- | --- |
| `pnpm install --frozen-lockfile` | Workspace install resolves cleanly against the committed lockfile. | yes | Not run |
| `pnpm -r list --depth -1` | Every workspace is registered (output includes `apps/mobile`, `apps/web`, `packages/types`, `packages/validators`, `packages/config`, `packages/ui`, `supabase`). | yes | Not run |
| `pnpm run lint` | ESLint passes repo-wide. | yes | Not run |
| `pnpm run typecheck` | `tsc --noEmit` passes repo-wide; TS strict everywhere. | yes | Not run |
| `pnpm exec prettier --check .` | Prettier formatting check passes repo-wide. | yes | Not run |
| `pnpm run test` | All workspace test scripts exit 0. | yes | Not run |
| `pnpm --filter mobile run typecheck` | Mobile-specific strict typecheck passes. | yes | Not run |
| `pnpm --filter mobile run lint` | Mobile-specific ESLint passes. | yes | Not run |
| `pnpm --filter mobile run test` | Mobile Jest suite (including tab-shell render test) passes. | yes | Not run |
| `pnpm --filter @legible/types run typecheck` | Shared types package compiles in isolation. | yes | Not run |
| `pnpm --filter @legible/validators run test` | Zod validator schema smoke tests pass. | yes | Not run |
| `pnpm --filter supabase run db:reset` | Local Supabase stack applies every migration cleanly and runs `seed.sql`. | yes | Not run |
| `pnpm --filter supabase run db:assert-schema` | SQL assertion script confirms every §10 table + index exists and baseline RLS is enabled on the visibility-sensitive tables (counts via `information_schema.tables`, `pg_indexes`, `pg_tables.rowsecurity`). | yes | Not run |
| `pnpm --filter supabase run db:assert-seed` | SQL assertion script confirms ≥ 5 profiles, ≥ 40 items across all 12 MVP categories, ≥ 25 ratings, ≥ 5 rankings (each with ≥ 3 items), ≥ 3 accolades with non-empty `rule` JSON. | yes | Not run |

Rules for this table:

- Put each executable command in backticks in the `Command` column.
- Replace blank rows before `/scope-feature` or `/plan-feature` finishes.
- Do not leave placeholder commands in this table.
- Keep optional or manual checks out of this table unless they are safe for
  the verifier to run.

## Manual Checks

These cannot be automated and must be surfaced by `/handoff`.

- **M-iOS-sim-boot.** Run `pnpm --filter mobile run ios` on a macOS host with
  Xcode + iOS simulator installed. Confirm the simulator boots, the Expo dev
  client launches the app, the five-tab bar shows `Home`, `Search`, `+`,
  `Lists`, `Profile` in order, and the notifications bell renders in the
  top-right header. (Backs ACCEPTANCE P1g, A2.)
- **M-supabase-services-up.** Before running the verifier, the developer must
  start the local Supabase stack via `supabase start` and confirm all
  services report healthy. `supabase db reset` (wrapped by `db:reset`)
  assumes the stack is up.

_(M-sentry-dashboard and M-posthog-dashboard removed 2026-05-28: observability moved to Phase 12.)_

## Open / Blocked

These are unknowns that prevent the verifier from passing today. They are
*not* placeholder commands in the table above; they are prose blockers.

- **B-supabase-cli.** The `supabase` CLI and Docker must be installed locally
  on the developer's machine. If missing, `db:reset` is unrunnable. This is
  a developer-environment prerequisite and not a code blocker; PLAN.md
  documents the install steps. _(Resolved during turn 5 — Supabase CLI installed via Homebrew.)_

_(B-sentry-project and B-posthog-project removed 2026-05-28: observability moved to Phase 12.)_

## Evidence Log

Newest first. The verifier or `/goal` updates this with exact commands, exit
codes, and relevant output excerpts.

### Handoff — 2026-05-28T21:10:37Z

`/handoff` re-ran every automated VERIFY command + recorded P1g manual
evidence. All 14 automated commands **PASS**. P1g (manual iOS sim / Expo Go
boot) **PASS** — user confirmed five tabs (Home / Search / + / Lists /
Profile) + bell render in Expo Go on phone after the SDK 54 bump.

Additional changes landed during /handoff (under user-approved deliberate
in-handoff patch — see DECISIONS.md):

- **Expo SDK 51 → 54 bump** (apps/mobile package.json + lockfile): React
  19, RN 0.81.5, expo-router 6, plus `@expo/metro-runtime` ~6.1.2.
- **Stripped `.js` extensions** from all `packages/*/src/**` relative
  imports (Metro doesn't strip like Jest does; Bundler resolution makes
  extensions optional).
- **Added `apps/mobile/app/index.tsx`** redirecting to `/home` (Expo Router
  6 needs explicit root route).
- **Fixed `apps/mobile/.gitignore`** (Expo CLI had created it with zero
  permissions, blocking subsequent `expo start` invocations).
- **Added root convenience scripts** (`mobile:dev`, `mobile:ios`,
  `mobile:android`, `supabase:reset`, `supabase:assert`).

Final verifier sweep:

| Command | Exit | Result |
| --- | --- | --- |
| `pnpm install --frozen-lockfile` | 0 | PASS |
| `pnpm -r list --depth -1` | 0 | PASS (8 workspaces) |
| `pnpm run lint` | 0 | PASS |
| `pnpm run typecheck` | 0 | PASS |
| `pnpm exec prettier --check .` | 0 | PASS |
| `pnpm run test` | 0 | PASS (Vitest 22/22 + Jest 3/3) |
| `pnpm --filter mobile run typecheck/lint/test` | 0 | PASS |
| `pnpm --filter @legible/types run typecheck` | 0 | PASS |
| `pnpm --filter @legible/validators run test` | 0 | PASS |
| `pnpm --filter supabase run db:reset` | 0 | PASS |
| `pnpm --filter supabase run db:assert-schema` | 0 | PASS |
| `pnpm --filter supabase run db:assert-seed` | 0 | PASS |

Final diff-reviewer: **PASS** (one LOW comment cleanup applied inline).

**Phase 1 complete: 25/25 acceptance items ticked.**

### Turn 6 — 2026-05-28T17:44:56Z

**User-directed rescope: Sentry + PostHog SDK install + smoke check moved
entirely to Phase 12.** P1z, P1aa, P1ab, P1ac dropped from Phase 1
ACCEPTANCE; the `smoke:observability` row removed from the automated
commands table above; M-sentry-dashboard and M-posthog-dashboard manual
checks removed; B-sentry-project and B-posthog-project blockers removed.
B-supabase-cli marked resolved.

After the rescope, the verifier full sweep produced **14/14 PASS, 0
FAILED, 0 BLOCKED-EXTERNAL**:

| Command | Exit | Result |
| --- | --- | --- |
| `pnpm install --frozen-lockfile` | 0 | PASS (lockfile up to date) |
| `pnpm -r list --depth -1` | 0 | PASS (8 workspaces) |
| `pnpm run lint` | 0 | PASS |
| `pnpm run typecheck` | 0 | PASS |
| `pnpm exec prettier --check .` | 0 | PASS |
| `pnpm run test` | 0 | PASS (Vitest 22/22 + Jest 3/3) |
| `pnpm --filter mobile run typecheck` | 0 | PASS |
| `pnpm --filter mobile run lint` | 0 | PASS |
| `pnpm --filter mobile run test` | 0 | PASS |
| `pnpm --filter @legible/types run typecheck` | 0 | PASS |
| `pnpm --filter @legible/validators run test` | 0 | PASS |
| `pnpm --filter supabase run db:reset` | 0 | PASS |
| `pnpm --filter supabase run db:assert-schema` | 0 | PASS (20 tables / 26 indexes / RLS / forward-compat columns) |
| `pnpm --filter supabase run db:assert-seed` | 0 | PASS (5 profiles / 12 categories / 28 ratings / 5 rankings ≥3 items / 6 accolades) |

Roll-up: **all 14 automated checks PASS.** Items satisfied through turn 6:
P1a, P1b, P1c, P1d, P1e, P1f, P1h, P1i, P1j, P1k, P1l, P1m, P1n, P1o, P1p,
P1q, P1r, P1s, P1t, P1u, P1v, P1w, P1x, P1y (**24 of 25**). Only P1g
(manual iOS sim boot) remains and is owned by `/handoff`.

### Turn 5 — 2026-05-28T17:17:17Z

External prerequisites largely resolved by the user between turns 4 and 5:
- `supabase` CLI installed via `brew install supabase/tap/supabase`; local
  stack running (`supabase status` returns success).
- `.env.local` created at repo root with `EXPO_PUBLIC_SUPABASE_URL`,
  `EXPO_PUBLIC_SUPABASE_ANON_KEY`, `EXPO_PUBLIC_POSTHOG_HOST`, and
  `EXPO_PUBLIC_APP_ENV` populated.
- **Still empty in `.env.local`**: `EXPO_PUBLIC_SENTRY_DSN` and
  `EXPO_PUBLIC_POSTHOG_KEY` — user has not yet created the Sentry / PostHog
  projects.

This turn also fixed two script issues discovered when the prerequisites
became available:
- `supabase/package.json`: `db:assert-*` scripts now use `docker exec -i
  supabase_db_legible-life psql … < scripts/…` (the original `supabase db
  psql` was not a real CLI subcommand).
- `apps/mobile/package.json`: `smoke:observability` now uses
  `bash -c 'set -a; . ../../.env.local; set +a; tsx …'` (tsx does not
  forward Node's `--env-file` flag).

| Command | Exit | Result | Notes |
| --- | --- | --- | --- |
| `pnpm install --frozen-lockfile` | 0 | PASS | |
| `pnpm -r list --depth -1` | 0 | PASS | Root + 7 workspaces. |
| `pnpm run lint` | 0 | PASS | |
| `pnpm run typecheck` | 0 | PASS | |
| `pnpm exec prettier --check .` | 0 | PASS | |
| `pnpm run test` | 0 | PASS | Vitest 22/22 + Jest 3/3. |
| `pnpm --filter mobile run typecheck` | 0 | PASS | |
| `pnpm --filter mobile run lint` | 0 | PASS | |
| `pnpm --filter mobile run test` | 0 | PASS | |
| `pnpm --filter @legible/types run typecheck` | 0 | PASS | |
| `pnpm --filter @legible/validators run test` | 0 | PASS | |
| `pnpm --filter supabase run db:reset` | 0 | **PASS (new)** | 14 migrations applied + seed.sql loaded against local stack. |
| `pnpm --filter supabase run db:assert-schema` | 0 | **PASS (new)** | 20 tables, 26 indexes, RLS on 8 visibility tables, forward-compat columns present. |
| `pnpm --filter supabase run db:assert-seed` | 0 | **PASS (new)** | 5 profiles, all 12 categories, 28 ratings, 5 rankings each ≥3 items, 6 accolades with non-empty rule. |
| `pnpm --filter mobile run smoke:observability` | 1 | BLOCKED-EXTERNAL | `Missing env var EXPO_PUBLIC_SENTRY_DSN` — user's .env.local has empty secrets. |

Roll-up: **14 PASS / 1 BLOCKED-EXTERNAL.** Newly ticked items this turn:
**P1h, P1i, P1j, P1k, P1l, P1m, P1n, P1o, P1p (9 items).** Remaining:
P1ab (gated on real Sentry DSN + PostHog key), P1g (manual iOS sim — for
/handoff), P1ac (manual dashboard observation — for /handoff).

### Turn 4 — 2026-05-28T04:37:24Z

No-op steady-state confirmation. No implementation steps remained from
PLAN.md. External blockers checked from disk and confirmed unchanged:
`which supabase` → not found; `.env.local` does not exist. Verifier sweep
not re-spawned (would produce identical results to turn 3). Minimal
sanity checks run inline:

| Command | Exit | Result |
| --- | --- | --- |
| `pnpm install --frozen-lockfile` | 0 | PASS (lockfile up to date) |
| `pnpm run typecheck` | 0 | PASS |
| `pnpm run lint` | 0 | PASS |
| `pnpm run test` | 0 | PASS (Vitest 22/22 + Jest 3/3) |
| `pnpm exec prettier --check .` | 0 | PASS |

Acceptance ticks unchanged from turn 3 (17 of 29 ticked). 12 items remain
gated on:
- `B-supabase-cli` (9 items P1h–P1p): `supabase` CLI not installed locally.
- `B-sentry-project` + `B-posthog-project` (1 item P1ab): `.env.local` not
  present.
- Manual checks (2 items P1g, P1ac): user must run iOS sim + observe
  dashboards.

**Loop paused at turn 4.** No further iterations will help — Phase 1
implementation is complete and the goal cannot fully tick without the user
resolving the three external prerequisites. Resume manually with
`/loop /goal …` after installing the `supabase` CLI and creating the
Sentry + PostHog projects.

### Turn 3 — 2026-05-28T04:28:48Z

PLAN Steps 9, 10, 11, 12 landed. Step 14 (verifier-evidence sweep) now has
the data it expects.

| Command | Exit | Result | Notes |
| --- | --- | --- | --- |
| `pnpm install --frozen-lockfile` | 0 | PASS | 8 workspaces resolve (root + mobile + web + 4 packages + supabase). |
| `pnpm -r list --depth -1` | 0 | PASS | All expected workspaces listed including `apps/mobile`, `apps/web`. |
| `pnpm run lint` | 0 | PASS | ESLint clean across all 8 workspaces. |
| `pnpm run typecheck` | 0 | PASS | `tsc --noEmit` clean for packages + mobile + supabase functions. |
| `pnpm exec prettier --check .` | 0 | PASS | All matched files clean. |
| `pnpm run test` | 0 | PASS | Vitest 22/22 + Jest 3/3 + supabase echo. |
| `pnpm --filter mobile run typecheck` | 0 | PASS | Mobile TS strict clean. |
| `pnpm --filter mobile run lint` | 0 | PASS | Mobile ESLint clean. |
| `pnpm --filter mobile run test` | 0 | PASS | Tab-shell render test 3/3 (P1f). |
| `pnpm --filter @legible/types run typecheck` | 0 | PASS | |
| `pnpm --filter @legible/validators run test` | 0 | PASS | 22/22. |
| `pnpm --filter supabase run db:reset` | 1 | BLOCKED-EXTERNAL | `supabase: command not found` (B-supabase-cli). |
| `pnpm --filter supabase run db:assert-schema` | 1 | BLOCKED-EXTERNAL | Same. |
| `pnpm --filter supabase run db:assert-seed` | 1 | BLOCKED-EXTERNAL | Same. |
| `pnpm --filter mobile run smoke:observability` | 1 | BLOCKED-EXTERNAL | `Missing env var EXPO_PUBLIC_SENTRY_DSN` (B-sentry-project + B-posthog-project). Script's env-guard fires the documented blocker IDs in its error message. |

Roll-up: 0 unexpected failures; 11 PASS; 4 BLOCKED-EXTERNAL on documented
prerequisites. Acceptance items satisfied this turn: **P1a, P1b, P1d, P1e,
P1f, P1t, P1v, P1w, P1x, P1z, P1aa** (all the "current workspaces" items
fully tick now that `apps/mobile` exists). Items P1h–P1p remain coded but
gated on B-supabase-cli; P1ab gated on B-sentry-project + B-posthog-project;
P1g and P1ac are manual checks.

### Turn 2 — 2026-05-28T04:06:16Z

PLAN Steps 6, 7, 8 landed (Supabase migrations + seed + assertion scripts +
edge function stub). Steps 9–14 remain.

| Command | Exit | Result | Notes |
| --- | --- | --- | --- |
| `pnpm install --frozen-lockfile` | 0 | PASS | 6 workspaces resolve. |
| `pnpm -r list --depth -1` | 0 | PARTIAL | 5 workspaces + root listed; `apps/mobile`/`apps/web` still pending (Steps 9, 12). |
| `pnpm run lint` | 0 | PASS | ESLint clean across 5 source workspaces. |
| `pnpm run typecheck` | 0 | PASS | `tsc --noEmit` clean for types/ui/validators **plus** `supabase` workspace's `tsc -p functions/tsconfig.json` (edge function stub typechecks). |
| `pnpm exec prettier --check .` | 0 | PASS | All matched files clean. |
| `pnpm run test` | 0 | PASS | 22/22 Vitest passes. |
| `pnpm --filter mobile run typecheck` | 0 | NO-OP | `apps/mobile` workspace pending Step 9. |
| `pnpm --filter mobile run lint` | 0 | NO-OP | Same. |
| `pnpm --filter mobile run test` | 0 | NO-OP | Same. |
| `pnpm --filter @legible/types run typecheck` | 0 | PASS | |
| `pnpm --filter @legible/validators run test` | 0 | PASS | 22/22. |
| `pnpm --filter supabase run db:reset` | 1 | BLOCKED-EXTERNAL | `supabase: command not found`. Known blocker `B-supabase-cli` — user installs `supabase` CLI + Docker; rerun then validates P1h. |
| `pnpm --filter supabase run db:assert-schema` | 1 | BLOCKED-EXTERNAL | Same blocker. Will validate P1i/P1j/P1k + forward-compat columns when CLI is installed. |
| `pnpm --filter supabase run db:assert-seed` | 1 | BLOCKED-EXTERNAL | Same. Will validate P1l–P1p. |
| `pnpm --filter mobile run smoke:observability` | 0 | NO-OP | Pending Step 10. |

Roll-up: 0 unexpected failures; 4 NO-OP commands (workspace pending); 3
BLOCKED-EXTERNAL on `supabase` CLI absence; 8 commands PASS. Acceptance items
satisfied this turn: **P1u** (edge function stub imports types + validators
and typechecks cleanly). Items P1h, P1i, P1j, P1k, P1l, P1m, P1n, P1o, P1p
have SQL in place; they will tick once `supabase db reset` + assertion
scripts run against the local stack (requires `B-supabase-cli` resolution).

### Turn 1 — 2026-05-28T03:47:19Z

PLAN Steps 1–5 landed (root workspace + packages/config/types/validators/ui).
Steps 6–14 (Supabase migrations + seed, edge function stub, mobile app, web
placeholder, verifier-evidence sweep) intentionally deferred to later turns.

| Command | Exit | Result | Notes |
| --- | --- | --- | --- |
| `pnpm install --frozen-lockfile` | 0 | PASS | Lockfile up to date; 6 workspaces resolve (root, config, types, ui, validators, supabase stub). Awaits apps/mobile + apps/web in later turns. |
| `pnpm -r list --depth -1` | 0 | PARTIAL | Lists root + 5 workspaces. Missing `apps/mobile` (Step 9), `apps/web` (Step 12). Full P1b ticks when those land. |
| `pnpm run lint` | 0 | PASS for current scope | ESLint clean across 4 source packages + 2 echo-only stubs (config, supabase). Repo-wide tick (P1v) deferred until all workspaces exist. |
| `pnpm run typecheck` | 0 | PASS for current scope | `tsc --noEmit` clean for types/ui/validators. Repo-wide tick (P1w) deferred. |
| `pnpm exec prettier --check .` | 0 | PASS | All matched files use Prettier style. (P1y full repo). |
| `pnpm run test` | 0 | PASS for current scope | Vitest: 22/22 passing (`equals.test.ts` 1 + `schemas.test.ts` 21). Repo-wide tick (P1x) deferred. |
| `pnpm --filter mobile run typecheck` | 0 | NO-OP | `apps/mobile` workspace does not exist yet. Lands in Step 9 (turn 3). |
| `pnpm --filter mobile run lint` | 0 | NO-OP | Same — Step 9. |
| `pnpm --filter mobile run test` | 0 | NO-OP | Same — Step 9 + Step 11. |
| `pnpm --filter @legible/types run typecheck` | 0 | PASS | `tsc --noEmit` clean. (P1q). |
| `pnpm --filter @legible/validators run test` | 0 | PASS | 22/22 Vitest passes (P1r compile-time `Equals<A,B>` + P1s schemas accept/reject). |
| `pnpm --filter supabase run db:reset` | 0 | NO-OP | Stub package; real `db:reset` script lands in Step 6 (turn 2). |
| `pnpm --filter supabase run db:assert-schema` | 0 | NO-OP | Same. |
| `pnpm --filter supabase run db:assert-seed` | 0 | NO-OP | Same. |
| `pnpm --filter mobile run smoke:observability` | 0 | NO-OP | `apps/mobile` workspace does not exist yet. Lands in Step 10 (turn 3). |

Roll-up: 0 unexpected failures; 6 NO-OP commands as expected for turn 1 (filter
matched no workspace because target workspace not created yet); 9 commands ran
successfully. Acceptance items satisfied this turn: **P1c, P1q, P1r, P1s, P1y**.
Items P1a, P1b, P1v, P1w, P1x will tick fully when the mobile workspace exists.
Items P1d, P1e, P1f, P1g, P1h, P1i, P1j, P1k, P1l, P1m, P1n, P1o, P1p, P1t,
P1u, P1z, P1aa, P1ab, P1ac are owned by later turns (Steps 6–14).
