# ACCEPTANCE: rating-precise-entry

Every item is independently verifiable and gets a checkbox the `/goal` loop ticks.
Item → proof is noted in parentheses; the automated commands live in `VERIFY.md`.

- [ ] RP1 — `StarRating` drag math reads **absolute touch coordinates** (`pageX`
  minus the row's measured window-left), not target-relative `locationX`; the pure
  `ratingFromX(localX, rowWidth, max)` still rounds to the nearest `0.1` and is
  unit-tested for the full range (x at the right edge → `5.0`, x at left → `0`,
  mid → `2.5`). (unit test — `mobile`, `ratingFromX`)
- [ ] RP2 — On the Rate screen the `X / 5` readout is an **editable numeric field**:
  typing a value sets the rating, updates the partial-fill stars, and enables
  Publish. (unit test — `mobile`, type into the field → stars + Publish reflect it)
- [ ] RP3 — Typed input is **clamped and rounded to 2 dp**: `4.82` is accepted as
  `4.82`; a value `> 5` clamps to `5`; `< 0` clamps to `0`; more than 2 decimals
  rounds to 2 dp; empty/invalid leaves the rating **unset** with Publish disabled.
  (unit test — `mobile`)
- [ ] RP4 — Dragging/tapping the stars still snaps to the nearest `0.1`, updates the
  editable field, and the field and stars stay in sync. (unit test — `mobile`)
- [ ] RP5 — Publishing sends the **exact** entered `ratingValue` (e.g. `4.82`) in
  the `createRating` request body. (unit test — `mobile`, request-body assertion)
- [ ] RP6 — `RatingValueSchema` **accepts** `0`, `0.05`, `0.1`, `4.8`, `4.82`, `5.0`
  and **rejects** `-0.1`, `5.1`, `4.825`, `NaN`; the hundredth-step check is
  **float-tolerant** (binary-inexact values like `0.07`, `4.82` are accepted); the
  refinement message reads `"multiple of 0.01"`. Pre-existing `0.1`/`0.5`-step
  values still validate (back-compat). (unit test — `@legible/validators`)
- [ ] RP7 — `CreateRatingRequestSchema` and `UpdateRatingRequestSchema` accept
  `ratingValue: 4.82` and `0`, and reject `4.825` and `5.1`. (unit test —
  `@legible/validators`)
- [ ] RP8 — The migration applies cleanly via `db:reset` on top of all prior
  migrations and changes `ratings.rating_value` to **`numeric(3,2)`** (scale 2)
  while retaining the `0 ≤ value ≤ 5` CHECK; existing one-decimal seed rows remain
  valid. (`db:reset`; `db:assert-rating-precision`; `db:assert-rating-scale`)
- [ ] RP9 — `_shared` is re-vendored so the `ratings` edge function enforces the
  `0.01`-step / `0–5` rule server-side (accepts `4.82`, rejects `4.825`/`5.1`);
  `check:vendor-sync` passes and all edge functions still boot. (`check:vendor-sync`;
  `test:functions-boot`)
- [ ] RP10 — Rating numbers render via one shared `formatRating` helper with **≥1
  decimal and a 2nd decimal only when non-zero** (`5.0`, `4.8`, `4.82`, `0.0`),
  used by the Rate readout, the `StarRating` `showValue` label + a11y text (and so
  the feed card, post detail, and profile Top-5 that already pass `showValue` — no
  change to those call sites). Existing one-decimal renders are unchanged. (unit
  tests — `mobile`: `formatRating(5)→"5.0"`, `(4.8)→"4.8"`, `(4.82)→"4.82"`)
- [ ] RP11 — No stale "0.1 step / one-decimal only" language remains in executable
  areas: the `RatingValueSchema` refine message reads "multiple of 0.01" (asserted
  in a test) and the `validators`/`types` `rating.ts` doc comments describe "0–5,
  0.01 precision (drag snaps to 0.1, typed entry allows 0.01)". (test on the
  message + typecheck)
- [ ] RP12 — Full repo suite is green: `lint`, `typecheck`, `prettier --check`, and
  all workspace `test` scripts (including the `@legible/validators` and `mobile`
  suites) exit 0, with `check:vendor-sync`, `test:functions-boot`, `db:reset`, and
  both DB assertions passing. (VERIFY automated set)
