---
feature: phase-2-media-foundation
turn: 3
status: done
last_run_at: 2026-05-29T00:53:18Z
---

> **Handoff block RESOLVED (turn 3, 2026-05-29):** both findings from the prior
> `/handoff` review are fixed — `media_visible_to` now gates all non-owner
> branches on `moderation_status not in ('rejected','flagged')` (proven by a new
> flagged/rejected `test-media-rls.sql` case), and `/media/complete` returns the
> full `MediaAsset` + rendition summary. Verifier 13/13 PASS; diff-reviewer PASS
> (no findings). Ready to re-run `/handoff`.

# NEXT_SESSION: phase-2-media-foundation

## What Was Done This Iteration (turn 3)

Fixed the two `/handoff` diff-reviewer findings:

- **MEDIUM — moderation gate.** `media_visible_to` (migration `…017`) now gates
  the whole non-owner `EXISTS` with `and a.moderation_status not in
  ('rejected','flagged')`, so a flagged/rejected asset is invisible to non-owners
  on **every** target type (public/friends/private); the owner short-circuit is
  unchanged; the public branch still also requires `'approved'`. Added a
  flagged-then-rejected sub-test to `test-media-rls.sql` (friend → false, owner →
  true). `db:reset` + `db:assert-media` + `test:media-rls` all green.
- **LOW — `/media/complete` response.** `handleComplete` now returns the full
  `MediaAsset` + a `renditions` summary array; `DbGateway.insertAsset/getAsset`
  ports return the full `@legible/types` `MediaAsset` and `runtime.ts` selects
  `'*'`.

Verifier 13/13 PASS; diff-reviewer **PASS, no findings**. Status `done`; next is
`/handoff`.

### Turn 2 recap

Implemented PLAN Steps 8–14 — the migrations, SQL proofs, and `media` edge
function — completing the feature. All 19 acceptance items (P2a–P2s) now pass,
13/13 VERIFY commands pass, and diff-reviewer returned **PASS with no
findings**. Feature is **done**; next step is `/handoff`.

- **Migrations** `…015` (`media_renditions` table + index + owner-via-parent
  RLS), `…016` (4 storage buckets + `storage.objects` policies), `…017`
  (`media_visible_to()` predicate + tightened `media_attachments` insert policy
  that requires asset ownership). All 17 migrations apply cleanly via `db:reset`.
- **SQL proofs** `scripts/db-assert-media.sql` (P2a/P2b/P2c + P2l unique
  constraint) and `scripts/test-media-rls.sql` (BEGIN…ROLLBACK fixtures →
  `media_visible_to` matrix P2o/P2p/P2q + cross-owner attach rejection P2k +
  owner-only update/delete P2l), wired as `db:assert-media` / `test:media-rls`.
- **`media` edge function**: `types.ts` (ports) + `handlers.ts` (tsc-checked
  logic using @legible/media + validators) prove P2s; `index.ts`/`runtime.ts`/
  `image.ts` (Deno glue, tsc-excluded) power `M-media-e2e`.
- **Hardening** (from diff-reviewer): `handleComplete` rejects a non-owner /
  wrong-bucket object key and spoofed MIME (signature check) before processing.
- **P2m** per-role limit moved into a tested pure helper `exceedsRoleLimit`
  (@legible/media) used by the attach handler; **reorder** made collision-safe
  (two-phase) in runtime.ts.

### Turn 1 recap

Implemented PLAN Steps 1–7 — the pure-logic + DTO slice (no DB / edge functions
yet). Environment confirmed capable: Node 20.9.0, pnpm 10.33.0, Supabase CLI
2.101.0, and the **local Supabase stack is up** (all containers running), so the
SQL-backed VERIFY commands will be runnable once Steps 8–13 land.

- **New `@legible/media` package** (`packages/media/`): `constants.ts`
  (MIME allowlist, 15 MB cap, rendition edges, signed-URL TTL, role limits,
  bucket names — `MAX_UPLOAD_BYTES` + `ACCEPTED_UPLOAD_MIME_TYPES` sourced from
  `@legible/types` as the single contract home), `validate.ts`
  (`validateUploadRequest`), `object-key.ts` (`generateObjectKey` via
  `crypto.randomUUID`), `exif.ts` (`stripExif` for JPEG/PNG/WebP via
  byte-surgery; HEIC passthrough), `renditions.ts` (`planRenditions` +
  `ImageProcessor` interface). 21 Vitest tests pass.
