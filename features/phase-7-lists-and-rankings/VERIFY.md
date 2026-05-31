# VERIFY: phase-7-lists-and-rankings

Every automated command in the table below is parsed by the `verifier` subagent.
A feature is verified only when every required automated command exits 0. The
three new psql scripts (`db-assert-lists`, `test-lists-rls`, `test-lists-reorder`)
and their `package.json` entries are authored in `/goal` per the established
`db:assert-*` / `test:*-rls` pattern (see Phases 2–6); the command strings below
are final and concrete.

The SQL gates require the local Supabase stack up (`M-supabase-services-up`).

## Automated Commands

| Command | Purpose | Required | Last result |
| --- | --- | --- | --- |
| `pnpm install --frozen-lockfile` | Workspace + the new `react-native-maps` dep install from the committed lockfile (A1). | yes | Not run |
| `pnpm -r list` | All workspaces (incl. the new `rankings` edge fn deps) resolve. | yes | Not run |
| `pnpm run lint` | ESLint clean repo-wide over the new package + mobile code. | yes | Not run |
| `pnpm run typecheck` | Strict TS passes repo-wide; ranking DTOs/handlers have no `any` (P7a). | yes | Not run |
| `pnpm run format:check` | Prettier clean repo-wide. | yes | Not run |
| `pnpm run test` | Full workspace test run is green. | yes | Not run |
| `pnpm --filter @legible/validators run test` | Ranking DTO Zod accept/reject tests pass (P7a). | yes | Not run |
| `pnpm --filter @legible/analytics run test` | `first_list_created`/`list_created`/`save_from_list`/`list_view_to_make_my_version` emit helpers are spy-tested (P7n). | yes | Not run |
| `pnpm --filter @legible/types run typecheck` | Ranking type DTOs compile standalone (P7a). | yes | Not run |
| `pnpm --filter mobile run test` | RNTL: hub tabs+rail, collage, create/up-down-reorder, list detail+make-my-version+save-each, map enable/disable (P7o–P7v). | yes | Not run |
| `pnpm --filter supabase run typecheck` | `rankings` edge function `types.ts`+`handlers.ts` typecheck with no `any`. | yes | Not run |
| `pnpm --filter supabase run check:vendor-sync` | `_shared` re-vendor of the updated packages is in sync (no drift). | yes | Not run |
| `pnpm --filter supabase run db:reset` | All migrations apply cleanly incl. the RLS rewrite + reorder support + seed (P7b/P7h). | yes | Not run |
| `pnpm --filter supabase run db:assert-lists` | Schema/RLS-policy shape: `rankings`/`ranking_items` SELECT references `can_view`, `featured_by_legible` readable, reorder support present (P7h/P7l/P7w). | yes | Not run |
| `pnpm --filter supabase run test:lists-rls` | Visibility matrix (private/friends/public + non-friend reject), friends scoping, make-my-version attribution + tombstone, hub scoping, save attribution, idempotent item add (P7b/c/e/f/g/h/i/j/k/l/m/w). | yes | Not run |
| `pnpm --filter supabase run test:lists-reorder` | Transactional reorder: positions stay unique + contiguous `1..n`; failed reorder leaves order unchanged (P7d/P7w). | yes | Not run |
| `pnpm --filter supabase run test:functions-boot` | All deployable edge functions boot incl. the new `rankings` worker (no 503). | yes | Not run |

Rules for this table:

- Each command is concrete and runnable once `/goal` lands the scripts/entries.
- No angle-bracket package names, placeholder test paths, or placeholder smoke
  checks (R8).

## Manual Checks

Not parsed by the verifier; `/handoff` must surface these.

- **M-lists-e2e** — live round-trip via `supabase functions serve` + the mobile
  app: create a ranking with items → reorder → publish → open List Detail →
  save an item (attribution) → Make My Version → edit the clone. Verifies the
  served `rankings` worker end-to-end (the edge layer now boots since
  `B-edge-fn-bundling` is resolved).
- **M-map-device** — `react-native-maps` renders pins on an **EAS development
  build / device** (the Map surface cannot run in Expo Go or RNTL): ≥ 2-location
  list shows pins, bottom sheet shows title/thumbnail, tapping a pin opens item
  detail. Gated on **B-eas-dev-build** (this phase pulls forward the minimum
  dev-build wiring; full EAS is Phase 12).
- **M-supabase-services-up** — Docker + the local Supabase stack must be running
  for the `db:reset` / `db:assert-lists` / `test:lists-*` / `functions-boot`
  gates (standard carry-forward).

## Evidence Log

Newest first. The verifier or `/goal` updates this with exact commands, exit
codes, and relevant output excerpts.

### Not run yet

- No verification evidence recorded yet.
