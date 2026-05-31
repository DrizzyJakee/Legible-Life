# PLAN: continuous-rating-scale

## Strategy

Widen the shared rating contract once and let it flow everywhere. The validator
(`RatingValueSchema`) and the DB CHECK move from "0.5–5.0 half-step" to "0–5
tenth-step"; re-vendoring `_shared` makes the `ratings` edge function enforce the new
rule server-side with **no edge logic change** (it already `safeParse`s the shared
schemas). On the client, upgrade the single `StarRating` primitive to (a) render
partial fill via a width-clipped filled overlay over an empty base row — no `Icon.tsx`
change — (b) show a one-decimal numeric label, and (c) accept a horizontal drag using
React Native's built-in `PanResponder`, with the x→value math extracted into a pure,
unit-testable helper. The Rate screen swaps its ten discrete buttons for that widget,
starts empty, and disables Publish until a value is set. No new dependency, no change
to aggregate math or the API shape; `numeric(3,1)` is retained so two-decimal input is
structurally impossible (and the validator rejects it first).

## Allowed Files

`/goal` may edit only files listed in this table.

| File | Why it may change | Acceptance link |
| --- | --- | --- |
| `packages/validators/src/rating.ts` | `RatingValueSchema`: `.min(0)`, float-tolerant tenth-step refine, message → "multiple of 0.1" | CR1–CR4, CR12 |
| `packages/types/src/rating.ts` | Doc comments: "0.5–5.0 half-step" → "0–5 in 0.1 steps" | CR12 |
| `packages/validators/src/__tests__/schemas.test.ts` | Tenth-step accept/reject, float tolerance, boundary, half-step back-compat, refine message | CR1–CR4, CR12 |
| `packages/validators/src/__tests__/fixtures.ts` | Optional 4.7 fixture; keep the 4.5 fixture for back-compat | CR4 |
| `apps/mobile/src/ui/StarRating.tsx` | Overlay partial-fill + `showValue` label + `PanResponder` drag + pure `ratingFromX` helper + `adjustable` a11y | CR6, CR7, CR9, CR11 |
| `apps/mobile/app/rate.tsx` | Replace 10 buttons with the drag widget + readout; initial `null`; Publish disabled until set; send 0.1-rounded value | CR7, CR8, CR9, CR10 |
| `apps/mobile/src/components/FeedCard.tsx` | Pass `showValue` to the feed rating | CR7 |
| `apps/mobile/app/posts/[id].tsx` | Pass `showValue` to the main + friend-summary ratings | CR7 |
| `apps/mobile/src/__tests__/ui.test.tsx` | StarRating partial-fill / label / `ratingFromX` / a11y | CR6, CR7, CR9, CR11 |
| `apps/mobile/src/__tests__/compose.test.tsx` | Rate flow: empty→disabled, set→enabled, publishes exact 0.1 value (replaces `star-4.5` button assertion) | CR8, CR9, CR10 |
| `apps/mobile/src/__tests__/post-detail.test.tsx` | Repair assertions affected by the `showValue` label / overlay glyphs | CR7 |
| `apps/mobile/src/__tests__/feed.test.tsx` | Repair assertions affected by the `showValue` label / overlay glyphs | CR7 |
| `apps/mobile/jest.setup.ts` | Defensive: a `PanResponder` mock only if the drag test needs one | CR9 |
| `supabase/migrations/20260531000033_rating_scale.sql` | New migration: relax CHECK `>= 0.5` → `>= 0` | CR5 |
| `supabase/functions/_shared/**` | Re-vendored validators/types (output of `vendor:shared`) | CR3 |
| `supabase/scripts/db-assert-rating-scale.sql` | New psql assertion of the relaxed CHECK behavior | CR5 |
| `supabase/package.json` | Add the `db:assert-rating-scale` script | CR5 |
| `CURRENT.md` | Track active stage, turn, timestamp, and activity log | All |
| `features/continuous-rating-scale/PLAN.md` | Record approved scope updates if `/goal` finds a needed file outside this set | All |
| `features/continuous-rating-scale/NEXT_SESSION.md` | Track turn status, evidence, blockers, next prompt | All |
| `features/continuous-rating-scale/VERIFY.md` | Update `Last result` + Evidence Log during `/goal` | All |

**Deliberately NOT in scope** (do not edit; if one proves necessary, stop and update
this table per R5): `apps/mobile/src/ui/Icon.tsx` (the overlay technique reuses
existing `star`/`star-filled` glyphs); `apps/mobile/src/components/Top5Cards.tsx`
(already renders `★ {ratingValue.toFixed(1)}`, a correct one-decimal value);
`supabase/seed.sql` (all seeded ratings are `4.0`/`4.5`/`5.0`, still valid); the
`ratings` edge function source (`handlers.ts`/`runtime.ts`/`types.ts` — behavior
changes only through the re-vendored schema); aggregate SQL (`feed_functions.sql`,
`profile_identity.sql`).

