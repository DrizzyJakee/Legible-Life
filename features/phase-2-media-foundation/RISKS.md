# RISKS: phase-2-media-foundation

Phase-specific risks for the media foundation vertical. Project-level risks this
phase touches: "Media pipeline becomes a quagmire," "EXIF GPS leakage,"
"Predictable storage keys," "Supabase RLS regression," and (cross-cutting into
Phase 3) "SSRF on external import."

## Risks

- **Media pipeline becomes a quagmire (scope sprawl).** — likelihood: med —
  impact: high — **mitigation:** this phase exists precisely to contain it.
  Backend-only scope (no UI), synchronous MVP processing, a single
  authorization predicate (`media_visible_to`), and pure isomorphic logic
  isolated in `@legible/media`. Mobile UI, share cards, collages, admin
  moderation, and async processing are explicitly deferred (SPEC §Non-goals).
- **EXIF / GPS leakage in delivered images.** — likelihood: med — impact: high —
  **mitigation:** `stripExif` runs before `exif_stripped` flips true; assets are
  not delivered while `exif_stripped = false`; renditions are re-encoded;
  `P2g` asserts a real GPS-tagged fixture yields zero EXIF/GPS bytes, and
  `M-media-e2e` re-checks the *delivered* rendition.
- **Predictable / guessable storage keys.** — likelihood: low — impact: high —
  **mitigation:** `generateObjectKey` uses `crypto.randomUUID()` and never the
  user filename; originals live in a private bucket; `P2f` asserts shape +
  uniqueness + no filename leakage.
- **Synchronous `/media/complete` latency at scale.** — likelihood: low (MVP) —
  impact: med — **mitigation:** acceptable at < 1k ratings/day; the
  **move-to-async trigger** is documented: if p95 `/media/complete` exceeds
  ~3 s or batch uploads stack up, move rendition generation to a queue/trigger
  worker (the schema already supports it; `exif_stripped` is the readiness
  flag). Revisit at Phase 12 performance gates.
- **Friends-only enforcement before the full friend graph (Phase 4).** —
  likelihood: med — impact: high — **mitigation:** `media_visible_to` reads
  `friendships.status = 'accepted'`, which exists from Phase 1; the SQL test
  seeds an accepted friendship + a non-friend so E4 is genuinely exercised now,
  not deferred. The project-wide RLS audit still lands in Phase 11.
- **HEIC cannot be processed server-side.** — likelihood: med — impact: med —
  **mitigation:** see SPEC §Open questions #1 — default to client transcode
  HEIC→JPEG pre-upload (Phase 3) with an accept-but-defer fallback; does not
  block the automated gate (fixtures are JPEG).
- **Local Supabase Storage parity with hosted.** — likelihood: med — impact:
  low — **mitigation:** automated verification avoids live storage entirely; if
  the local CLI lacks signed-URL support, `M-media-e2e` runs against a hosted
  dev project. Tracked as `B-storage-parity`.
- **Isomorphic-code drift between Node (Vitest) and Deno (edge).** —
  likelihood: low — impact: med — **mitigation:** `@legible/media` uses only
  APIs present in both runtimes (`crypto`, typed arrays); the Supabase
  `typecheck` compiles the edge functions importing it via the Deno import map,
  catching divergence.

## Edge cases

- Zero-byte upload, exactly 15 MB, and 15 MB + 1 (boundary on the size gate).
- Non-image or spoofed MIME (declared `image/jpeg`, bytes are not a JPEG) — the
  declared MIME is validated at `upload-url`; `complete` should sanity-check the
  magic bytes before processing.
- Completing an upload for an object key that was never uploaded, or completing
  twice for the same key (idempotency / unique `(bucket, object_key)`).
- Attaching an asset the caller does not own (E3), attaching to a target the
  caller cannot edit, and attaching beyond per-role limits (7th gallery photo,
  2nd avatar).
- Deleting an asset that still has attachments (soft-delete must hide it from
  feeds/profiles); reordering with a stale/foreign attachment id.
- Image with no EXIF at all, image with EXIF but no GPS, and PNG/WebP metadata
  variants (strip must be a no-op-safe pass, not corrupt the image).
- Asset attached to multiple targets with different visibilities (e.g. same
  photo on a public list and a private rating) — `media_visible_to` returns true
  if **any** attached target is viewable by the viewer.
- Tiny source image smaller than a rendition target — never upscale (P2h).

## Security concerns

- **Ownership.** A caller must own a media asset to attach it; enforced in the
  edge function **and** by the database insert policy (defense in depth, E3/P2k).
- **Visibility.** Friends-only/private media never served via a permanent public
  URL; signed URLs are short-lived (default 3600 s) and minted only after
  `media_visible_to` passes (E4).
- **Unpredictable keys.** No user-controlled object keys; private buckets are
  not world-readable.
- **Server-side validation only.** MIME allowlist + size cap are enforced
  server-side at `upload-url`; the client is never trusted for visibility or
  validation.
- **Secrets.** `SUPABASE_SERVICE_ROLE_KEY` is used only inside edge functions
  (rendition writes, signed-URL minting) and is never exposed as `EXPO_PUBLIC_*`
  or returned to clients.
- **SSRF (forward note).** Phase 2 uploads are direct-to-storage and do not
  fetch remote URLs, so no SSRF surface here; the external-import fetch path is
  Phase 3's concern and must validate/allowlist provider hosts there.

## Performance concerns

- Synchronous decode+resize+encode of up to a 15 MB original on the edge
  function — bounded by MVP volume; the move-to-async trigger above is the
  release valve.
- Delivery (`GET /media/:id`) should batch rendition lookups to avoid N+1 when a
  feed card needs multiple assets (Phase 5 consumes `MediaAssetPreview[]`).
- `media_visible_to` runs per delivery; it must hit the existing `friendships`
  and `media_attachments` indexes (no sequential scans) — verify with `EXPLAIN`
  during PLAN/Phase 12.

## Operational concerns

- Buckets are created via migration with `on conflict do nothing` so `db:reset`
  is idempotent and re-running migrations does not error.
- The tightened `media_attachments` insert policy is an RLS change — a future
  migration touching that table must preserve it; the Phase 11 RLS regression
  gate will lock it in.
- Orphaned originals (upload-url issued, bytes pushed, `complete` never called)
  accumulate in `media-originals-private`; a cleanup sweep is post-MVP — note
  for Phase 11/12, not a launch blocker at beta scale.
- Rollback is `supabase db reset` locally; all migrations are forward-only and
  additive, so no destructive rollback path is needed pre-production.
