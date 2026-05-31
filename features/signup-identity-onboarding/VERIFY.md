# VERIFY: signup-identity-onboarding

Every automated command below is parsed by the `verifier` subagent. A feature is
verified only when every required automated command exits 0. Manual checks are recorded
separately and surfaced by `/handoff`.

The automated set is deterministic without network: the validator/DTO change is
unit-tested in `@legible/validators`; the profile-setup step, availability UX, display
consistency, edit-profile, auth routing, and SIWA prefill are RNTL-tested in `mobile`;
the relaxed `profiles` create handler is compiled (`supabase typecheck`) and booted
(`test:functions-boot`); and `db:reset` proves the schema is unchanged (no migration).
The served onboarding round-trip + the server `display_name = username` default are the
manual check `M-onboarding-e2e`.

> Prerequisite: the `supabase`-filtered commands (`test:functions-boot`, `db:reset`)
> require the local stack up (`supabase start`) — `M-supabase-services-up`.

## Automated Commands

| Command | Purpose | Required | Last result |
| --- | --- | --- | --- |
| `pnpm install --frozen-lockfile` | Workspace install resolves against the committed lockfile (no new dependency). | yes | Not run |
| `pnpm run lint` | ESLint passes repo-wide. | yes | Not run |
| `pnpm run typecheck` | `tsc --noEmit` passes repo-wide. | yes | Not run |
| `pnpm exec prettier --check .` | Prettier formatting check passes repo-wide. | yes | Not run |
| `pnpm run test` | All workspace test scripts exit 0 (incl. the validator + mobile suites below). | yes | Not run |
| `pnpm --filter @legible/validators run test` | `UpdateProfileRequest` accepts create-with-handle-only (display name optional); username format/uniqueness DTO cases hold. Backs SI2, SI5, SI6. | yes | Not run |
| `pnpm --filter mobile run test` | Profile-setup step (one-time gate, handle validation, debounced availability, display-name autofill), the "Name + @handle" rendering across surfaces, edit-profile handle/display edits, auth routing, and SIWA prefill. Backs SI1–SI4, SI6–SI9. | yes | Not run |
| `pnpm --filter @legible/types run typecheck` | Shared types compile in isolation. | yes | Not run |
| `pnpm --filter supabase run check:vendor-sync` | The vendored `_shared` matches source after any validator change (edge fn enforces the same rules). Backs SI5/SI6 server parity. | yes | Not run |
| `pnpm --filter supabase run typecheck` | The edge-function workspace (relaxed `profiles` create handler) typechecks under the Deno tsconfig. | yes | Not run |
| `pnpm --filter supabase run test:functions-boot` | Every deployable edge function still boots, including the modified `profiles` function. | yes | Not run |
| `pnpm --filter supabase run db:reset` | The existing migration set applies cleanly + seed runs; confirms **no migration was added** and the `profiles` schema is unchanged. Backs SI10. | yes | Not run |

Rules for this table:

- Put each executable command in backticks in the `Command` column.
- Replace blank rows before `/scope-feature` or `/plan-feature` finishes.
- Do not leave placeholder commands in this table.
- Keep optional or manual checks out of this table unless they are safe for the verifier.

## Manual Checks

These cannot be automated deterministically and must be surfaced by `/handoff`.

- **M-supabase-services-up.** Start the local stack (`supabase start`) before the
  `test:functions-boot` / `db:reset` commands.
- **M-onboarding-e2e.** With the stack up and functions served: (1) email sign-up → the
  one-time profile step → type a `@handle` (see availability) → leave the display name as
  the auto-fill → submit → confirm the persisted row has `display_name = username` and you
  land on Home; (2) sign out / sign in again → straight to Home (no step); (3) a second
  account taking the same handle gets 409 "taken"; (4) Apple sign-in (on a dev build) hits
  the same step with the name prefilled. Backs full-confidence SI1/SI5/SI6/SI7.
- **M-visual-review.** The profile-setup step and the "Name + @handle" person rows look
  right on device — coordinate with `ui-ux-design-refresh` (it owns the skin).

## Open / Blocked

Prose blockers — **not** placeholder commands in the table above.

- None open.

Resolved at `/plan-feature` (no longer open):

- **B-availability-endpoint** → **resolved: dedicated `GET /me/username-available?u=`** on
  the `profiles` fn, reusing the existing `usernameTaken(handle, userId)` port (no new DB
  gateway, no `profile_viewed` emit). See PLAN Step 1.
- **B-design-refresh-overlap** → **resolved: ownership split + sequencing.** This feature
  owns the flow/identity + the new `PersonName` component (in `src/components/`, applied
  across the shared person surfaces); the paused `ui-ux-design-refresh` owns the
  auth-screen skin and can fold `PersonName` into `src/ui/` when it resumes. **Do not run
  both `/goal` loops concurrently** (recorded in PLAN + RISKS).

## Evidence Log

Newest first. The verifier or `/goal` updates this with exact commands, exit codes, and
output excerpts.

### Not run yet

- No verification evidence recorded yet. Scope stage only.
