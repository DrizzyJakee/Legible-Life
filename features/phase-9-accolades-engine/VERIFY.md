# VERIFY: phase-9-accolades-engine

Every automated command in the table below is parsed by the `verifier` subagent.
A feature is verified only when every required automated command exits 0. The
three new psql scripts (`db-assert-accolades`, `test-accolades-engine`,
`test-accolades-percentile`) and their `package.json` entries are authored in
`/goal` per the established `db:assert-*` / `test:*` pattern (see Phases 2–8); the
command strings below are final and concrete.

The SQL gates require the local Supabase stack up (`M-supabase-services-up`).

## Automated Commands

| Command | Purpose | Required | Last result |
| --- | --- | --- | --- |
| `pnpm install --frozen-lockfile` | Workspace installs from the committed lockfile (no new dep expected). | yes | Not run |
| `pnpm -r list` | All workspaces resolve. | yes | Not run |
| `pnpm run lint` | ESLint clean repo-wide over the new edge + mobile code. | yes | Not run |
| `pnpm run typecheck` | Strict TS passes repo-wide; accolade DTOs/handlers have no `any` (P9a/P9f/P9j). | yes | Not run |
| `pnpm run format:check` | Prettier clean repo-wide. | yes | Not run |
| `pnpm run test` | Full workspace test run is green. | yes | Not run |
| `pnpm --filter @legible/validators run test` | Accolade rule + DTO Zod accept/reject tests pass — compound rule, unknown kind, negative threshold, pct null-vs-number (P9a). | yes | Not run |
| `pnpm --filter @legible/types run typecheck` | Accolade DTOs compile standalone; `AccoladeDefinition.family` added (P9a). | yes | Not run |
| `pnpm --filter mobile run test` | RNTL: overview grid + total counter + percentile hidden-state, detail XP bar + checklist + milestones + reward, profile-tab navigation (P9k–P9n). | yes | Not run |
| `pnpm --filter supabase run typecheck` | The new `accolades` edge worker + the recalc call sites in `ratings`/`rankings`/`engagement` typecheck with no `any` (P9f/P9j). | yes | Not run |
| `pnpm --filter supabase run check:vendor-sync` | `_shared` re-vendor of the updated packages is in sync (no drift) (P9j). | yes | Not run |
| `pnpm --filter supabase run db:reset` | All migrations apply cleanly incl. `0031` (family column + recalc/overview/detail/percentile fns) and the additive seed (Movie Critic L2) (P9b). | yes | Not run |
| `pnpm --filter supabase run db:assert-accolades` | Schema/shape: `accolades.family` present + backfilled; Movie Critic L2 + all seven definitions with level tables; the recalc/overview/detail/percentile functions exist (P9b/P9g). | yes | Not run |
| `pnpm --filter supabase run db:assert-seed` | Seed invariants intact after the additive accolade seed (≥ the documented thresholds). | yes | Not run |
| `pnpm --filter supabase run test:accolades-engine` | Per-rule recalc (each kind + compound L2); XP `progress`/`threshold`/`level`; idempotent/deterministic; level-up writes exactly one `earned_accolade` activity + one `accolade_earned` notification; save raises the **recipient's** progress; overview total + detail checklist (P9c/d/e/f/g/i). | yes | Not run |
| `pnpm --filter supabase run test:accolades-percentile` | Top X% all / Top Y% friends from earned count; **null** when a cohort has < 10 users with ≥ 1 earned accolade (P9h). | yes | Not run |
| `pnpm --filter supabase run test:functions-boot` | All deployable edge functions boot incl. the new `accolades` worker (no 503) (P9j). | yes | Not run |

Rules for this table:

- Each command is concrete and runnable once `/goal` lands the scripts/entries.
- No angle-bracket package names, placeholder test paths, or placeholder smoke
  checks (R8).

## Manual Checks

Not parsed by the verifier; `/handoff` must surface these.

- **M-accolades-e2e** — live round-trip via `supabase functions serve` + the
  mobile app: rate enough movies to cross Movie Critic L1; confirm the
  `earned_accolade` feed post + the `accolade_earned` notification row + the
  overview total increments; open the detail screen (XP bar + requirement
  checklist + Recent Milestones + Next Level Reward); open another user's overview
  and confirm percentiles render or hide per the cohort floor.
- **M-supabase-services-up** — Docker + the local Supabase stack must be running
  for the `db:reset` / `db:assert-*` / `test:accolades-*` / `functions-boot`
  gates (standard carry-forward).

## Evidence Log

Newest first. The verifier or `/goal` updates this with exact commands, exit
codes, and relevant output excerpts.

### Not run yet

- No verification evidence recorded yet.