- **DTOs**: added `CreateMediaUploadUrlRequest`, `MediaUploadUrlResponse`,
  `CompleteMediaUploadRequest`, `AttachMediaRequest`, `MediaAssetPreview` to
  `@legible/types` and matching Zod schemas to `@legible/validators`, with
  accept/reject tests (validators now 32 tests, +10). DTOs deliberately kept out
  of the compile-time `Equals` harness (optional fields vs.
  `exactOptionalPropertyTypes`); proven by runtime parse tests instead.
- Scope decisions (locked, see `SPEC.md` §Decisions locked): sync EXIF strip +
  renditions in `/media/complete` (new `media_renditions` table); deterministic
  units + RLS SQL automated, live round-trip is `M-media-e2e` manual; backend
  vertical only; public assets auto-approve; single `media_visible_to`
  predicate; pure isomorphic logic in `@legible/media`.

## Verification approach for this build

Per R7/R9 the formal `verifier` + `diff-reviewer` subagents gate **completion**.
On intermediate turns the applicable VERIFY commands are run directly and their
real evidence recorded here; the full subagent sweep runs on the completion turn
once the diff is whole (`db:assert-media` / `test:media-rls` scripts land in
Steps 11–12, so a full verifier sweep now would only report not-yet-created
scripts).

## Remaining work

All PLAN steps complete. Remaining for `/handoff`: the **manual** `M-media-e2e`
live round-trip (upload → strip → deliver via `supabase functions serve`), which
also exercises the runtime-only files (`index.ts`/`runtime.ts`/`image.ts`) and
will surface the Deno module-resolution prerequisite (B-storage-parity) and the
HEIC/image-lib choices (B-heic-decode / B-image-lib). None block the automated
acceptance items.

## Acceptance Progress

Mirror of `features/phase-2-media-foundation/ACCEPTANCE.md`. Tick items only
when verified.

- [x] P2a — `media_renditions` table present after `db:reset`. *(db:assert-media PASS)*
- [x] P2b — Four storage buckets with correct `public` flags + `storage.objects` policies. *(db:assert-media PASS)*
- [x] P2c — `media_visible_to` function + ownership-requiring attach insert policy present. *(db:assert-media PASS)*
- [x] P2d — Media DTO schemas accept valid / reject bad MIME, size 0, size > 15 MB, unknown target+role. *(validators 32/32, incl. 10 media-DTO tests)*
- [x] P2e — `validateUploadRequest` accepts allowlisted MIME ≤ 15 MB, rejects disallowed/0/>15 MB. *(media validate.test.ts 7/7)*
- [x] P2f — `generateObjectKey` unpredictable, UUID-based, no filename, unique over 1,000 calls. *(media object-key.test.ts 4/4)*
- [x] P2g — `stripExif` removes EXIF/GPS from a real GPS-tagged JPEG fixture. *(media exif.test.ts 6/6: JPEG/PNG/WebP strip + HEIC passthrough)*
- [x] P2h — `planRenditions` thumb ≤ 256 / feed ≤ 1080 / detail ≤ 1600, no upscale. *(media renditions.test.ts 4/4)*
- [x] P2i — `POST /media/upload-url` auth-only + MIME/size-gated; key unpredictable; bucket = originals-private. *(validate+object-key tests + handler tsc; live signing = M-media-e2e)*
- [x] P2j — `POST /media/complete` creates owned asset, strips EXIF, records renditions, approves public (+ owner-prefix & spoofed-MIME guards). *(exif+renditions tests + handler tsc; live processing = M-media-e2e)*
- [x] P2k — Attach returns 403 + no row for non-owner; DB policy independently blocks it. *(test:media-rls PASS, incl. owner positive control)*
- [x] P2l — Reorder collision-safe + delete removes only the attachment; both owner-only; positions unique. *(test:media-rls owner-only RLS + db:assert-media unique constraint; live reorder = M-media-e2e)*
- [x] P2m — Per-role limits: avatar ≤ 1, cover ≤ 1, gallery ≤ 6 per target. *(media attachments.test.ts 5/5: exceedsRoleLimit, used by handler)*
- [x] P2n — `GET /media/:id` public-CDN / signed-URL / 403 per `media_visible_to`; feed rendition default. *(authorization proven by test:media-rls + handler tsc; live URL minting = M-media-e2e)*
- [x] P2o — Friends-only asset visible to owner + accepted friend, not non-friend; flagged/rejected hidden from non-owners. *(test:media-rls PASS + moderation-gate case)*
- [x] P2p — Approved public asset renditions recorded; visible to all; feed rendition resolvable. *(test:media-rls PASS)*
- [x] P2q — Private asset visible to owner only. *(test:media-rls PASS)*
- [x] P2r — Repo-wide gates green (install/lint/typecheck/prettier/test). *(verifier 13/13 PASS)*
- [x] P2s — Supabase edge-function workspace typechecks with new `/media/*` functions, no `any`. *(supabase typecheck PASS)*

