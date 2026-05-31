# SPEC: continuous-rating-scale

## Problem

Ratings today are locked to **0.5–5.0 in 0.5 increments**. The rule is baked into
four layers: the DB column `ratings.rating_value numeric(3,1)` with a
`check (rating_value >= 0.5 and rating_value <= 5.0)`
([`0006_ratings.sql`](../../supabase/migrations/20260528000006_ratings.sql)), the
shared `RatingValueSchema` Zod refinement
([`validators/rating.ts`](../../packages/validators/src/rating.ts)), the
`StarRating` primitive (snaps display to the nearest half)
([`ui/StarRating.tsx`](../../apps/mobile/app/../src/ui/StarRating.tsx)), and the
Rate screen's ten discrete half-step buttons that silently default to `4`
([`app/rate.tsx`](../../apps/mobile/app/rate.tsx)). The user wants finer-grained,
expressive ratings — "anywhere 0 to 5", e.g. **4.7** — shown as a star rating out
of 5 with the numeric value visible.

## Goals

- A rating is any value **0.0–5.0 in 0.1 increments** (e.g. `4.7`). `0.0` is a
  valid, intentionally-published score; "unrated" simply means the user has not
  hit Publish.
- The same value is shown as **partial-fill stars + a one-decimal numeric label**
  (e.g. "4.7") on every surface that displays a rating.
- The Rate screen lets the user **drag** (and tap) a 5-star widget to any 0.1 step,
  shows a live numeric readout, **starts empty**, and keeps Publish disabled until a
  value is set.
- Validation (client and the shared schema used server-side) enforces the 0–5,
  tenth-step rule and is **float-precision-safe** (does not reject a legitimate
  `4.7` due to IEEE-754 error).
- Pre-existing half-step ratings (`0.5`, `4.5`, …) remain valid with no backfill.

## Non-goals

- **Two-decimal precision (`4.87`) is out.** The user chose the 0.1-slider model;
  meaningful two-decimal scores would require the Beli-style comparison/derived-rank
  model, which was explicitly not chosen. `numeric(3,1)` keeps one decimal.
- **No Beli-style A-vs-B comparison or computed-score ranking model.**
- **No visual re-skin** beyond the rating widget itself. Brand/typography/layout is
  owned by `features/ui-ux-design-refresh` (paused). This feature touches
  `StarRating` and `rate.tsx` for *behavior/precision*, not a design pass.
- **No change to aggregate math** — feed FYP scoring and profile genre weighting use
  `avg`/`round(avg,2)` already and are unaffected.
- **No change to the API contract shape.** `ratingValue: number` stays; only the
  accepted *range/precision* widens.
- **No rewrite/migration of historical rating rows.**

## User stories

- As a rater, I want to drag a star widget to **4.7** so my rating reflects how I
  actually felt, instead of being forced to 4.5 or 5.0.
- As a rater, I want to give a genuine **0** to something I hated.
- As a viewer, I want to see the exact score (e.g. "4.7") and partial-fill stars on
  feed cards, profiles, and post detail, not a value rounded to the nearest half.
- As a rater, I do not want a rating pre-selected for me — I want to set it
  deliberately before I can publish.

## Data model

**Entity:** `ratings.rating_value` (existing).

- **Type:** `numeric(3,1)` — **unchanged**; already stores one decimal place, so
  `4.7` fits and `4.87` would be silently truncated (which is why two decimals is a
  non-goal and the validator rejects it before it reaches the DB).
- **Constraint change:** new forward-only migration relaxes the CHECK from
  `rating_value >= 0.5 and rating_value <= 5.0` to
  `rating_value >= 0 and rating_value <= 5.0`. This is a **widening** (superset) —
  every value the old constraint allowed still passes.
- **Step granularity** is enforced at the application/validator layer (the DB does
  not gate to 0.1 multiples; `numeric(3,1)` only fixes the scale).
- **No backfill / no data migration.** Existing `.0`/`.5` rows are valid `0.1`
  multiples `≥ 0`.

**Validation rule** (`RatingValueSchema`): `number`, `>= 0`, `<= 5`, and a
tenth-step refinement that is **float-tolerant**:
`Math.abs(n * 10 - Math.round(n * 10)) < 1e-9`. (The old half-step check
`Math.round(n * 2) === n * 2` only worked because halves are binary-exact; tenths
are not, so an exact-equality check would wrongly reject `0.3`, `2.9`, `4.7`.)

## Interface

- **`RatingValueSchema`** (`packages/validators/src/rating.ts`) — `.min(0).max(5)` +
  the float-tolerant tenth-step `refine`; refinement message updated from
  "multiple of 0.5" → "multiple of 0.1". Reused by `CreateRatingRequestSchema` and
  `UpdateRatingRequestSchema` (so the ratings edge function validates server-side
  with the same rule — no separate change to the edge function logic).
- **`StarRating`** (`apps/mobile/src/ui/StarRating.tsx`):
  - *Display:* render any `value` in `0..max` as **partial fill** — full stars plus a
    fractional last star clipped to the remainder (so `4.7` reads as ~70% of the 5th
    star), not snapped to the nearest half. New optional `showValue?: boolean` renders
    a one-decimal numeric label (`value.toFixed(1)`) beside the stars.
  - *Input* (`onRate` present): a horizontal **drag** across the star row maps touch
    x-position → nearest `0.1` of `max`; tap still works; reports the `0.1`-rounded
    value. Accessibility: `adjustable` role, value text "X.X of 5", `0.1`
    increment/decrement.
- **`rate.tsx`** — replace the ten `HALF_STEPS` buttons with the drag `StarRating` +
  a live numeric readout. Initial `ratingValue` is **unset** (null); Publish is
  disabled until a value is set; publishing sends the exact `0.1`-rounded value.
- **Read-only display surfaces** that show a rating pass `showValue` and benefit from
  partial fill via the shared component: feed card, profile, post detail, Top 5,
  home. `/plan-feature` enumerates the exact `StarRating` call sites.
- **Migration:** new `supabase/migrations/20260531000033_rating_scale.sql` (exact
  timestamp finalized in PLAN) carrying the CHECK relaxation.

## Dependencies

- **Libraries:** no new runtime dependency expected. The drag uses React Native's
  built-in `PanResponder` (or an existing gesture library already bundled by the app,
  if PLAN confirms one). No new dependency without explicit PLAN justification; the
  automated gate includes `pnpm install --frozen-lockfile` to catch accidental drift.
- **Services / env / secrets:** none.

## Observability

- **Logs/metrics:** the `rating_created` analytics event (emitted by the `ratings`
  edge function) is **unchanged in shape**; its `rating_value` property now simply
  carries `0.1` precision and may be `0`. No new event.

## Deployment

- **Feature flag:** none. The change is small, self-contained, and low-risk;
  reversible by reverting the commit.
- **Migration:** yes — a single forward-only CHECK **widening**. Backward-compatible:
  because the new constraint is a superset, a pre-change client (which only ever sends
  `≥ 0.5` half-steps) still satisfies it.
- **Rollback plan:** revert the app + validators commit. **Leave the DB constraint
  widened** — it is a harmless superset, and it cannot be safely re-tightened once any
  sub-`0.5` or non-half-step row has been written. Only re-add the `0.5` floor if no
  such rows exist.

## Out of scope / future work

- Beli-style derived/comparison scoring (the path to genuine two-decimal scores).
- Numeric label placement/typography polish — defer to `ui-ux-design-refresh`.
- An optional DB-layer boundary assertion script (`db:assert-rating-scale`) proving
  the relaxed CHECK behavior; PLAN decides whether to add it (see VERIFY → Open).
