# PLAN: phase-2-media-foundation

> Plan stage for Phase 2 (media foundation). Source-of-truth scope:
> [`SPEC.md`](SPEC.md), [`ACCEPTANCE.md`](ACCEPTANCE.md) (items P2a–P2s →
> project E1–E6), [`VERIFY.md`](VERIFY.md), [`RISKS.md`](RISKS.md). Approved by
> the user on 2026-05-28. `/goal` may edit only files in the Allowed Files
> table below (RULES R5).

## Strategy

Build the media backend vertical in four loosely-coupled tracks so each is
independently verifiable and the automated gate stays deterministic without a
live storage server. (1) A new isomorphic `@legible/media` package holds the
pure logic (MIME/size validation, unpredictable key generation, EXIF stripping,
rendition sizing) and is Vitest-tested — this carries the deterministic E1/E2/E6
proofs. (2) `@legible/types` + `@legible/validators` gain the §18 DTO
shapes with accept/reject tests. (3) Three forward-only migrations add the
`media_renditions` table, the four storage buckets + `storage.objects`
policies, and the single `media_visible_to()` authorization predicate + a
tightened `media_attachments` insert policy; two psql scripts
(`db-assert-media`, `test:media-rls`) prove the schema and the
ownership/visibility guarantees (E3/E4/E6). (4) A single `media` edge function
(router + handlers + shared lib) wires the contract together, importing
`@legible/media` + `@legible/validators` and delegating authorization to
`media_visible_to`; its automated gate is `tsc` typecheck only, with the live
upload round-trip captured as the `M-media-e2e` manual check. Two design
choices keep `tsc` green and tests binary-free: the Deno image
resize/encode impl sits behind an `ImageProcessor` interface in a
`tsc`-excluded file, and the EXIF fixture is a constructed JPEG carrying a
genuine Exif APP1 + GPS IFD (base64 in a `.ts` file).

## Allowed Files

`/goal` may edit only files listed here. Two brand-new directories
(`packages/media/`, `supabase/functions/media/`) are scoped as globs because
every file under them is net-new and owned by this phase; everything else is
explicit. Files marked *(optional)* may be left untouched.

| File | Why it may change | Acceptance link |
| --- | --- | --- |
| `packages/media/**` | New `@legible/media` package: `package.json`, `tsconfig.json`, `src/index.ts`, `src/constants.ts`, `src/validate.ts`, `src/object-key.ts`, `src/exif.ts`, `src/renditions.ts`, `src/__tests__/*.test.ts`, `src/__tests__/fixtures.ts` | P2e, P2f, P2g, P2h |
| `packages/types/src/media.ts` | Add DTO types (`CreateMediaUploadUrlRequest`, `MediaUploadUrlResponse`, `CompleteMediaUploadRequest`, `AttachMediaRequest`, `MediaAssetPreview`) | P2d |
| `packages/types/src/index.ts` | Re-export new DTO types if not covered by `export *` | P2d |
| `packages/validators/src/media.ts` | Add Zod schemas for the new DTOs | P2d |
| `packages/validators/src/index.ts` | Re-export new schemas if needed | P2d |
| `packages/validators/src/__tests__/schemas.test.ts` | Accept/reject tests for the new DTO schemas | P2d |
| `packages/validators/src/__tests__/fixtures.ts` | Reference + tampered fixtures for the new DTOs | P2d |
| `supabase/migrations/20260528000015_media_renditions.sql` | New `media_renditions` table + index | P2a |
| `supabase/migrations/20260528000016_storage_buckets.sql` | Four buckets + `storage.objects` RLS policies | P2b |
| `supabase/migrations/20260528000017_media_visibility.sql` | `media_visible_to()` function + tightened attach insert policy | P2c, P2k |
| `supabase/scripts/db-assert-media.sql` | Schema assertions (renditions table, buckets+flags, function, attach policy) | P2a, P2b, P2c |
| `supabase/scripts/test-media-rls.sql` | Ownership/visibility SQL proofs | P2k, P2o, P2p, P2q |
| `supabase/package.json` | Add `@legible/media` dep; add `db:assert-media` + `test:media-rls` scripts | P2k, P2o–P2q, P2s |
| `supabase/seed.sql` | *(optional)* add a demo media asset/attachment for local dev; must keep `db:assert-seed` thresholds satisfied | P2p (manual) |
| `supabase/functions/deno.json` | Add `@legible/media` import-map entry | P2s |
| `supabase/functions/tsconfig.json` | Add `exclude` for the tsc-unresolvable `media/image.ts` | P2s |
| `supabase/functions/media/**` | New `media` edge function: `index.ts` (router), `handlers.ts`, `lib.ts`, `visibility.ts`, `image.ts` (tsc-excluded `ImageProcessor` impl) | P2i, P2j, P2l, P2m, P2n, P2s |
| `pnpm-lock.yaml` | New package + its devDeps resolve into the lockfile | P2r |
| `package.json` | *(optional)* fold `db:assert-media` into the `supabase:assert` convenience script | P2r |
| `CURRENT.md` | Track active stage, turn, timestamp, activity log (R2) | All |
| `features/phase-2-media-foundation/PLAN.md` | Record approved scope updates if `/goal` finds a needed file outside this set (R5) | All |
| `features/phase-2-media-foundation/VERIFY.md` | `/goal`/verifier fill in Last-result + Evidence Log | All |
| `features/phase-2-media-foundation/NEXT_SESSION.md` | Turn status, evidence, blockers, next prompt (R3 exception) | All |