## Reused Utilities

| Utility | Used by step | Notes |
| --- | --- | --- |
| `vendor:shared` / `check:vendor-sync` | Step 2 | Existing scripts that sync `packages/*` → `supabase/functions/_shared/*` and verify the copy is current |
| `Icon` (`star`, `star-filled`) | Step 4 | Existing glyphs; partial fill is two overlaid rows, no new glyph |
| `PanResponder` (react-native) | Step 4 | Built-in; no new dependency. Drag math isolated in a pure helper for unit testing |
| `db-assert-ratings.sql` pattern (`do $$ … raise exception … $$`) | Step 3 | Template for `db-assert-rating-scale.sql` |
| `PrimaryButton` `disabled` prop, `useState` | Step 5 | Existing Rate-screen primitives drive the empty/disabled state |

## Steps Ordered

### Step 1 - Widen the validator and types

- Files: `packages/validators/src/rating.ts`, `packages/types/src/rating.ts`,
  `packages/validators/src/__tests__/schemas.test.ts`,
  `packages/validators/src/__tests__/fixtures.ts`
- Change: `RatingValueSchema` → `.min(0).max(5)` with a **float-tolerant** tenth-step
  refine `Math.abs(n * 10 - Math.round(n * 10)) < 1e-9` and message "multiple of 0.1".
  Update the doc comments in both `rating.ts` files. Update `schemas.test.ts`: accept
  `0/0.1/0.3/2.9/4.7/5.0`, reject `-0.1/5.1/4.75/4.87/NaN`, explicit float-tolerance
  cases, half-step back-compat, and the refine message; flip the old "rejects 0.0" and
  "rejects 3.7 non-half-step" cases. Keep the `4.5` fixture; optionally add a `4.7` one.
- Reuses: n/a
- Acceptance link: CR1, CR2, CR3, CR4, CR12

### Step 2 - Re-vendor the shared schema into `_shared`

- Files: `supabase/functions/_shared/**`
- Change: run `pnpm --filter supabase run vendor:shared` so
  `_shared/validators/rating.ts` + `_shared/types/rating.ts` carry the widened rule;
  `check:vendor-sync` must then pass. No edge function source changes — `handlers.ts`
  already `safeParse`s `CreateRatingRequestSchema`/`UpdateRatingRequestSchema`, so the
  server now accepts `0`/tenths and rejects `4.87`.
- Reuses: `vendor:shared`, `check:vendor-sync`
- Acceptance link: CR3

### Step 3 - Migration + DB-layer assertion

- Files: `supabase/migrations/20260531000033_rating_scale.sql`,
  `supabase/scripts/db-assert-rating-scale.sql`, `supabase/package.json`
- Change: new forward-only migration relaxes the `ratings.rating_value` CHECK from
  `>= 0.5 and <= 5.0` to `>= 0 and <= 5.0` (drop + re-add the named constraint; keep
  `numeric(3,1)`). Add `db-assert-rating-scale.sql` mirroring `db-assert-ratings.sql`:
  assert via `pg_get_constraintdef` that the live constraint allows `>= 0` (not
  `>= 0.5`) and caps at `<= 5`, raising on mismatch so psql exits non-zero. Register
  `db:assert-rating-scale` in `supabase/package.json`.
- Reuses: `db-assert-ratings.sql` pattern
- Acceptance link: CR5

### Step 4 - Upgrade the `StarRating` primitive

- Files: `apps/mobile/src/ui/StarRating.tsx`, `apps/mobile/src/__tests__/ui.test.tsx`,
  `apps/mobile/jest.setup.ts`
- Change: render an empty base row of 5 `star` Icons with an absolutely-positioned,
  `overflow:hidden` overlay (width `= (clamp(value,0,max)/max)*100%`) of 5
  `star-filled` Icons, so `4.7` shows ~94% width fill (4 full + ~70% of the 5th). Add
  `showValue?: boolean` → a `value.toFixed(1)` label. When `onRate` is set, wrap the
  row in a `PanResponder` whose grant/move handlers call a pure exported
  `ratingFromX(localX, rowWidth, max)` that returns the nearest `0.1`; keep tap
  support; set `accessibilityRole="adjustable"`, `accessibilityValue={{ text: "X.X of
  5" }}`, and `0.1` increment/decrement actions. Unit-test the fill width, the label,
  `ratingFromX` mapping, and a11y props; add a `PanResponder` mock only if required.
