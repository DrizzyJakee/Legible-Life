# SPEC: phase-2-media-foundation

> Phase 2 of the Legible Life roadmap. Source-of-truth design lives in
> [`../../project/SPEC.md`](../../project/SPEC.md),
> [`../../project/ACCEPTANCE.md`](../../project/ACCEPTANCE.md) (items **E1–E6**),
> [`../../ROADMAP.md`](../../ROADMAP.md) (Phase 2 detail), and
> [`../../legible_life_agentic_context_v1_1.md`](../../legible_life_agentic_context_v1_1.md)
> §10 (media DDL), §18 (media DTOs), and §30 (Photo and Media Upload
> Architecture). Where this phase doc conflicts with the project docs, the
> project docs win and this phase doc must be amended.

## Problem

Phase 1 landed the `media_assets` and `media_attachments` **table schema**
plus a conservative owner-only baseline RLS, but no behavior: there is no way
to upload a photo, no EXIF stripping, no renditions, no polymorphic attach
flow, and no visibility-aware delivery. Photos are an MVP requirement from day
one (rating posts, list covers, avatars), so every later product phase that
shows an image — Phase 3 rate-and-post, Phase 4 avatars, Phase 5 feed cards,
Phase 7 list covers, Phase 8 profile — depends on a stable media surface
existing first.

This phase implements the **entire media pipeline as a self-contained backend
vertical**: a direct-to-storage upload flow (`/media/upload-url` →
`/media/complete`), synchronous EXIF stripping and rendition generation,
polymorphic attach/reorder/delete, ownership-403 enforcement, and
visibility-aware delivery (public CDN for approved public assets, short-lived
signed URLs for friends-only/private). Building it in isolation, with a single
authorization predicate and pure isomorphic logic, is the explicit mitigation
for the project RISK "Media pipeline becomes a quagmire."

## Goals

- A new user (well, any authenticated caller) can complete the full
  direct-to-storage upload contract: `POST /media/upload-url` returns a
  short-lived signed upload target only for authenticated callers and only for
  accepted MIME types (`image/jpeg`, `image/png`, `image/webp`, `image/heic`)
  with `byteSize` ≤ 15 MB; `POST /media/complete` creates a `media_assets` row
  owned by the caller, strips EXIF (especially GPS), generates the
  thumb/feed/detail renditions, and sets `exif_stripped = true` before the
  asset is deliverable.
- The four storage buckets exist with correct visibility flags:
  `media-originals-private` (private), `media-private-renditions` (private),
  `media-public-renditions` (public), `share-cards-public` (public). Object
  keys are unpredictable UUIDs, never user-supplied filenames.
- Polymorphic attach works through one set of endpoints for every role:
  avatars (1 image), list covers (≤ 1), and rating posts (≤ 6 photos) all flow
  through `POST /media/attachments` / `PATCH /media/attachments/reorder` /
  `DELETE /media/attachments/:id`. A caller cannot attach a media asset they do
  not own (server returns 403 and no `media_attachments` row is created), and
  the database insert policy independently blocks cross-owner attaches.
- Delivery is visibility-aware and enforced server-side: `GET /media/:id`
  returns a public CDN URL for an **approved public** asset, a short-lived
  signed URL for a friends-only/private asset only when the viewer is the owner
  or an accepted friend of the target owner, and 403/empty otherwise. The
  authorization decision is centralized in a single Postgres function
  `media_visible_to(viewer, media_asset_id)` that both RLS-adjacent SQL tests
  and the edge functions call.
- Renditions thumb (≤ 256 px) / feed (≤ 1080 px) / detail (≤ 1600 px) are
  recorded for any approved public asset and the **feed** rendition is the
  default delivery size; `original` is retained privately.
- The pure, runtime-agnostic media logic (MIME/size validation, unpredictable
  key generation, EXIF stripping, rendition sizing) lives in a new
  `@legible/media` package, imported by both the Deno edge functions and the
  Vitest test suite, so the headline behaviors are verified deterministically
  by the existing toolchain without a live storage server.

## Non-goals

This phase ships the backend media vertical only. Explicitly out of scope here
(and the phase that owns each):

- **Mobile photo-upload UI** — `MediaPicker`, preview grid, upload-progress
  tiles, the `idle → selected → compressing → … → attached/failed` client state
  machine, `expo-image-picker` / `expo-image-manipulator` integration. The
  rating photo flow that consumes this pipeline lands in **Phase 3**; avatar
  upload UI in **Phase 4**; list-cover picker in **Phase 7**. (UI-scope
  decision confirmed at scope time — see §Decisions locked.)