## Reused Utilities

| Utility | Used by step | Notes |
| --- | --- | --- |
| `@legible/config/tsconfig.base.json` | 1, 2–7 | New package + DTO files extend the shared strict base (`exactOptionalPropertyTypes`, `noUncheckedIndexedAccess`). |
| Root `eslint.config.mjs` (flat) | 1, 3–7 | `eslint .` in the new package resolves the root flat config by walking up — no local eslint config needed (mirrors `@legible/validators`). |
| `vitest` 1.6.0 (already in lockfile via validators) | 3–7 | New package reuses the existing Vitest version; `vitest run` auto-discovers `*.test.ts`. |
| `@legible/types` MIME/target/role constants (`MEDIA_ATTACHMENT_TARGETS`, `MEDIA_ATTACHMENT_ROLES`) | 2, 7 | Single source of truth for allowlists in both `@legible/media` and the DTO schemas. |
| Existing `media_assets` / `media_attachments` schema + owner-only baseline RLS (`…000005`, `…000014`) | 8–10 | Phase 2 only adds renditions, buckets, the visibility function, and the tightened attach policy on top. |
| `friendships` (`status='accepted'`, `requester_id`/`addressee_id`) | 10, 12 | `media_visible_to` reads accepted friendships; the SQL test seeds one. |
| `ratings` / `rankings` `visibility` + owner columns | 10, 12 | Effective target visibility/owner resolution inside `media_visible_to`. |
| Seed `auth.users` insert pattern (`supabase/seed.sql` §1) | 12 | The `test-media-rls.sql` ephemeral fixtures mirror this to satisfy the `profiles → auth.users` FK. |
| Assertion-script idiom (`do $$ … raise exception/notice $$`, `docker exec … psql … < scripts/X.sql`) | 11, 12 | `db-assert-media` / `test:media-rls` mirror `db-assert-schema` / `db-assert-seed`. |

## Steps Ordered

### Step 1 - Scaffold the `@legible/media` package

- Files: `packages/media/package.json`, `packages/media/tsconfig.json`, `packages/media/src/index.ts`, `pnpm-lock.yaml`
- Change: Create the package mirroring `@legible/validators` conventions —
  `type: module`, `main`/`types`/`exports` → `./src/index.ts`, scripts
  `lint`/`typecheck`/`test` (`vitest run`), dep `@legible/types` `workspace:*`,
  devDeps `@legible/config`/`eslint` 9.12.0/`typescript` 5.4.5/`vitest` 1.6.0;
  `tsconfig.json` extends `@legible/config/tsconfig.base.json` (Bundler/ESNext,
  `noEmit`). Run `pnpm install` (non-frozen) to register the workspace and
  update `pnpm-lock.yaml`. Use only APIs present in both Node 20 and Deno.
- Reuses: `@legible/config`, Vitest 1.6.0
- Acceptance link: P2r

### Step 2 - Add media constants

- Files: `packages/media/src/constants.ts`, `packages/media/src/index.ts`
- Change: Export `MAX_UPLOAD_BYTES` (15·1024·1024), an accepted MIME→extension
  map (jpeg/png/webp/heic), rendition max-edges `{ thumb: 256, feed: 1080,
  detail: 1600 }`, `SIGNED_URL_TTL_SECONDS = 3600`, per-role attach limits
  `{ avatar: 1, cover: 1, gallery: 6 }`, and the four bucket names. Single
  source of truth shared by the package, schemas, and edge function.
- Reuses: `@legible/types` MIME-related enums where applicable
- Acceptance link: P2e, P2h

