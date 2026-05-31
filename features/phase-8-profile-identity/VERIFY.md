# VERIFY: phase-8-profile-identity

Every automated command in the table below is parsed by the `verifier` subagent.
A feature is verified only when every required automated command exits 0. The
three new psql scripts (`db-assert-profile`, `test-profile-rls`,
`test-profile-genres`) and their `package.json` entries are authored in `/goal`
per the established `db:assert-*` / `test:*-rls` pattern (see Phases 2–7); the
command strings below are final and concrete.

The SQL gates require the local Supabase stack up (`M-supabase-services-up`).

## Automated Commands

| Command | Purpose | Required | Last result |
| --- | --- | --- | --- |
| `pnpm install --frozen-lockfile` | Workspace installs from the committed lockfile (no new dep expected; A1). | yes | Not run |
| `pnpm -r list` | All workspaces resolve. | yes | Not run |
| `pnpm run lint` | ESLint clean repo-wide over the new package + edge + mobile code. | yes | Not run |
| `pnpm run typecheck` | Strict TS passes repo-wide; profile DTOs/handlers have no `any` (P8a). | yes | Not run |
| `pnpm run format:check` | Prettier clean repo-wide. | yes | Not run |
| `pnpm run test` | Full workspace test run is green. | yes | Not run |
| `pnpm --filter @legible/validators run test` | Profile-identity DTO Zod accept/reject tests pass — unknown surface, non-suggested taste tag, over-max tags, > 5 itemIds (P8a/P8f). | yes | Not run |
| `pnpm --filter @legible/analytics run test` | `profile_viewed` emit helper is spy-tested and carries only `{ isOwnProfile }` (P8i). | yes | Not run |
| `pnpm --filter @legible/types run typecheck` | Profile-identity type DTOs compile standalone (P8a). | yes | Not run |
| `pnpm --filter mobile run test` | RNTL: tab order, five Top-5 cards + Date Spots blend + owner curate affordance, taste-tag select/persist, Top Genres no-jitter, featured-lists strip, Activity tab, read-only Accolades grid, empty-profile collapse (P8j–P8s). | yes | Not run |
| `pnpm --filter supabase run typecheck` | `profiles` edge function `types.ts`+`handlers.ts` typecheck with no `any` after the enriched read + new write handlers. | yes | Not run |
| `pnpm --filter supabase run check:vendor-sync` | `_shared` re-vendor of the updated packages is in sync (no drift). | yes | Not run |
| `pnpm --filter supabase run db:reset` | All migrations apply cleanly incl. taste-tags + Top 5 storage + read derivations + seed (P8b). | yes | Not run |
| `pnpm --filter supabase run db:assert-profile` | Schema/shape: taste-tag + `profile_top_items` storage present with the documented constraints; the rich-read / Top 5 / Top Genres / activity / lists derivation functions exist (called via the service-role client, matching the Phase 5–7 convention — no `grant execute`) (P8b/P8t). | yes | Not run |
| `pnpm --filter supabase run test:profile-rls` | Visibility scoping on the profile read (non-friend can't see friends-only ratings/lists in Top 5s/activity/lists; private excluded; own sees full); Top 5 curation precedence + owner-only writes; taste-tag write + reject (P8c/e/f/h). | yes | Not run |
| `pnpm --filter supabase run test:profile-genres` | Top Genres tag-weighting + `< 3`-tags category fallback + relative-to-peak percentages + **determinism** (same read twice → identical chips); Top 5 highest-rated fallback ordering incl. Date Spots blend (P8d/P8g). | yes | Not run |
| `pnpm --filter supabase run test:functions-boot` | All deployable edge functions boot incl. the extended `profiles` worker (no 503). | yes | Not run |

Rules for this table:

- Each command is concrete and runnable once `/goal` lands the scripts/entries.
- No angle-bracket package names, placeholder test paths, or placeholder smoke
  checks (R8).

## Manual Checks

Not parsed by the verifier; `/handoff` must surface these.

- **M-profile-e2e** — live round-trip via `supabase functions serve` + the mobile
  app: open the own profile (full identity surface + four tabs), curate a Top 5
  surface, select taste tags, then open a **seeded other user's** profile and
  confirm the same surface renders visibility-scoped; finally open a profile with
  no ratings/lists and confirm the B5 empty-state collapse. Verifies the enriched
  `profiles` worker end-to-end.
- **M-supabase-services-up** — Docker + the local Supabase stack must be running
  for the `db:reset` / `db:assert-profile` / `test:profile-*` / `functions-boot`
  gates (standard carry-forward).

## Evidence Log

Newest first. The verifier or `/goal` updates this with exact commands, exit
codes, and relevant output excerpts.

### Not run yet

- No verification evidence recorded yet.
