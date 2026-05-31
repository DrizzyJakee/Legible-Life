# ACCEPTANCE: continuous-rating-scale

Every item is independently verifiable and gets a checkbox the `/goal` loop ticks.
Item → proof is noted in parentheses; the automated commands live in `VERIFY.md`.

- [ ] CR1 — `RatingValueSchema` **accepts** `0`, `0.1`, `0.3`, `2.9`, `4.7`, `5.0`
  and **rejects** `-0.1`, `5.1`, `4.75`, `4.87`, `NaN`. (unit test —
  `@legible/validators`)
- [ ] CR2 — The tenth-step check is **float-tolerant**: the binary-inexact tenths
  `0.3`, `2.9`, `4.7` are accepted (an exact-equality `Math.round(n*10)===n*10`
  check would reject them). Explicit test cases assert this. (unit test —
  `@legible/validators`)
- [ ] CR3 — `CreateRatingRequestSchema` and `UpdateRatingRequestSchema` accept
  `ratingValue: 4.7` and `ratingValue: 0`, and reject `4.75` and `5.1`. (unit test —
  `@legible/validators`)
- [ ] CR4 — Pre-existing half-step values (`0.5`, `4.5`, `5.0`) still validate, so
  historical rows and fixtures remain valid (back-compat, no backfill). (unit test —
  `@legible/validators`, existing `ratingFixture` unchanged)
- [ ] CR5 — The new migration applies cleanly via `db:reset` on top of all prior
  migrations, and the `ratings.rating_value` CHECK now **accepts** `0.0` and `4.7`
  and **rejects** `5.1` and `-0.1` at the DB layer. (`db:reset`; DB-boundary detail
  per VERIFY → Open)
- [ ] CR6 — `StarRating` renders a fractional value (`4.7`) as **partial fill** on
  the boundary star (~70% of the 5th star), not snapped to `4.5` or `5.0`. (unit
  test — `mobile`)
- [ ] CR7 — `StarRating` shows the one-decimal numeric label (e.g. "4.7") wherever a
  rating is displayed: feed card, profile, post detail, and the Rate screen. (unit
  tests — `mobile`)
- [ ] CR8 — The Rate screen opens with **no rating selected** and **Publish
  disabled**, with an empty/placeholder readout. (unit test — `mobile`)
- [ ] CR9 — On the Rate screen, a drag/tap sets a value **rounded to the nearest
  0.1**, the live readout reflects it, and Publish becomes enabled. (unit test —
  `mobile`)
- [ ] CR10 — Publishing sends the exact `0.1`-rounded `ratingValue` in the
  `createRating` request body. (unit test — `mobile`, request-body assertion)
- [ ] CR11 — `StarRating` input exposes `adjustable` accessibility semantics with
  value text "X.X of 5" and `0.1` increment/decrement. (unit test — `mobile`)
- [ ] CR12 — No stale "0.5 / half-step" language remains in executable areas: the
  `RatingValueSchema` refinement message reads "multiple of 0.1" (asserted in a
  test), and the doc comments in `types/rating.ts` + `validators/rating.ts` describe
  "0–5 in 0.1 steps". (unit test on the message + typecheck)
- [ ] CR13 — Full repo suite is green: `lint`, `typecheck`, `prettier --check`, and
  all workspace `test` scripts (including the `@legible/validators` tenth-step suite
  and the `mobile` `StarRating`/Rate suites) exit 0. (VERIFY automated set)