### Step 3 - Implement + test `validateUploadRequest`

- Files: `packages/media/src/validate.ts`, `packages/media/src/__tests__/validate.test.ts`, `packages/media/src/index.ts`
- Change: `validateUploadRequest(req)` returns `{ ok: true, bucket:
  'media-originals-private' }` for an allowlisted MIME with `1 ≤ byteSize ≤ 15
  MB`, else `{ ok: false, reason }`. Tests cover each accepted MIME, a
  disallowed MIME, `byteSize` 0, and `byteSize` = 15 MB + 1.
- Reuses: `constants.ts`
- Acceptance link: P2e

### Step 4 - Implement + test `generateObjectKey`

- Files: `packages/media/src/object-key.ts`, `packages/media/src/__tests__/object-key.test.ts`, `packages/media/src/index.ts`
- Change: `generateObjectKey(ownerId, mimeType)` returns an unpredictable key
  built from `crypto.randomUUID()` with a MIME-derived extension and no
  user-supplied filename. Test: 1,000 keys are unique, match the expected
  shape, and never include a passed-in filename.
- Reuses: `constants.ts`, `crypto.randomUUID` (Node 20 + Deno)
- Acceptance link: P2f

### Step 5 - Implement + test `stripExif`

- Files: `packages/media/src/exif.ts`, `packages/media/src/__tests__/fixtures.ts`, `packages/media/src/__tests__/exif.test.ts`, `packages/media/src/index.ts`
- Change: `stripExif(bytes, mime)` removes EXIF/GPS metadata segments — JPEG
  APP1/`Exif`, WebP `EXIF` chunk, PNG `eXIf`/text chunks — returning a
  still-valid image. `fixtures.ts` exports a constructed JPEG (base64) carrying
  a genuine Exif APP1 + GPS IFD. Test asserts: input contains the GPS/Exif
  markers, output contains none, and the output still begins with the correct
  image signature. No image-decode library required (byte-segment surgery).
- Reuses: `constants.ts`
- Acceptance link: P2g

### Step 6 - Implement + test `planRenditions` and the `ImageProcessor` interface

- Files: `packages/media/src/renditions.ts`, `packages/media/src/__tests__/renditions.test.ts`, `packages/media/src/index.ts`
- Change: `planRenditions(width, height)` returns thumb/feed/detail max-edge
  targets preserving aspect ratio, never upscaling (a 200×100 input yields an
  unchanged thumb). Also declare the `ImageProcessor` type (decode/resize/encode
  contract) the edge function implements concretely. Wire all exports into
  `src/index.ts`.
- Reuses: `constants.ts`
- Acceptance link: P2h

### Step 7 - Add media DTO types, schemas, and tests

- Files: `packages/types/src/media.ts`, `packages/types/src/index.ts`, `packages/validators/src/media.ts`, `packages/validators/src/index.ts`, `packages/validators/src/__tests__/schemas.test.ts`, `packages/validators/src/__tests__/fixtures.ts`
- Change: Add the §18 DTOs as types and matching Zod schemas
  (`CreateMediaUploadUrlRequest` with MIME ∈ allowlist + `byteSize` 1‥15 MB,
  `MediaUploadUrlResponse`, `CompleteMediaUploadRequest`, `AttachMediaRequest`
  with target/role enums, `MediaAssetPreview`). Reuse the existing
  `MEDIA_ATTACHMENT_TARGETS`/`ROLES`. Add accept (valid fixture) and reject
  (bad MIME, `byteSize` 0, `byteSize` > 15 MB, unknown target/role) cases.
- Reuses: existing `@legible/types` enums, existing validators test harness
- Acceptance link: P2d

### Step 8 - Migration: `media_renditions` table

- Files: `supabase/migrations/20260528000015_media_renditions.sql`
- Change: Create `media_renditions` per SPEC (id, media_asset_id FK cascade,
  rendition check ∈ {thumb,feed,detail,original}, bucket, object_key, width,
  height, byte_size, mime_type, created_at, `unique (media_asset_id,
  rendition)`) + index on `media_asset_id`. Enable RLS owner-via-parent select
  (mirrors `ranking_items` pattern) so direct client reads are owner-scoped.
- Reuses: existing media schema
- Acceptance link: P2a

### Step 9 - Migration: storage buckets + `storage.objects` policies

