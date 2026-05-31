# SPEC: rating-precise-entry

## Problem

Two issues with the just-shipped continuous rating input:

1. **The star drag is glitchy.** On the Rate screen, dragging across the stars
   undershoots — a slow drag to the right edge of the screen "maxes out in the 3s"
   and only a quick flick reaches 5.0. Root cause: `StarRating` computes the value
   from `evt.nativeEvent.locationX`, which React Native reports relative to the
   individual star glyph under the finger (the touch target), not the whole row, so
   `localX / rowWidth * max` is computed against mismatched coordinate spaces.

2. **Ratings can't be set precisely.** The value is drag-only and snaps to `0.1`;
   the `X / 5` readout is static text. Users want to type an exact score like
   `4.82 / 5`. This reverses the `continuous-rating-scale` decision that two-decimal
   precision was out of scope — the user has explicitly asked for it.

## Goals

- Dragging the stars produces an **accurate** value across the full 0–5 range
  (a slow drag to the right edge reaches 5.0), still snapping to the nearest `0.1`.
- The `X / 5` readout on the Rate screen is **tap-to-edit**: the user can type an
  exact value from `0.00` to `5.00` to **two decimals** (e.g. `4.82`).
- The stars and the typed number stay in sync (drag updates the number; typing
  updates the partial-fill stars), and the typed value is exactly what publishes.
- The rating contract supports `0.01` precision end-to-end: validator, vendored
  server schema, and the DB column/CHECK.
- Rating numbers render consistently as the entered value with **at least one
  decimal and a second decimal only when it is non-zero** (`5.0`, `4.8`, `4.82`,
  `0.0`) on every surface — so existing one-decimal displays are unchanged and
  precise values keep their second digit.

## Non-goals

- Beli-style derived/comparison scoring (still the only path to *computed* scores;
  this feature is manual entry only).
- Changing aggregate/average math, the `POST /ratings` API shape, or any edge
  function source logic (behavior changes only through the re-vendored schema).
- Precision beyond two decimals (`4.825` is rejected), negative or >5 values.
- Re-skinning the Rate screen or rating typography (owned by `ui-ux-design-refresh`).

## User stories

- As a rater, I want to drag the stars and have the value track my finger
  accurately, so I can quickly land near my score.
- As a rater, I want to tap the number and type `4.82`, so I can record a precise
  rating instead of a rounded one.
- As a viewer, I want a rating to read exactly as entered (`4.82`, not `4.8` or
  `4.80`), so precise scores are not lost on the feed/profile/detail surfaces.

## Data model

- `ratings.rating_value` widens from `numeric(3,1)` (scale 1) to **`numeric(3,2)`**
  (scale 2). Range unchanged (`0.00`–`5.00`); the existing CHECK
  `rating_value >= 0.0 and rating_value <= 5.0` is retained. Existing one-decimal
  rows cast losslessly (`4.5` → `4.50`); **no backfill**, no data loss — a forward
  widening (scale increase).
- Step granularity (`0.01`) is enforced by the `@legible/validators` Zod schema,
  not the DB. The DB only enforces range + 2-dp storage.

## Interface

- **`RatingValueSchema`** (`@legible/validators`): `z.number().min(0).max(5)` with a
  **float-tolerant hundredth-step** refine
  `Math.abs(n * 100 - Math.round(n * 100)) < 1e-9`, message
  `"rating_value must be a multiple of 0.01"`. Accepts `0`, `0.05`, `4.8`, `4.82`,
  `5`; rejects `4.825`, `5.1`, `-0.1`, `NaN`. Flows into
  `CreateRatingRequestSchema` / `UpdateRatingRequestSchema` (unchanged shape).
- **`StarRating`** (`apps/mobile/src/ui/StarRating.tsx`): drag math reads absolute
  `evt.nativeEvent.pageX` minus the row's measured window-left (captured via
  `measureInWindow` on layout + responder grant) instead of target-relative
  `locationX`. The pure, unit-tested `ratingFromX(localX, rowWidth, max)` is
  unchanged (still rounds to `0.1`). A shared `formatRating(n)` returns a string with
  ≥1 decimal and a 2nd decimal only when non-zero (`5.0`, `4.8`, `4.82`); the
  `showValue` label and a11y text use it (replacing `toFixed(1)`).
- **Rate screen** (`apps/mobile/app/rate.tsx`): the readout becomes an editable
  numeric field (`decimal-pad`) bound to `ratingValue`. Typing parses → clamps to
  `[0,5]` → rounds to 2 dp → updates stars; empty/invalid → unset (Publish
  disabled). Dragging updates both stars and the field. Publish sends the exact
  `ratingValue`.

## Dependencies

- Libraries: none new. Drag fix uses the existing RN gesture-responder +
  `View.measureInWindow`; editable field uses the existing `TextField`/`TextInput`
  primitives. Guarded by `pnpm install --frozen-lockfile`.
- Services: local Supabase stack for `db:reset` + the DB assertions
  (`M-supabase-services-up`).

## Observability

- No new logs/metrics. The `ratings` edge function already rejects invalid bodies
  via `safeParse`; the re-vendored schema makes it reject `>2dp` / out-of-range
  values server-side.

## Deployment

- Feature flag: none.
- Migration: **yes** — `20260531000034_rating_precision.sql` alters
  `ratings.rating_value` to `numeric(3,2)`. Forward-only widening; existing values
  cast losslessly.
- Rollback plan: revert the app + validator commit and re-run `vendor:shared`.
  **Leave the column at `numeric(3,2)`** (a harmless superset; re-narrowing to
  scale 1 would round/lose any 2-dp rows already written). The change is additive
  at every layer, so a client-only rollback is safe (an old client sends ≤1-dp
  values, still valid under the wider schema/column).

## Out of scope / future work

- A shared `useRatingInput` hook if a second precise-entry surface appears.
- Two-decimal display polish/typography (owned by `ui-ux-design-refresh`).
- Derived/comparison scoring (Beli-style).
