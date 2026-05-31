# VERIFY: continuous-rating-scale

Every automated command below is parsed by the `verifier` subagent. A feature is
verified only when every required automated command exits 0. Manual checks are
recorded separately and surfaced by `/handoff` but not run automatically.

The automated set is deterministic without network: the validator changes are
unit-tested in `@legible/validators`, the `StarRating` partial-fill / numeric label /
accessibility and the Rate screen empty-state / drag / publish are RNTL-tested in
`mobile`, and the migration is proven to apply by `db:reset`.

> Prerequisite: `db:reset` requires the local Supabase stack to be up
> (`supabase start`), exactly as Phases 1–10 did — the manual check
> `M-supabase-services-up`.

## Automated Commands

| Command | Purpose | Required | Last result |
| --- | --- | --- | --- |
| `pnpm install --frozen-lockfile` | Workspace install resolves cleanly against the committed lockfile (catches an accidental new gesture dependency / lockfile drift). | yes | Not run |
| `pnpm run lint` | ESLint passes repo-wide. | yes | Not run |
| `pnpm run typecheck` | `tsc --noEmit` passes repo-wide (updated rating types/comments resolve). | yes | Not run |
| `pnpm exec prettier --check .` | Prettier formatting check passes repo-wide. | yes | Not run |
| `pnpm run test` | All workspace test scripts exit 0 (includes the validator and mobile suites below + every prior-phase suite — no regression). | yes | Not run |
| `pnpm --filter @legible/validators run test` | `RatingValueSchema` + request DTOs accept 0/0.1/0.3/2.9/4.7/5.0, reject -0.1/5.1/4.75/4.87, the tenth-step check is float-tolerant, half-step back-compat holds, and the refinement message reads "multiple of 0.1". Backs CR1–CR4, CR12. | yes | Not run |
| `pnpm --filter mobile run test` | `StarRating` renders partial fill for 4.7, shows the one-decimal label, exposes adjustable a11y; the Rate screen opens empty with Publish disabled, drag/tap sets a 0.1-rounded value and enables Publish, and publish sends that value. Backs CR6–CR11. | yes | Not run |
| `pnpm --filter @legible/types run typecheck` | Shared types package (updated rating DTO doc comments) compiles in isolation. | yes | Not run |
| `pnpm --filter supabase run check:vendor-sync` | The vendored `_shared` validators/types match source after re-vendoring — i.e. the `ratings` edge function enforces the widened 0–5 tenth-step rule server-side. Backs CR3 (server parity). | yes | Not run |
| `pnpm --filter supabase run typecheck` | The edge-function workspace (including the re-vendored `_shared/validators/rating.ts`) typechecks under its Deno tsconfig. | yes | Not run |
| `pnpm --filter supabase run db:reset` | Local stack applies every migration — including the new rating-scale CHECK relaxation — cleanly and runs `seed.sql`. Backs CR5 (migration applies). | yes | Not run |
| `pnpm --filter supabase run db:assert-rating-scale` | psql assertion that the live `ratings.rating_value` CHECK allows `>= 0` (not `>= 0.5`) and caps at `<= 5`. Backs CR5 (DB-layer behavior). | yes | Not run |

Rules for this table:

- Put each executable command in backticks in the `Command` column.
- Replace blank rows before `/scope-feature` or `/plan-feature` finishes.
- Do not leave placeholder commands in this table.
- Keep optional or manual checks out of this table unless they are safe for the
  verifier to run.

## Manual Checks

These cannot be automated deterministically and must be surfaced by `/handoff`.

- **M-supabase-services-up.** Before running `db:reset`, start the local stack via
  `supabase start` and confirm services are healthy (carried over from Phases 1–10).
- **M-rate-e2e-precision.** With the stack up and the `/ratings` + `/items/*`
  functions served, authenticate as a seeded user, open Rate, **drag to 4.7**, and
  publish. Confirm: the persisted `rating_value` is exactly `4.7`; the post renders
  as `4.7` with ~70% fill on the 5th star on the feed, profile, and post-detail
  surfaces; and a `0.0` rating can also be published. Backs full-confidence CR5–CR10
  on a real device/simulator over the served edge function.
- **M-drag-feel.** Subjective: dragging across the ~5 small stars resolves `0.1`
  steps comfortably on a phone, the live readout gives feedback, and tap-to-set still
  works. Backs the UX intent of CR9.

## Open / Blocked

Prose blockers — **not** placeholder commands in the table above.

- None open.

Resolved at `/plan-feature` (no longer open):

- **B-drag-mechanism** → **resolved: React Native built-in `PanResponder`.**
  `react-native-gesture-handler` and `react-native-reanimated` are in the mobile
  dependencies but unused in source; `PanResponder` needs no root wrapper and the
  x→value math is isolated in a pure, unit-testable `ratingFromX` helper. **No new
  dependency** (still guarded by `pnpm install --frozen-lockfile`). See PLAN Step 4.
- **B-db-boundary-assertion** → **resolved: added `db:assert-rating-scale`** (PLAN
  Step 3), a real psql script mirroring `db:assert-ratings`, now a required command in
  the table above. CR5 is covered by `db:reset` (migration applies) **and** this
  assertion (CHECK behavior).

## Evidence Log

Newest first. The verifier or `/goal` updates this with exact commands, exit codes,
and relevant output excerpts.

### Not run yet

- No verification evidence recorded yet. Scope stage only.