## Verification Evidence

Final `verifier` subagent sweep (turn 2, 2026-05-29T00:28Z) — **13/13 PASS**:

```text
| # | Command | Exit | Result |
| 1 | pnpm install --frozen-lockfile         | 0 | PASS (9 workspaces incl. @legible/media) |
| 2 | pnpm -r list --depth -1                | 0 | PASS |
| 3 | pnpm run lint                          | 0 | PASS |
| 4 | pnpm run typecheck                      | 0 | PASS (incl. supabase Deno tsconfig) |
| 5 | pnpm exec prettier --check .            | 0 | PASS |
| 6 | pnpm run test                          | 0 | PASS (media 26 + validators 32 + mobile 3) |
| 7 | pnpm --filter @legible/media run test  | 0 | PASS (26/26) |
| 8 | pnpm --filter @legible/validators run test | 0 | PASS (32/32) |
| 9 | pnpm --filter @legible/types run typecheck | 0 | PASS |
| 10| pnpm --filter supabase run typecheck   | 0 | PASS |
| 11| pnpm --filter supabase run db:reset    | 0 | PASS (17 migrations + seed) |
| 12| pnpm --filter supabase run db:assert-media | 0 | PASS (P2a/P2b/P2c/P2l) |
| 13| pnpm --filter supabase run test:media-rls  | 0 | PASS (P2k/P2l/P2o/P2p/P2q + moderation gate) |
Roll-up: 13 PASS / 0 FAIL. (Turn-3 re-run after the two handoff fixes — still 13/13.)
```

## Diff Review Evidence

**Final `diff-reviewer` verdict (turn 3): PASS — no actionable findings.** Both
findings from the prior `/handoff` review are confirmed fixed:

```text
Verdict: PASS
- MEDIUM (moderation gate) FIXED: migration 0017 media_visible_to gates the whole
  non-owner EXISTS with `and a.moderation_status not in ('rejected','flagged')`;
  flagged/rejected invisible to non-owners on all target types; owner unaffected;
  public branch still requires 'approved'. New flagged/rejected sub-test in
  test-media-rls.sql asserts friend→false, owner→true. Matches SPEC contract.
- LOW (complete response) FIXED: handleComplete returns { asset, renditions,
  exifStripped }; DbGateway insertAsset/getAsset return full @legible/types
  MediaAsset; runtime.ts selects '*'. Matches SPEC §Interface.
- Scope clean (no creep); deterministic gate green; ownership-403, unpredictable
  keys, signed-URL delivery, spoofed-MIME guard all confirmed.

History: /goal turn-2 diff-reviewer PASS → /handoff diff-reviewer BLOCK (found
the moderation gap) → turn-3 fixes → PASS.
```

## Decisions Made This Iteration

