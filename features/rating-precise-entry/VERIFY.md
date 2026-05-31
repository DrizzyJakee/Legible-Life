# VERIFY: rating-precise-entry

Every automated command below is parsed by the `verifier` subagent. A feature is
verified only when every required automated command exits 0. Manual checks are
recorded separately and surfaced by `/handoff` but not run automatically.

The automated set is deterministic without network: the validator change is
unit-tested in `@legible/validators`; the `StarRating` drag math (`ratingFromX`),
the editable readout, and the Rate publish body are RNTL-tested in `mobile`; the
migration is proven to apply by `db:reset` and its effect by two psql assertions;
server parity is proven by `check:vendor-sync` + `test:functions-boot`.

> Prerequisite: `db:reset`, `test:functions-boot`, and the DB assertions require the
> local Supabase stack to be up (`supabase start`) — the manual check
> `M-supabase-services-up`.

## Automated Commands

| Command | Purpose | Required | Last result |
| --- | --- | --- | --- |
| `pnpm install --frozen-lockfile` | Workspace install resolves cleanly against the committed lockfile (no accidental new dependency for the drag fix or editable field). | yes | Not run |
| `pnpm run lint` | ESLint passes repo-wide. | yes | Not run |
| `pnpm run typecheck` | `tsc --noEmit` passes repo-wide (updated rating types/comments + Rate screen state resolve). | yes | Not run |
| `pnpm exec prettier --check .` | Prettier formatting check passes repo-wide. | yes | Not run |
| `pnpm run test` | All workspace test scripts exit 0 (includes the validator + mobile suites below and every prior-phase suite — no regression). | yes | Not run |
| `pnpm --filter @legible/validators run test` | `RatingValueSchema` + request DTOs accept `0`/`0.05`/`4.8`/`4.82`/`5.0`, reject `-0.1`/`5.1`/`4.825`/`NaN`, the hundredth-step check is float-tolerant, `0.1`/`0.5` back-compat holds, and the message reads "multiple of 0.01". Backs RP6, RP7, RP11. | yes | Not run |
| `pnpm --filter mobile run test` | `ratingFromX` maps x→0.1 across the full range; the Rate readout is an editable field whose typed value clamps/rounds to 2 dp, syncs the stars, and enables/sends Publish; drag still snaps to 0.1; `formatRating` trims trailing zeros on the display surfaces. Backs RP1–RP5, RP10. | yes | Not run |
| `pnpm --filter @legible/types run typecheck` | Shared types package (updated rating DTO doc comments) compiles in isolation. | yes | Not run |
| `pnpm --filter supabase run check:vendor-sync` | The vendored `_shared` validators/types match source after re-vendoring — the `ratings` edge function enforces the 0.01-step / 0–5 rule server-side. Backs RP9. | yes | Not run |
| `pnpm --filter supabase run typecheck` | The edge-function workspace (incl. the re-vendored `_shared/validators/rating.ts`) typechecks under its Deno tsconfig. | yes | Not run |
| `pnpm --filter supabase run test:functions-boot` | All edge functions (incl. `ratings`) still boot with the re-vendored `_shared` — no module-resolution regression. Backs RP9. | yes | Not run |
| `pnpm --filter supabase run db:reset` | Local stack applies every migration — including the new `numeric(3,2)` widening — cleanly and runs `seed.sql` (existing one-decimal rows cast losslessly). Backs RP8. | yes | Not run |
| `pnpm --filter supabase run db:assert-rating-precision` | psql assertion that `ratings.rating_value` has `numeric_scale = 2` and the `0 ≤ value ≤ 5` CHECK is retained. Backs RP8. | yes | Not run |
| `pnpm --filter supabase run db:assert-rating-scale` | psql assertion (from continuous-rating-scale) that the CHECK still allows `>= 0` and caps at `<= 5` after the type change — proves no regression. Backs RP8. | yes | Not run |

Rules for this table:

- Put each executable command in backticks in the `Command` column.
- Replace blank rows before `/scope-feature` or `/plan-feature` finishes.
- Do not leave placeholder commands in this table.
- Keep optional or manual checks out of this table unless they are safe for the
  verifier to run.

## Manual Checks

These cannot be automated deterministically and must be surfaced by `/handoff`.

- **M-supabase-services-up.** Before `db:reset` / `test:functions-boot` / the DB
  assertions, start the local stack via `supabase start` and confirm services are
  healthy.
- **M-drag-accuracy.** On a device/simulator, slowly drag from the left edge of the
  stars to the far right of the screen: the value climbs smoothly and **reaches
  5.0** (no "stuck in the 3s"); a slow drag and a quick flick produce the same end
  value. Backs the UX intent of RP1.
- **M-precise-entry-e2e.** With the stack up and `/ratings` served, authenticate as
  a seeded user, open Rate, **type `4.82`**, and publish. Confirm the persisted
  `rating_value` is exactly `4.82` and the post renders as `4.82` (≈96.4% fill on
  the 5th star) on the feed, profile, and post-detail surfaces; confirm a `0`
  rating can also be published. Backs full-confidence RP3, RP5, RP8, RP10 over the
  served edge function.

## Open / Blocked

Prose blockers — **not** placeholder commands in the table above.

- None open. (Drag mechanism resolved: keep the existing RN gesture-responder, fix
  only the coordinate source via `measureInWindow` — no new dependency. Editable
  field resolved: reuse the existing `TextInput`/`TextField` primitive. DB-precision
  assertion resolved: new `db:assert-rating-precision.sql` mirrors the existing
  `db:assert-rating-scale.sql` pattern.)

## Evidence Log

Newest first. The verifier or `/goal` updates this with exact commands, exit codes,
and relevant output excerpts.

### Not run yet

- No verification evidence recorded yet. Scope stage only.