- Files: `supabase/migrations/20260528000016_storage_buckets.sql`
- Change: Insert the four buckets into `storage.buckets` with `on conflict do
  nothing` and correct `public` flags (`media-originals-private` false,
  `media-private-renditions` false, `media-public-renditions` true,
  `share-cards-public` true). Add `storage.objects` policies: authenticated
  owner may insert/select/delete their own objects in
  `media-originals-private`; `media-public-renditions` is world-`select`able;
  rendition writes are service-role only.
- Reuses: Supabase `storage` schema
- Acceptance link: P2b

### Step 10 - Migration: `media_visible_to()` + tightened attach policy

- Files: `supabase/migrations/20260528000017_media_visibility.sql`
- Change: Create `media_visible_to(viewer uuid, media_asset_id uuid) returns
  boolean` `language sql`/`plpgsql` `security definer set search_path = public`.
  Logic: true if `viewer = owner`; else evaluate each attachment's effective
  target visibility+owner — `rating`→`ratings.visibility`/`user_id`,
  `ranking`→`rankings.visibility`/`user_id`, `ranking_item`→parent ranking,
  `profile`→public, `item`→public, `comment`→public (Phase 5 refines) — and
  return true if any is public+`moderation_status='approved'`, or `friends` with
  an `accepted` `friendships` row between viewer and target owner, or `private`
  and `viewer = owner`. Then `drop policy` + recreate the `media_attachments`
  insert policy whose `with check` also requires the referenced asset is owned
  by the inserter.
- Reuses: `friendships`, `ratings`, `rankings`, existing attach policy
- Acceptance link: P2c, P2k

### Step 11 - `db-assert-media.sql` + `db:assert-media` script

- Files: `supabase/scripts/db-assert-media.sql`, `supabase/package.json`
- Change: `do $$ … $$` block asserting: `media_renditions` table + index
  present; the four buckets exist in `storage.buckets` with the expected
  `public` flags; `media_visible_to` exists in `pg_proc`; the
  `media_attachments` insert policy's `with_check` text references
  `media_assets` ownership. Add `db:assert-media` to `supabase/package.json`
  using the `docker exec … psql … < scripts/db-assert-media.sql` idiom.
- Reuses: assertion-script idiom
- Acceptance link: P2a, P2b, P2c

### Step 12 - `test-media-rls.sql` + `test:media-rls` script

- Files: `supabase/scripts/test-media-rls.sql`, `supabase/package.json`
- Change: `BEGIN; … ROLLBACK;` script seeding ephemeral fixtures (auth.users +
  profiles for owner/friend/non-friend, an item, a friends-only rating, a
  public rating + public ranking, a private rating, owner-owned approved media
  assets, attachments to each target, an `accepted` friendship). A `do $$`
  block asserts the `media_visible_to` matrix: friends-only → true for
  owner+friend, false for non-friend (P2o); approved public → true for all,
  feed rendition resolvable (P2p); private → owner-only (P2q). A second block
  switches `set local role authenticated` + `set_config('request.jwt.claims',
  '{"sub":"<non-owner>"}', true)` and attempts a cross-owner attach inside an
  `exception when others` guard — pass iff the insert is rejected (P2k). Add
  `test:media-rls` to `supabase/package.json` (same docker/psql idiom).
- Reuses: seed `auth.users` pattern, `media_visible_to`, tightened policy
- Acceptance link: P2k, P2o, P2p, P2q

### Step 13 - `media` edge function

- Files: `supabase/functions/deno.json`, `supabase/functions/tsconfig.json`, `supabase/functions/media/index.ts`, `supabase/functions/media/handlers.ts`, `supabase/functions/media/lib.ts`, `supabase/functions/media/visibility.ts`, `supabase/functions/media/image.ts`
- Change: Add `@legible/media` to the `deno.json` import map. `lib.ts`:
  user/service Supabase clients, JWT auth extraction (401 when absent), JSON +
  error response helpers. `visibility.ts`: RPC wrapper calling
  `media_visible_to`. `handlers.ts`: `upload-url` (auth + `validateUploadRequest`
  + `generateObjectKey` + signed upload URL into originals), `complete` (insert
  `media_assets`, `stripExif`, generate+store renditions via `ImageProcessor`,
  insert `media_renditions`, set `moderation_status`/`exif_stripped`), `get`
  (delegate to `media_visible_to` → public CDN / signed URL / 403, feed
  rendition default), `attachments` POST (ownership-403 + per-role limits) /
  reorder (transactional `sort_order`) / DELETE (owner only). `index.ts`:
  `Deno.serve` router. `image.ts`: concrete Deno `ImageProcessor`; add it to
  `functions/tsconfig.json` `exclude` so `tsc` stays green (exercised only by
  `M-media-e2e`). Add `@legible/media` to `supabase/package.json` deps so `tsc`
  resolves the import.
