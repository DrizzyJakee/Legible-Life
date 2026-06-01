# PLAN: rating-precise-entry

## Strategy

Two changes, one shared contract widening.

1. **Drag fix (UI-only).** In `StarRating`, the gesture handler currently feeds
   `evt.nativeEvent.locationX` (reported relative to the star glyph under the finger)
   into `ratingFromX`, which expects an x within the whole row — so the value
   undershoots. Switch the coordinate source to **absolute** `evt.nativeEvent.pageX`
   minus the row's window-left, captured via `View.measureInWindow` into a ref on
   `onLayout` and refreshed on `onResponderGrant`. The pure `ratingFromX(localX,
   rowWidth, max)` (still rounds to `0.1`) is unchanged, so its unit tests stand and
   gain full-range cases. No new dependency.

2. **Two-decimal precision (contract widening + editable input).** Widen the one
   shared rule and let it flow: `RatingValueSchema` moves from a `0.1`-step refine to
   a **float-tolerant `0.01`-step** refine; re-vendoring `_shared` makes the `ratings`
   edge function enforce it server-side with **no edge source change** (it already
   `safeParse`s the shared schema). The DB column widens `numeric(3,1)` → **`numeric(3,2)`**
   (lossless cast; CHECK retained). On the client, the Rate screen's static readout
   becomes an editable numeric field bound to `ratingValue`; a shared `formatRating`
   helper (≥1 decimal, 2nd decimal only when non-zero) replaces the `toFixed(1)`
   label in `StarRating`, so every read-only surface that already passes `showValue`
   (feed/post/Top-5) shows precise values with **no edit to those call sites**.

Drag stays coarse (`0.1`); typing is the precise path (`0.01`). Additive/widening at
every layer, so a client-only rollback is safe.

## Allowed Files

`/goal` may edit only files listed in this table.

| File | Why it may change | Acceptance link |
| --- | --- | --- |
| `packages/validators/src/rating.ts` | `RatingValueSchema`: `0.1`→`0.01` float-tolerant refine (`Math.abs(n*100 - Math.round(n*100)) < 1e-9`), message → "multiple of 0.01"; doc comment | RP6, RP7, RP11 |
| `packages/types/src/rating.ts` | Doc comments: "0.1 increments" → "0–5, 0.01 precision (drag snaps to 0.1, typed entry allows 0.01)" | RP11 |
| `packages/validators/src/__tests__/schemas.test.ts` | Update rating accept/reject (accept `4.82`/`0.05`, reject `4.825`; flip the old `3.75`/`4.87`/`4.75` reject cases now valid), float-tolerance at 0.01, `0.1`/`0.5` back-compat, "multiple of 0.01" message | RP6, RP7, RP11 |
| `apps/mobile/src/ui/StarRating.tsx` | Drag uses `pageX` − measured row window-left (`measureInWindow` + refs); add exported `formatRating`; `display`/a11y text use it (was `toFixed(1)`) | RP1, RP4, RP10 |
| `apps/mobile/app/rate.tsx` | Replace the static readout `Text` with an editable numeric field (`decimal-pad`); `ratingText` buffer + parse/clamp/round-to-2dp → `ratingValue`; drag syncs the field; Publish gating + body unchanged | RP2, RP3, RP4, RP5, RP10 |
| `apps/mobile/src/__tests__/ui.test.tsx` | `ratingFromX` full-range (right edge → 5.0, left → 0, mid → 2.5); `formatRating` cases; a11y/ label still render for 1-dp + new 2-dp | RP1, RP10 |
| `apps/mobile/src/__tests__/compose.test.tsx` | Rate: type `4.82` → stars + Publish reflect it + body carries 4.82; `> 5` clamps; `> 2dp` rounds; empty → unset/disabled; drag still sets 0.1 and syncs the field | RP2, RP3, RP4, RP5 |
| `supabase/migrations/20260531000034_rating_precision.sql` | New migration: `alter table ratings alter column rating_value type numeric(3,2)` (CHECK retained) | RP8 |
| `supabase/functions/_shared/**` | Re-vendored validators/types (output of `vendor:shared`) — server parity | RP9 |
| `supabase/scripts/db-assert-rating-precision.sql` | New psql assertion: column `numeric_scale = 2` and the `0 ≤ value ≤ 5` CHECK retained | RP8 |
| `supabase/package.json` | Add the `db:assert-rating-precision` script | RP8 |
| `.prettierignore` | Exclude the newly-added `legible_life_landing_illustration_asset_pack/` (Xcode `.xcassets` + asset manifest + sample code) so the feature's repo-wide `prettier --check .` VERIFY command passes — consistent with the file's existing generated/vendored excludes. Added mid-goal (turn 1→2) per R5 when the verifier surfaced it. | RP12 |
| `CURRENT.md` | Track active stage, turn, timestamp, activity log | All |
| `features/rating-precise-entry/PLAN.md` | Record approved scope updates if `/goal` finds a needed file outside this set | All |
| `features/rating-precise-entry/NEXT_SESSION.md` | Track turn status, evidence, blockers, next prompt | All |
| `features/rating-precise-entry/VERIFY.md` | Update `Last result` + Evidence Log during `/goal` | All |

