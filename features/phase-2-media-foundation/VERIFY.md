# VERIFY: phase-2-media-foundation

Every automated command below is parsed by the `verifier` subagent. A feature
is verified only when every required automated command exits 0. Manual checks
are recorded separately and surfaced by `/handoff` but not run automatically.

The automated set is intentionally **deterministic without a live storage
server** (scope decision 2): pure media logic is Vitest-tested in
`@legible/media`, the visibility/ownership guarantees are proven by a psql SQL
test against `media_visible_to` + the tightened attach policy, and migrations
apply via `db:reset`. The full live upload round-trip is the manual check
`M-media-e2e`.

> Prerequisite: the SQL-backed commands (`db:reset`, `db:assert-media`,
> `test:media-rls`) require the local Supabase stack to be up
> (`supabase start`), exactly as Phase 1's `db:reset` did.

## Automated Commands

| Command | Purpose | Required | Last result |
| --- | --- | --- | --- |
| `pnpm install --frozen-lockfile` | Workspace install resolves cleanly against the committed lockfile (new `@legible/media` + any image-lib dep). | yes | Not run |
| `pnpm -r list --depth -1` | Every workspace registers, including the new `@legible/media` package. | yes | Not run |
| `pnpm run lint` | ESLint passes repo-wide (new package + edge functions). | yes | Not run |
| `pnpm run typecheck` | `tsc --noEmit` passes repo-wide; TS strict everywhere. | yes | Not run |
| `pnpm exec prettier --check .` | Prettier formatting check passes repo-wide. | yes | Not run |
| `pnpm run test` | All workspace test scripts exit 0 (includes the new `@legible/media` Vitest suite and the `@legible/validators` media-DTO suite). | yes | Not run |
| `pnpm --filter @legible/media run test` | Media-core unit suite: MIME/size validation, unpredictable object-key generation, EXIF strip on a real GPS-tagged JPEG fixture, and rendition sizing. Backs P2e–P2h. | yes | Not run |
| `pnpm --filter @legible/validators run test` | Media DTO schemas accept valid fixtures and reject bad MIME / `byteSize` 0 / `byteSize` > 15 MB / unknown target+role. Backs P2d. | yes | Not run |
| `pnpm --filter @legible/types run typecheck` | Shared types package (with new media DTOs) compiles in isolation. | yes | Not run |
| `pnpm --filter supabase run typecheck` | Supabase edge-function workspace typechecks under its Deno tsconfig with the new `/media/*` functions importing `@legible/media` + `@legible/validators`, no `any`. Backs P2s. | yes | Not run |
| `pnpm --filter supabase run db:reset` | Local Supabase stack applies every migration (including `media_renditions`, the four buckets + `storage.objects` policies, `media_visible_to`, the tightened attach policy) cleanly and runs `seed.sql`. | yes | Not run |
| `pnpm --filter supabase run db:assert-media` | SQL assertion: `media_renditions` table + index present; four buckets exist with correct `public` flags; `media_visible_to` function present; `media_attachments` insert policy requires asset ownership. Backs P2a–P2c. | yes | Not run |
| `pnpm --filter supabase run test:media-rls` | psql SQL test exercising `media_visible_to` and the attach policy across owner / accepted-friend / non-friend / approved-public / private fixtures: proves ownership-403 attach rejection (P2k), friends-only-not-visible-to-non-friend (P2o), public-visible-to-all (P2p), private-owner-only (P2q). | yes | Not run |

Rules for this table:

- Put each executable command in backticks in the `Command` column.
- Replace blank rows before `/scope-feature` or `/plan-feature` finishes.
- Do not leave placeholder commands in this table.
- Keep optional or manual checks out of this table unless they are safe for the
  verifier to run.

> `db:assert-media` and `test:media-rls` are concrete scripts added to
> `supabase/package.json` during `/goal` (same pattern Phase 1 used for
> `db:assert-schema` / `db:assert-seed`, which were listed at scope time and
> written during implementation). They are real commands, not placeholders.

## Manual Checks

These cannot be automated deterministically and must be surfaced by `/handoff`.

- **M-media-e2e.** With the local Supabase stack up (`supabase start`) and the
  `/media/*` functions served (`supabase functions serve`), run the full
  round-trip using a GPS-tagged JPEG fixture:
  1. `POST /media/upload-url` (authenticated) → receive signed target.
  2. `PUT` the original bytes to the signed URL.
  3. `POST /media/complete` → asset row created, `exif_stripped = true`,
     renditions recorded.
  4. `GET /media/:id` → fetch the **feed** rendition and confirm it carries no
     EXIF/GPS.
  5. As a **non-friend** viewer, request a friends-only asset → denied
     (403/empty, no signed URL).
  6. As any viewer, fetch an **approved public** asset's feed rendition from
     `media-public-renditions` → loads.
  Backs full-confidence E1/E2/E4/E6 beyond the deterministic units + SQL.
- **M-supabase-services-up.** Before running the SQL-backed verifier commands,
  start the local stack via `supabase start` and confirm services are healthy
  (carried over from Phase 1).

## Open / Blocked

Prose blockers — **not** placeholder commands in the table above.

- **B-heic-decode.** Server-side HEIC decoding in the Deno runtime is unresolved
  (see SPEC §Open questions #1). Does not block the automated gate (the GPS
  fixture is JPEG); affects only the breadth of `M-media-e2e`. PLAN resolves the
  HEIC strategy.
- **B-image-lib.** The exact isomorphic image resize/encode library + version
  for rendition byte generation is a PLAN decision (SPEC §Open questions #2).
  Does not block the automated gate (rendition *sizing* is pure arithmetic in
  `@legible/media`; rendition *byte* generation is exercised by `M-media-e2e`).
- **B-storage-parity.** Whether the installed `supabase` CLI supports signed
  upload/download URLs against the local stack determines whether `M-media-e2e`
  runs locally or against a hosted dev project (SPEC §Open questions #3).

## Evidence Log

Newest first. The verifier or `/goal` updates this with exact commands, exit
codes, and relevant output excerpts.

### Not run yet

- No verification evidence recorded yet. Scope stage only.