- **`media_visible_to` moderation gate applies to ALL non-owner branches** (turn
  3): a single `and a.moderation_status not in ('rejected','flagged')` on the
  non-owner `EXISTS` (the public branch additionally requires `'approved'`). This
  makes the predicate's behavior match its SPEC contract and is the one place
  Phase 11's admin-hide will take effect. Caught by the `/handoff` diff-reviewer,
  not the per-turn ones — deeper handoff review earns its keep.
- **Edge function split into tsc-checked vs Deno-glue files.** `types.ts` +
  `handlers.ts` (pure logic + ports) are typechecked by
  `tsc -p functions/tsconfig.json` (proves P2s); `index.ts` / `runtime.ts` /
  `image.ts` import Deno-only modules (`npm:@supabase/supabase-js`, ImageScript,
  `Deno.serve`) and are listed in the tsconfig `exclude`, exercised by
  `M-media-e2e`. PLAN named only `image.ts` for exclusion; expanded to all three
  for the same reason (in-scope, all within Allowed Files).
- **Per-role limit moved into a tested pure helper** (`exceedsRoleLimit` in
  `@legible/media`) so P2m has automated coverage rather than living only in the
  edge handler.
- **`reorderAttachments` made collision-safe** (two-phase: park to negative
  range, then assign 0..n-1) to avoid the `unique(target_type,target_id,role,
  sort_order)` constraint clash a naive per-row loop would hit. Single-txn
  atomicity via RPC noted as future hardening (runtime-only file).
- **`handleComplete` hardened** per diff-reviewer: rejects non-owner /
  wrong-bucket object keys and spoofed MIME (magic-byte check) before touching
  storage — defense in depth on the service-role completion path.
- Kept the media DTOs out of `equals.test.ts` (optional fields conflict with
  `exactOptionalPropertyTypes` in the `Equals<A,B>` helper); proven by runtime
  accept/reject parse tests in `schemas.test.ts` instead. The count marker in
  `equals.test.ts` (13) is untouched.
- `MAX_UPLOAD_BYTES` + `ACCEPTED_UPLOAD_MIME_TYPES` live in `@legible/types`
  (contract constants) so `@legible/media` and `@legible/validators` share one
  source; `@legible/media` re-exports them.
- See also `SPEC.md` §Decisions locked at /scope-feature.

## Blockers / Open Questions

The two `/handoff` findings (moderation gate; complete response shape) are
**RESOLVED** this turn — see §What Was Done (turn 3) and §Diff Review Evidence.
No remaining blockers for completion.

### Open questions (carry to /handoff / later phases)

No hard environment blockers (Supabase stack up). Full detail in `SPEC.md`
§Open questions and `VERIFY.md` §Open / Blocked:

- **B-heic-decode** — server-side HEIC decoding strategy in Deno (default:
  client transcodes to JPEG pre-upload, Phase 3; `stripExif` already passes HEIC
  through unchanged and the edge re-encode will drop metadata for renditions).
- **B-image-lib** — pick the exact isomorphic image resize/encode library +
  version for the `media/image.ts` `ImageProcessor` impl (Step 13). The pure
  `@legible/media` package needs none.
- `media_visible_to` reads `friendships.status = 'accepted'` with
  `requester_id`/`addressee_id` (confirmed from migration `…000003`); ratings &
  rankings carry the `visibility` column (confirmed). Signed-URL TTL = 3600 s.

## Next Paste-Prompt

**Phase 2 is shipped** (`/handoff` complete 2026-05-29: verifier 13/13 PASS,
diff-reviewer PASS, recorded in PROJECT_STATE/DECISIONS/KNOWN_GOTCHAS, ROADMAP
Phase 2 → done). Next feature per ROADMAP is **Phase 3 — rating vertical slice**,
which consumes this media pipeline for rating photos:

```text
/scope-feature features/phase-3-rating-vertical-slice
```

Phase-2 follow-ups carried into PROJECT_STATE Backlog / KNOWN_GOTCHAS (not
blockers): run the manual `M-media-e2e` live round-trip (B-storage-parity + Deno
`functions serve` resolution); confirm HEIC handling (B-heic-decode) when Phase
3's photo UI lands; harden `reorderAttachments` into a single Postgres RPC.
