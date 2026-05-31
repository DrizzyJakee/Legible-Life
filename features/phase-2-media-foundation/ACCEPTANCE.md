# ACCEPTANCE: phase-2-media-foundation

Every item is independently verifiable and gets a checkbox the `/goal` loop
ticks. Items map to project ACCEPTANCE **E1–E6**
([`../../project/ACCEPTANCE.md`](../../project/ACCEPTANCE.md)). The mapping per
item is noted in brackets. Most items are proven by automated VERIFY commands;
the three live-storage round-trip items also reference manual check
`M-media-e2e` (see [`VERIFY.md`](VERIFY.md)).

## Schema & migrations

- [ ] P2a — `media_renditions` table exists after `db:reset`: columns
  `(id, media_asset_id, rendition, bucket, object_key, width, height, byte_size,
  mime_type, created_at)`, `rendition` check ∈ {thumb,feed,detail,original},
  `unique (media_asset_id, rendition)`, and an index on `media_asset_id`.
  Confirmed by `db:assert-media`. [E6]
- [ ] P2b — All four storage buckets exist with correct `public` flags after
  `db:reset`: `media-originals-private` (false), `media-private-renditions`
  (false), `media-public-renditions` (true), `share-cards-public` (true).
  `storage.objects` policies allow an owner to insert/select/delete only their
  own originals and make `media-public-renditions` world-readable. Confirmed by
  `db:assert-media`. [E1, E4, E6]
- [ ] P2c — `media_visible_to(viewer uuid, media_asset_id uuid) returns boolean`
  exists (security definer) after `db:reset` and the `media_attachments` insert
  policy `with check` requires the referenced asset to be owned by the inserter.
  Confirmed by `db:assert-media`. [E3, E4]

## DTOs & pure media logic

- [ ] P2d — `@legible/types` + `@legible/validators` expose
  `CreateMediaUploadUrlRequest`, `MediaUploadUrlResponse`,
  `CompleteMediaUploadRequest`, `AttachMediaRequest`, and `MediaAssetPreview`.
  Schemas accept a valid fixture and reject: a non-allowlisted MIME, `byteSize`
  of 0 and `byteSize` > 15 MB, and an unknown `targetType`/`role`. Validators
  test + types typecheck pass. [E1, E5]
- [ ] P2e — `@legible/media.validateUploadRequest` accepts each allowlisted MIME
  (`image/jpeg|png|webp|heic`) at ≤ 15 MB and rejects a disallowed MIME, a
  zero-byte request, and a 15 MB + 1 request; returns the originals bucket on
  accept. Unit-tested. [E1]
- [ ] P2f — `@legible/media.generateObjectKey` produces unpredictable
  UUID-based keys that contain no user-supplied filename and an extension
  derived only from MIME; 1,000 generated keys are unique and match the expected
  shape. Unit-tested. [E1 security / §30 unpredictable keys]
- [ ] P2g — `@legible/media.stripExif` removes EXIF/GPS metadata: fed a real
  GPS-tagged JPEG fixture, the output contains no EXIF/APP1/GPS marker bytes and
  still begins with a valid image signature. Unit-tested. [E2]
- [ ] P2h — `@legible/media.planRenditions` returns thumb ≤ 256, feed ≤ 1080,
  detail ≤ 1600 max-edge targets preserving aspect ratio and never upscaling
  (a 200×100 input yields unchanged thumb dimensions). Unit-tested. [E6]

## Edge functions

- [ ] P2i — `POST /media/upload-url` returns a signed upload target only for
  authenticated callers (401 otherwise) and only for accepted MIME + `byteSize`
  ≤ 15 MB (4xx + no side effect otherwise); the returned key is unpredictable
  and the bucket is `media-originals-private`. Validation/auth/key logic is
  unit-verified; live signing is `M-media-e2e`. [E1]
- [ ] P2j — `POST /media/complete` creates a `media_assets` row owned by the
  caller, strips EXIF (sets `exif_stripped = true`), generates and records
  thumb/feed/detail (+ original) `media_renditions`, and sets
  `moderation_status = 'approved'` for public-destined assets, before the asset
  is deliverable. Strip + rendition planning are unit-verified; the live
  download→process→upload is `M-media-e2e`. [E2, E6]
- [ ] P2k — `POST /media/attachments` returns 403 and creates no row when the
  caller does not own the referenced media asset; succeeds when they do. The
  database insert policy independently rejects the cross-owner attach. Proven by
  `test:media-rls`. [E3]
- [ ] P2l — `PATCH /media/attachments/reorder` updates `sort_order`
  transactionally within one target (positions stay consistent) and
  `DELETE /media/attachments/:id` removes only the attachment (asset untouched),
  both owner-only. [E5]
- [ ] P2m — Per-role attach limits are enforced: avatar ≤ 1, cover ≤ 1, rating
  gallery ≤ 6 per target; an over-limit attach is rejected. [E5]
- [ ] P2n — `GET /media/:id` returns a public CDN URL for an approved public
  asset, a short-lived signed URL for a friends/private asset only to the owner
  or an accepted friend, and 403/empty otherwise, defaulting delivery to the
  feed rendition with the thumb as `thumbnailUrl`. Authorization delegates to
  `media_visible_to` (proven by `test:media-rls`); live URL minting is
  `M-media-e2e`. [E4, E6]

## Visibility (the headline guarantees)

- [ ] P2o — `test:media-rls` proves a media asset attached to a **friends**-only
  rating: `media_visible_to` returns true for the owner and for an accepted
  friend, and **false** for a non-friend; no public rendition exists for it. [E4]
- [ ] P2p — `test:media-rls` proves an **approved public** asset's
  thumb/feed/detail renditions are recorded and `media_visible_to` returns true
  for any viewer; the feed rendition is resolvable as the default delivery
  size. [E6]
- [ ] P2q — `test:media-rls` proves a **private** asset (not public, not
  attached to a friends target the viewer shares) is visible only to its owner —
  `media_visible_to` returns false for every non-owner. [E4]

## Regression & gates

- [ ] P2r — Repo-wide gates stay green with the new package + migrations +
  edge functions: `pnpm install --frozen-lockfile`, `pnpm run lint`,
  `pnpm run typecheck`, `pnpm exec prettier --check .`, and `pnpm run test` all
  exit 0. [A1, A5 regression]
- [ ] P2s — The Supabase edge-function workspace typechecks under its Deno
  tsconfig with the new `/media/*` functions importing `@legible/media` +
  `@legible/validators` and no `any`. [A4-style]

## Manual (surfaced by `/handoff`, not auto-ticked)

- `M-media-e2e` — On a host with the local Supabase stack up (Storage + Edge
  Functions), perform the full round-trip with a GPS-tagged JPEG: `upload-url`
  → `PUT` the bytes → `complete` → `GET /media/:id` → fetch the feed rendition,
  and confirm (a) the delivered rendition carries no EXIF/GPS, (b) a non-friend
  request for a friends-only asset is denied, (c) an approved public asset's
  feed rendition loads from the public bucket. Backs full-confidence E1/E2/E4/E6.