- **Rating / ranking / profile rows that the media attaches to** beyond what
  already exists. `profiles` and `ratings`/`rankings` tables exist from Phase 1
  and the seed; the rate-and-post flow itself is **Phase 3**, profile edit
  **Phase 4**, lists **Phase 7**.
- **Generated share cards.** The `share-cards-public` bucket is *created* here
  so later phases are additive, but share-card rendering/generation is post-MVP
  (agentic context §29) and not built in Phase 2.
- **Generated list-collage covers.** The collage fallback for a coverless list
  (ACCEPTANCE H6) is **Phase 7**.
- **Full friend-aware RLS audit + CI regression gate** across every visibility
  surface — that is **Phase 11**. Phase 2 enforces friends-only media delivery
  via `media_visible_to` and a focused SQL test, not the project-wide audit.
- **Admin moderation tooling** (hide/reject media asset, reported-media queue).
  The `moderation_status` column exists and public assets pass-through to
  `approved`; the admin route that flips it lands in **Phase 11**.
- **Automated content moderation** (nudity/violence detection, hash matching),
  per-user rate limits, virus scanning — post-MVP (agentic context §30 "Later").
- **Video, multi-resolution HLS, animated formats, filters, albums** — post-MVP.
- **Observability SDKs.** No Sentry/PostHog SDK calls; edge functions use
  structured `console.*` logging until Phase 12 (per project rescope).

## User stories

- As **the build agent**, I need a stable `/media/*` surface with typed DTOs so
  Phase 3's rate-and-post flow can attach 0–6 photos to a rating without
  re-deriving the upload contract.