- Reuses: `Icon`, `PanResponder`
- Acceptance link: CR6, CR7, CR9, CR11

### Step 5 - Rewire the Rate screen

- Files: `apps/mobile/app/rate.tsx`, `apps/mobile/src/__tests__/compose.test.tsx`
- Change: replace `HALF_STEPS` buttons with the drag `StarRating` + a live readout.
  `const [ratingValue, setRatingValue] = useState<number | null>(null)`; the widget's
  `onRate` sets the 0.1-rounded value; `PrimaryButton disabled={busy || ratingValue ==
  null}`; `publish` guards `ratingValue == null` and sends the exact value. Update
  `compose.test.tsx`: drop the `star-4.5` button press; assert the screen opens with
  Publish disabled, that setting a value (e.g. 4.7) enables it, and that the request
  body carries that value.
- Reuses: `PrimaryButton`, `useState`
- Acceptance link: CR7, CR8, CR9, CR10

### Step 6 - Numeric label on read-only display surfaces

- Files: `apps/mobile/src/components/FeedCard.tsx`, `apps/mobile/app/posts/[id].tsx`,
  `apps/mobile/src/__tests__/feed.test.tsx`,
  `apps/mobile/src/__tests__/post-detail.test.tsx`
- Change: pass `showValue` to the `StarRating` in the feed card and to the post-detail
  main rating + friend-summary rows. Repair any feed/post-detail test assertions that
  break from the new label text or the overlay's doubled glyph count.
- Reuses: `StarRating` (Step 4)
- Acceptance link: CR7

### Step 7 - Verification sweep

- Files: `features/continuous-rating-scale/VERIFY.md`,
  `features/continuous-rating-scale/NEXT_SESSION.md`, `CURRENT.md`
- Change: run the full VERIFY automated set (Verification Sequence below), record
  evidence + `Last result`, tick CR1–CR13, and run `diff-reviewer` to PASS (R9).
- Reuses: n/a
- Acceptance link: CR13 (and confirms CR1–CR12)

## Test Plan

| Test file or command | Coverage | Acceptance link |
| --- | --- | --- |
| `packages/validators/src/__tests__/schemas.test.ts` | accept 0/0.1/0.3/2.9/4.7/5.0; reject -0.1/5.1/4.75/4.87/NaN; float tolerance; half-step back-compat; "multiple of 0.1" message | CR1, CR2, CR3, CR4, CR12 |
| `apps/mobile/src/__tests__/ui.test.tsx` | overlay fill width for 4.7; one-decimal label; `ratingFromX` → nearest 0.1; `adjustable` a11y + "X.X of 5" | CR6, CR7, CR9, CR11 |
| `apps/mobile/src/__tests__/compose.test.tsx` | Rate opens empty + Publish disabled; set value enables; publishes exact 0.1 value | CR8, CR9, CR10 |
| `apps/mobile/src/__tests__/{feed,post-detail}.test.tsx` | rating label/partial-fill render on feed + post detail | CR7 |
| `pnpm --filter supabase run db:reset` | new migration applies cleanly | CR5 |
| `pnpm --filter supabase run db:assert-rating-scale` | CHECK accepts 0.0/4.7, rejects 5.1/-0.1 | CR5 |
| `pnpm --filter supabase run check:vendor-sync` | `_shared` carries the widened schema (server parity) | CR3 |
| `pnpm run lint && pnpm run typecheck && pnpm exec prettier --check . && pnpm run test` | repo-wide green | CR13 |

## Verification Sequence

Run during `/goal` in this order (mirrors `VERIFY.md`; SQL commands require the local
stack — `M-supabase-services-up`):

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
11. `pnpm --filter supabase run db:reset`
12. `pnpm --filter supabase run db:assert-rating-scale`

## Rollback Plan

- Revert the app + validators commit and re-run `vendor:shared`. **Leave the DB
  constraint widened** — it is a harmless superset and cannot be safely re-tightened
  once any sub-`0.5`/non-half-step row exists. Only re-add the `0.5` floor (a new
  forward migration) if no such rows have been written.
- The change is additive/widening across every layer, so a partial rollback (e.g.
  client only) is safe: an old client sends `≥ 0.5` half-steps, which still satisfy the
  widened validator and CHECK.

## Deferred Work

- Beli-style derived/comparison scoring (the only path to genuine two-decimal scores).
- Numeric-label typography/placement polish — owned by `features/ui-ux-design-refresh`.
- Applying `showValue` to any future rating surface added after this feature.