**Deliberately NOT in scope** (do not edit; if one proves necessary, stop and update
this table per R5): `apps/mobile/src/components/FeedCard.tsx`, `apps/mobile/app/posts/[id].tsx`,
`apps/mobile/src/components/Top5Cards.tsx` (they already pass `showValue` → the
`StarRating` `formatRating` change covers them; the `≥1-dp, 2nd-dp-only-if-nonzero`
rule keeps every existing 1-dp render byte-identical, so their tests don't churn);
`apps/mobile/src/__tests__/{feed,post-detail}.test.tsx` (same reason — no new 2-dp
fixture is added there); `apps/mobile/src/ui/ScoreBadge.tsx` + `SearchResults.tsx`
(ScoreBadge shows a *search match score*, not a rating); `FypExplainer.tsx` (FYP
score); the `ratings` edge function source (`handlers.ts`/`runtime.ts`/`types.ts` —
behavior changes only via the re-vendored schema); `supabase/seed.sql` (seed ratings
are `4.0`/`4.5`/`5.0`, valid under `numeric(3,2)` and the schema); aggregate SQL;
`supabase/scripts/db-assert-rating-scale.sql` (kept as-is; still passes and proves the
CHECK survived).

## Reused Utilities

| Utility | Used by step | Notes |
| --- | --- | --- |
| `vendor:shared` / `check:vendor-sync` | Step 2 | Sync `packages/*` → `_shared` and verify the copy is current |
| RN gesture responder (`onResponder*`) + `View.measureInWindow` | Step 3 | Built-in; the fix only changes the x source, no new dependency |
| `ratingFromX` (existing pure helper) | Step 3 | Unchanged math (nearest 0.1); now fed an absolute-derived localX |
| `TextInput` (`decimal-pad`) / existing `TextField` pattern | Step 4 | Editable readout; reuse the existing primitive styling tokens |
| `db-assert-rating-scale.sql` pattern (`do $$ … raise exception … $$`) | Step 5 | Template for `db-assert-rating-precision.sql`; scale read from `information_schema.columns` |

## Steps Ordered

### Step 1 — Widen the validator + types

- Files: `packages/validators/src/rating.ts`, `packages/types/src/rating.ts`,
  `packages/validators/src/__tests__/schemas.test.ts`
- Change: `RatingValueSchema` refine → `Math.abs(n*100 - Math.round(n*100)) < 1e-9`,
  message "rating_value must be a multiple of 0.01"; update both `rating.ts` doc
  comments to "0–5, 0.01 precision (drag snaps to 0.1, typed entry allows 0.01)". In
  `schemas.test.ts`: the line-118 `rejects 3.75` and line-256/370/409 `4.87`/`4.75`
  cases are now **valid** (0.01-step) — flip them to accept and add explicit rejects
  for `4.825` and a 3-dp float; add accepts for `4.82`/`0.05`/`0.07`; assert the
  float tolerance at hundredths; keep `0.1`/`0.5` back-compat; update the message
  assertion to "multiple of 0.01".
- Acceptance link: RP6, RP7, RP11

### Step 2 — Re-vendor `_shared`

- Files: `supabase/functions/_shared/**`
- Change: run `pnpm --filter supabase run vendor:shared` so
  `_shared/validators/rating.ts` + `_shared/types/rating.ts` carry the `0.01` rule;
  `check:vendor-sync` then passes. No edge source change — `handlers.ts` already
  `safeParse`s the shared schemas, so the server now accepts `4.82` and rejects
  `4.825`/`5.1`.
- Acceptance link: RP9

### Step 3 — Fix the `StarRating` drag + add `formatRating`

- Files: `apps/mobile/src/ui/StarRating.tsx`, `apps/mobile/src/__tests__/ui.test.tsx`
- Change: add `const viewRef = useRef<View>(null)` and `const leftRef = useRef(0)`;
  on `onLayout` store `widthRef` and call `viewRef.current?.measureInWindow((x,_y,w)
  => { leftRef.current = x; if (w) widthRef.current = w; })`; on `onResponderGrant`
  re-measure (to handle the sheet slide-in), then rate. `rateAt` computes `localX =
  evt.nativeEvent.pageX - leftRef.current` and calls the unchanged
  `ratingFromX(localX, widthRef.current, max)`. Add exported `formatRating(n)`:
  `const r = Math.round(n*100)/100; return Math.round(r*100) % 10 === 0 ? r.toFixed(1)
  : r.toFixed(2)`; use it for `display` (label + a11y `text`). Add the `ref` to the
  responder `View`. Tests: `ratingFromX` full-range (`ratingFromX(W,W)===5`,
  `(0,W)===0`, `(W/2,W)===2.5`); `formatRating` (`5→"5.0"`, `4.8→"4.8"`,
  `4.82→"4.82"`, `0→"0.0"`); existing 1-dp label/a11y assertions still pass.
- Acceptance link: RP1, RP4, RP10

### Step 4 — Editable readout on the Rate screen

- Files: `apps/mobile/app/rate.tsx`, `apps/mobile/src/__tests__/compose.test.tsx`
- Change: add `const [ratingText, setRatingText] = useState('')`. Replace the
  readout `Text` (line ~209) with an inline `TextInput` (`keyboardType="decimal-pad"`,
  `testID="rate-rating-input"`) showing `ratingText`, followed by a static `/ 5`
  `Text`; keep the "Drag to rate" hint when unset. `onChangeText`: keep the raw
  buffer for intermediate states (`"4."`); parse `Number`; if finite, `clamp [0,5]`
  then `Math.round(x*100)/100` → `setRatingValue`; if empty/NaN → `setRatingValue(null)`.
  `maxLength={4}` caps the field at `X.YY`, so 3-decimal input is structurally
  impossible (the `Math.round(·*100)/100` also defends against `Number()` float
  noise). The `StarRating onRate` handler sets `ratingValue` **and**
  `setRatingText(formatRating(v))` so drag syncs the field. On blur, normalize
  `ratingText` to `formatRating(ratingValue)` or `''`. Publish gating +
  `createRating` body unchanged (`ratingValue`). Tests in `compose.test.tsx`: type
  `4.82` → field/readout reflect it + body `ratingValue: 4.82`; type `7` → clamps to
  5 (published); clear → Publish disabled; drag sets a 0.1 value that appears in the
  field.
- Acceptance link: RP2, RP3, RP4, RP5, RP10

### Step 5 — Migration + DB-precision assertion

- Files: `supabase/migrations/20260531000034_rating_precision.sql`,
  `supabase/scripts/db-assert-rating-precision.sql`, `supabase/package.json`
- Change: new forward-only migration `alter table ratings alter column rating_value
  type numeric(3,2)` (implicit widening cast; the existing
  `ratings_rating_value_check` is re-validated and retained — no `USING`, no data
  change). Add `db-assert-rating-precision.sql` mirroring `db-assert-rating-scale.sql`:
  read `numeric_scale` from `information_schema.columns` for
  `(public.ratings, rating_value)`, raise unless `= 2`; re-assert the CHECK def still
  bounds `>= 0` and `<= 5`. Register `db:assert-rating-precision` in
  `supabase/package.json` (same `docker exec … psql … < scripts/…` form as
  `db:assert-rating-scale`).
- Acceptance link: RP8

### Step 6 — Verification sweep

- Files: `features/rating-precise-entry/VERIFY.md`,
  `features/rating-precise-entry/NEXT_SESSION.md`, `CURRENT.md`
- Change: run the full VERIFY automated set (sequence below), record evidence +
  `Last result`, tick RP1–RP12, and run `diff-reviewer` to PASS (R9).
- Acceptance link: RP12 (confirms RP1–RP11)

## Test Plan

| Test file or command | Coverage | Acceptance link |
| --- | --- | --- |
| `packages/validators/src/__tests__/schemas.test.ts` | accept 0/0.05/0.07/4.8/4.82/5.0; reject -0.1/5.1/4.825/NaN; float tolerance at 0.01; 0.1/0.5 back-compat; "multiple of 0.01" message; DTOs accept 4.82/0, reject 4.825/5.1 | RP6, RP7, RP11 |
| `apps/mobile/src/__tests__/ui.test.tsx` | `ratingFromX` full range (edge→5.0); `formatRating` 1-dp + 2-dp; existing label/a11y intact | RP1, RP10 |
| `apps/mobile/src/__tests__/compose.test.tsx` | editable field type→stars/Publish/body 4.82; clamp >5; round >2dp; empty→disabled; drag syncs field | RP2, RP3, RP4, RP5 |
| `pnpm --filter supabase run db:reset` | new migration applies cleanly on all prior | RP8 |
| `pnpm --filter supabase run db:assert-rating-precision` | column scale = 2; CHECK 0–5 retained | RP8 |
| `pnpm --filter supabase run db:assert-rating-scale` | CHECK bounds intact after the type change (no regression) | RP8 |
| `pnpm --filter supabase run check:vendor-sync` + `test:functions-boot` | `_shared` carries the 0.01 schema; all fns boot | RP9 |
| `pnpm run lint && pnpm run typecheck && pnpm exec prettier --check . && pnpm run test` | repo-wide green | RP12 |

## Verification Sequence

Run during `/goal` in this order (mirrors `VERIFY.md`; SQL/boot commands require the
local stack — `M-supabase-services-up`):

1. `pnpm install --frozen-lockfile`
2. `pnpm run lint`
3. `pnpm run typecheck`
4. `pnpm exec prettier --check .`
5. `pnpm run test`
6. `pnpm --filter @legible/validators run test`
7. `pnpm --filter mobile run test`
8. `pnpm --filter @legible/types run typecheck`
9. `pnpm --filter supabase run check:vendor-sync`
10. `pnpm --filter supabase run typecheck`
11. `pnpm --filter supabase run test:functions-boot`
12. `pnpm --filter supabase run db:reset`
13. `pnpm --filter supabase run db:assert-rating-precision`
14. `pnpm --filter supabase run db:assert-rating-scale`

## Rollback Plan

- Revert the app + validators commit and re-run `vendor:shared`. **Leave the column
  at `numeric(3,2)`** — a harmless superset; re-narrowing to scale 1 would round/lose
  any 2-dp rows already written. Only re-narrow (a new forward migration) if no
  2-dp rows exist.
- Additive/widening at every layer: a client-only rollback is safe (an old client
  sends ≤1-dp values, still valid under the wider schema + column).

## Deferred Work

- A shared `useRatingInput` hook if a second precise-entry surface appears.
- Beli-style derived/comparison scoring (the *computed* two-decimal path).
- Any rating surface added after this feature must route its number through
  `formatRating` and pass `showValue`.