- As **an authenticated user (via a later phase's UI)**, I want to request an
  upload URL, push my photo straight to storage, and complete the upload so a
  processed, EXIF-stripped asset with renditions exists and can be attached.
- As **a user**, I want my friends-only rating's photos to be invisible to
  people who are not my accepted friends, enforced on the server, so private
  moments do not leak.
- As **a security reviewer**, I need a single, testable authorization predicate
  for "can this viewer see this media asset?" so visibility is not re-implemented
  inconsistently across endpoints.
- As **the developer (Jake)**, I need the headline guarantees (EXIF GPS
  stripped, ownership-403, friends-only-not-leaked) proven by automated tests
  the verifier can run deterministically, plus one documented manual end-to-end
  upload check.

## Data model

Phase 1 already created `media_assets` and `media_attachments`
([`supabase/migrations/20260528000005_media.sql`](../../supabase/migrations/20260528000005_media.sql))
and the owner-only baseline RLS
([`...000014_baseline_rls.sql`](../../supabase/migrations/20260528000014_baseline_rls.sql)).
Phase 2 adds the following **forward-only** migrations.

### New table: `media_renditions`

Per agentic context §30 ("Optional `media_renditions` table … use this table
if transformations are pre-generated"). Because we generate renditions
synchronously and store them as real objects, this table is the
source-of-truth for rendition object keys.

- `id uuid pk default gen_random_uuid()`
- `media_asset_id uuid not null references media_assets(id) on delete cascade`
- `rendition text not null check (rendition in ('thumb','feed','detail','original'))`
- `bucket text not null`
- `object_key text not null`
- `width integer`, `height integer`, `byte_size integer`
- `mime_type text not null`
- `created_at timestamptz not null default now()`
- `unique (media_asset_id, rendition)`
- index on `media_asset_id`.

### Storage buckets (created in a migration via `storage.buckets`)

| Bucket | `public` | Holds |
| --- | --- | --- |
| `media-originals-private` | `false` | EXIF-stripped originals; never publicly served |
| `media-private-renditions` | `false` | renditions for private/friends assets; signed-URL only |
| `media-public-renditions` | `true` | renditions for approved public assets; CDN-served |
| `share-cards-public` | `true` | reserved for Phase-later share cards (created, unused) |

Storage-object RLS on `storage.objects`:

- Authenticated owner may `insert` into `media-originals-private` under a key
  prefixed by their own UUID; may `select`/`delete` only their own objects.
- Rendition buckets are written by the **service role** only (edge function);
  `media-public-renditions` is world-`select`able (public bucket), the private
  rendition bucket is not.

### New function: `media_visible_to(viewer uuid, media_asset_id uuid) → boolean`

`security definer`, the single authorization predicate. Returns true when:

- `viewer` is the asset `owner_id`; **or**
- the asset is attached to at least one **public** target and
  `moderation_status = 'approved'`; **or**
- the asset is attached to a **friends**-visibility target whose owner has an
  `accepted` `friendships` row with `viewer`.

Returns false for private targets the viewer does not own, unattached assets
the viewer does not own, and `rejected`/`flagged` assets for non-owners. The
edge functions call this before issuing any URL; the SQL tests call it directly
with owner / friend / non-friend / public fixtures.

> Phase 1's baseline RLS only enables friend-graph reads in Phase 4. The
> `friendships` table exists from Phase 1, so `media_visible_to` can read
> `status = 'accepted'` rows today; the Phase 2 SQL test seeds an accepted
> friendship plus a non-friend to exercise the branch.

### Tightened `media_attachments` insert policy

Extend the Phase-1 owner-only insert policy so the `with check` clause also
requires the referenced asset to be owned by the inserter:

```sql
with check (
  owner_id = (select auth.uid())
  and exists (
    select 1 from media_assets a
    where a.id = media_asset_id and a.owner_id = (select auth.uid())
  )
)
```

This makes ownership-403 (E3) enforceable at the database layer and testable
via psql with two different `auth.uid()` contexts, independent of the edge
function check.

### `media_assets` usage (no schema change)

- `moderation_status`: public-destined assets are set to `approved` on
  `/media/complete` (pass-through MVP posture); private/friends default
  `approved` too (delivery is gated by `media_visible_to`, not moderation, for
  non-public targets). Admins flip to `flagged`/`rejected` in Phase 11.
- `exif_stripped`: `false` until the synchronous strip+rendition step in
  `/media/complete` succeeds, then `true`. Assets are not delivered while
  `false`.
- `object_key`: unpredictable, generated server-side (UUID), never the
  user-supplied `original_filename`.

### MVP limits (enforced server-side)

`Max original upload 15 MB · accepted MIME {jpeg,png,webp,heic} · thumb 256 /
feed 1080 / detail 1600 max-edge · avatar role ≤ 1 per target · cover role ≤ 1
per target · gallery role ≤ 6 per target`.

## Interface

### Edge functions (Supabase Deno runtime, under `supabase/functions/`)

All request/response bodies are Zod-validated via `@legible/validators`; all
behavioral logic is delegated to `@legible/media`; all authorization to
`media_visible_to`. Bodies and shapes follow agentic context §18.

| Method + path | Behavior |
| --- | --- |
| `POST /media/upload-url` | Auth required (401 otherwise). Validate `CreateMediaUploadUrlRequest` (MIME ∈ allowlist, `byteSize` 1‥15 MB). Generate an unpredictable object key. Create a short-lived signed upload URL into `media-originals-private`. Return `{ bucket, objectKey, signedUrl, token, expiresAt }`. Reject bad MIME / oversize with 4xx and no side effects. |
| `POST /media/complete` | Auth required. Validate `CompleteMediaUploadRequest`. Insert a `media_assets` row owned by the caller. Download the original, strip EXIF, generate thumb/feed/detail renditions + retained `original`, upload renditions to the public or private rendition bucket per intended visibility, insert `media_renditions` rows, set `moderation_status` (public→`approved`), set `exif_stripped = true`. Return the `MediaAsset` + rendition summary. |
| `GET /media/:id` | Auth required. Resolve `media_visible_to(viewer, id)`. If visible & public→approved, return public CDN URL(s); if visible & private/friends, return short-lived signed URL(s) from `media-private-renditions`; else 403. Default delivered size is the **feed** rendition; `thumbnailUrl` = thumb. |
| `DELETE /media/:id` | Auth required; owner only (else 403). Soft-delete (`deleted_at`) the asset; its attachments stop appearing. |
| `POST /media/attachments` | Auth required. Validate `AttachMediaRequest`. **Caller must own the referenced media asset** (else 403, no row). Enforce per-role count limits (avatar 1 / cover 1 / gallery 6). Insert `media_attachments` row owned by caller. |
| `PATCH /media/attachments/reorder` | Auth required; owner only. Transactionally update `sort_order` for the listed attachment ids within one target; positions remain consistent. |
| `DELETE /media/attachments/:id` | Auth required; owner only (else 403). Remove the attachment row (asset itself is untouched). |

### DTOs (`@legible/types` + `@legible/validators`, following §18)

- `CreateMediaUploadUrlRequest` — `{ filename: string; mimeType: 'image/jpeg' | 'image/png' | 'image/webp' | 'image/heic'; byteSize: number (1‥15·1024·1024); intendedTargetType?: MediaAttachmentTarget }`.
- `MediaUploadUrlResponse` — `{ bucket: string; objectKey: string; signedUrl: string; token?: string; expiresAt: string }`.
- `CompleteMediaUploadRequest` — `{ bucket: string; objectKey: string; originalFilename?: string; mimeType: string; byteSize: number; width?: number; height?: number; blurhash?: string; altText?: string; intendedVisibility?: Visibility }`.
- `AttachMediaRequest` — `{ mediaAssetId: string; targetType: MediaAttachmentTarget; targetId: string; role: MediaAttachmentRole; sortOrder?: number }`.
- `MediaAssetPreview` — `{ id; url; thumbnailUrl?; width?; height?; blurhash?; altText? }` (consumed by Phase 5 feed).

`MediaAttachmentTarget` and `MediaAttachmentRole` enums already exist in
`@legible/types` (Phase 1); reuse them. New schemas accept a valid fixture and
reject tampered fixtures (bad MIME, `byteSize` = 0 or > 15 MB, unknown
target/role).

### `@legible/media` package (new, runtime-agnostic)

Pure functions importable by both Deno edge functions and Node/Vitest:

- `validateUploadRequest(req) → { ok: true; bucket } | { ok: false; reason }` —
  MIME allowlist + size ≤ 15 MB; returns target originals bucket.
- `generateObjectKey(ownerId, mimeType) → string` — `crypto.randomUUID()`-based,
  no user filename, includes an extension derived from MIME only.
- `stripExif(bytes: Uint8Array, mime: string) → Uint8Array` — removes EXIF/GPS
  metadata (JPEG APP1/Exif segment; WebP `EXIF` chunk; PNG `eXIf`/text chunks),
  returns a still-valid image; the output is asserted to contain no EXIF/GPS
  markers.
- `planRenditions(width, height) → { thumb; feed; detail }` — max-edge targets
  (256 / 1080 / 1600) preserving aspect ratio, never upscaling.

Uses only APIs available in both Node 20 and Deno (`crypto`, typed arrays,
`Uint8Array`). The image **decode/resize/encode** for rendition *bytes* and the
storage **I/O** live in the edge function (exercised by the manual e2e check),
not in the pure package — keeping `@legible/media` deterministically testable.

### CLI / scripts touched

- `supabase/package.json`: add `db:assert-media` (asserts `media_renditions`
  table, 4 buckets with correct `public` flags, `media_visible_to` function,
  tightened attach policy) and `test:media-rls` (psql SQL test for E3/E4/E6
  predicates). Existing `db:reset` / `typecheck` cover the new migrations and
  edge-function typechecking.
- Root + `@legible/media`: standard `test` / `typecheck` / `lint` scripts so
  repo-wide `pnpm -r` gates pick the package up.

## Dependencies

### Tooling / runtime (unchanged from Phase 1)

- pnpm 9.x, Node 20 LTS, `supabase` CLI + Docker for the local stack.
- Deno runtime bundled with the Supabase CLI for `functions` typecheck/serve.

### New libraries

- An **isomorphic image decode/resize/encode** library usable in the Deno edge
  runtime for rendition generation (candidates: ImageScript, `@jsquash/*`
  WASM, or a Sharp-WASM build). **Exact lib + version is a PLAN decision** — see
  §Open questions. The pure `@legible/media` package itself needs **no** image
  library (EXIF strip is byte-segment manipulation; sizing is arithmetic).
- `zod` ^3 (already present) for the new DTO schemas.

### Services

- **Supabase** local stack (Storage + Postgres + Edge Functions) for the manual
  end-to-end check. Automated verification does **not** require a live storage
  server (units + RLS SQL only).

### Env vars (already defined in Phase 1 `.env.example`)

- `SUPABASE_SERVICE_ROLE_KEY` (server-only; used by `/media/complete` to write
  renditions and by delivery to mint signed URLs). Never `EXPO_PUBLIC_*`.
- `EXPO_PUBLIC_SUPABASE_URL`, `EXPO_PUBLIC_SUPABASE_ANON_KEY` for the auth
  context. No new secrets introduced by Phase 2.

## Observability

- **Logs.** Edge functions emit structured `console.*` JSON (request id, route,
  outcome, asset id, never the image bytes or signed URL). Sentry breadcrumbs
  wired in Phase 12.
- **Metrics.** No PostHog events are owned by Phase 2 (media is plumbing;
  `rating_created` etc. fire from Phase 3+). No event stub calls added here.
- **Alerts.** None in Phase 2.

## Deployment

- **Feature flag.** None — this is foundational plumbing with no user-facing
  surface to gate.
- **Migration.** Yes — `media_renditions` table, storage buckets +
  `storage.objects` policies, `media_visible_to` function, tightened
  `media_attachments` insert policy. All forward-only SQL under
  `supabase/migrations/`. Local rollback = `supabase db reset`.
- **Rollback plan.** Nothing is in production. Schema additions are additive;
  bucket creation is idempotent (guard with `on conflict do nothing`). A later
  phase needing to change a Phase-2 object writes a new forward-only migration.

## Out of scope / future work

- Mobile photo-upload UI and the client upload state machine (Phase 3 / 4 / 7).
- Generated share cards (post-MVP) and list-collage covers (Phase 7).
- Admin media moderation route + reported-media queue (Phase 11).
- Automated content moderation, virus scan, per-user upload rate limits
  (post-MVP).
- Project-wide RLS audit + CI regression gate (Phase 11).
- Async/queue-based processing if volume outgrows synchronous `/media/complete`
  (documented trigger in RISKS).

## Decisions locked at /scope-feature

User-confirmed during the scope interview (2026-05-28):

1. **EXIF stripping + rendition generation run synchronously inside
   `/media/complete`.** The function strips EXIF and generates/stores the
   thumb/feed/detail renditions (and retains the `original`) before responding,
   setting `exif_stripped = true`. Renditions are real stored objects recorded
   in a new `media_renditions` table. Chosen over on-the-fly transforms (weaker
   EXIF guarantee + local-test parity) and async workers (unnecessary at
   < 1k ratings/day). Move-to-async trigger documented in RISKS.
2. **Verification is deterministic units + RLS SQL automated; the full live
   upload round-trip is a documented manual check.** Pure logic
   (MIME/size validation, unpredictable key generation, EXIF strip on a real
   GPS-tagged fixture, rendition sizing) lives in `@legible/media` and is
   Vitest-tested; ownership-403, friends-only-not-leaked, and public-visible
   are proven by a psql SQL test against `media_visible_to` and the tightened
   attach policy. The live `upload-url → PUT bytes → complete → fetch rendition`
   round-trip is `M-media-e2e`, surfaced at `/handoff` (mirrors Phase 1's
   `M-iOS-sim-boot` pattern).
3. **Phase 2 is the backend media vertical only.** No mobile photo-upload UI;
   the rating photo flow that consumes this pipeline is Phase 3.
4. **Public-destined assets auto-approve (`moderation_status = 'approved'`) on
   `/media/complete`** so renditions/CDN delivery work immediately, matching the
   MVP "hide only if reported" posture. Admin flag/reject/hide lands in Phase 11.
5. **A single Postgres function `media_visible_to(viewer, media_asset_id)` is
   the one authorization predicate** for media delivery; both the SQL tests and
   the edge functions call it. Avoids re-implementing visibility per endpoint.
6. **Pure, isomorphic media logic lives in a new `@legible/media` package** so
   the headline behaviors are verified by the existing Vitest toolchain (no new
   Deno test runner dependency for the automated gate).

## Open questions / blockers

These are unknowns recorded in prose for `/plan-feature` to resolve or for
`/goal` to surface — **not** placeholders in any executable area.

1. **HEIC server-side decoding.** iOS commonly produces HEIC, which E1 accepts
   at upload, but Deno image libraries rarely decode HEIC. PLAN must pick one
   of: (a) the mobile client transcodes HEIC→JPEG before upload (Phase 3 UI
   responsibility) and Phase 2 accepts HEIC at `upload-url` but processes
   JPEG/PNG/WebP; (b) a WASM HEIC decoder in the edge function; (c) accept HEIC,
   store the original, defer rendition generation with a clear error. Default
   assumption for scope: (a) + (c) fallback.
2. **Image resize/encode library for renditions.** PLAN selects the exact
   isomorphic library + version (ImageScript / `@jsquash/*` / Sharp-WASM) that
   runs in the Deno edge runtime and pins it. The pure `@legible/media` package
   needs none.
3. **Local Supabase Storage parity.** Confirm the installed `supabase` CLI
   version supports `createSignedUploadUrl` and signed download URLs against the
   local stack. If it does not, `M-media-e2e` runs against a hosted dev project
   instead; the automated units + RLS SQL remain unaffected.
4. **Signed-URL TTL.** Default to 3600 s for private/friends renditions; PLAN
   confirms and centralizes the constant.
5. **`media_visible_to` and the `friendships` shape.** Confirm the Phase-1
   `friendships` columns/status values (`accepted`) the function reads, and seed
   an accepted-friendship + non-friend fixture for the SQL test.