- Reuses: `@legible/media`, `@legible/validators`, `media_visible_to`
- Acceptance link: P2i, P2j, P2l, P2m, P2n, P2s

### Step 14 - Bookkeeping + final sweep

- Files: `features/phase-2-media-foundation/VERIFY.md`, `features/phase-2-media-foundation/NEXT_SESSION.md`, `CURRENT.md`, `package.json` *(optional)*
- Change: Each `/goal` turn, update `NEXT_SESSION.md` (turn/status/evidence/
  blockers) and `CURRENT.md` (R2), and record verifier evidence in
  `VERIFY.md`. Optionally fold `db:assert-media` into the root `supabase:assert`
  convenience script. Run the full verification sequence below.
- Reuses: n/a
- Acceptance link: All

## Test Plan

| Test file or command | Coverage | Acceptance link |
| --- | --- | --- |
| `packages/media/src/__tests__/validate.test.ts` | MIME allowlist + size gate | P2e |
| `packages/media/src/__tests__/object-key.test.ts` | Unpredictable, filename-free, unique keys | P2f |
| `packages/media/src/__tests__/exif.test.ts` | EXIF/GPS stripped from a genuine-Exif JPEG fixture | P2g |
| `packages/media/src/__tests__/renditions.test.ts` | thumb/feed/detail sizing, no upscale | P2h |
| `packages/validators/src/__tests__/schemas.test.ts` | DTO accept/reject (bad MIME, size 0/>15 MB, bad enum) | P2d |
| `pnpm --filter supabase run db:assert-media` | Renditions table, buckets+flags, `media_visible_to`, attach policy | P2a, P2b, P2c |
| `pnpm --filter supabase run test:media-rls` | Ownership-403 attach + friends/public/private visibility matrix | P2k, P2o, P2p, P2q |
| `pnpm --filter supabase run typecheck` | Edge functions typecheck importing `@legible/media`+validators | P2i, P2j, P2l, P2m, P2n, P2s |
| `pnpm run lint` / `typecheck` / `test` / `pnpm exec prettier --check .` / `pnpm install --frozen-lockfile` | Repo-wide regression gates | P2r |
| Manual `M-media-e2e` (see VERIFY) | Live upload→strip→deliver round-trip | E1/E2/E4/E6 (full confidence) |

## Verification Sequence

Run in this order during `/goal` (mirrors the required commands in
[`VERIFY.md`](VERIFY.md); ensure the local Supabase stack is up before the
SQL-backed steps):

1. `pnpm install --frozen-lockfile`
2. `pnpm -r list --depth -1`
3. `pnpm run lint`
4. `pnpm run typecheck`
5. `pnpm exec prettier --check .`
6. `pnpm run test`
7. `pnpm --filter @legible/media run test`
8. `pnpm --filter @legible/validators run test`
9. `pnpm --filter @legible/types run typecheck`
10. `pnpm --filter supabase run typecheck`
11. `pnpm --filter supabase run db:reset`
12. `pnpm --filter supabase run db:assert-media`
13. `pnpm --filter supabase run test:media-rls`

## Rollback Plan

- All four code tracks are additive. The new package, DTO additions, and edge
  function are net-new files; reverting is deleting them + their lockfile
  entries.
- Migrations are forward-only and idempotent (buckets use `on conflict do
  nothing`; the attach-policy change is a `drop policy` + recreate). Local
  rollback is `supabase db reset`. Nothing is in production, so there is no
  destructive-rollback path to manage.
- If the RLS-direct attach test (Step 12, `set role` mechanism) proves too
  fiddly against the local stack, fall back to the schema-level proof in
  `db-assert-media` (attach policy `with_check` references asset ownership) as
  the P2k floor and record the functional check under `M-media-e2e`; note the
  change back into this PLAN before relying on it (R5).

## Deferred Work

- Mobile photo-upload UI + client state machine (Phase 3 / 4 / 7).
- Rendition byte generation is exercised only by `M-media-e2e` in this phase
  (the `ImageProcessor` impl is `tsc`-excluded); a Node-side image-lib unit
  test could be added later if a CI image runtime is provisioned.
- HEIC server-side decode strategy (SPEC §Open questions #1) — confirm the
  client-transcode-pre-upload assumption when Phase 3's rating UI lands.
- Generated share cards, list-collage covers, admin moderation, async
  processing, project-wide RLS audit — later phases per SPEC §Non-goals.
