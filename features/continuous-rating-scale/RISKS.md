# RISKS: continuous-rating-scale

## Risks

- **Float-precision rejection of valid tenths** — likelihood: high (if naive) —
  impact: high — **mitigation:** the tenth-step refinement MUST be tolerance-based
  (`Math.abs(n*10 - Math.round(n*10)) < 1e-9`). The current half-step check
  `Math.round(n*2) === n*2` is exact only because halves are binary-exact; tenths
  (`0.1`, `0.3`, `2.9`, `4.7`) are **not**, so an exact-equality port would silently
  reject legitimate ratings. CR2 pins this with explicit cases.
- **Drag precision on small screens** — likelihood: med — impact: med —
  **mitigation:** map touch-x → nearest `0.1`, clamp to `0..max`, give the star row a
  generous touch height, keep a tap fallback, show a live numeric readout for
  confirmation, and expose `0.1` a11y increments.
- **Display-rounding inconsistency across surfaces** — likelihood: med — impact:
  low — **mitigation:** compute both the star fill and the numeric label from the
  same `value` inside `StarRating` (`toFixed(1)`); no per-call-site formatting.
- **Concurrent edits to `StarRating` with the paused design refresh** — likelihood:
  med — impact: med (merge churn) — **mitigation:** `features/ui-ux-design-refresh`
  built `StarRating` and is paused mid-loop (turn 8). This feature is the active
  owner of `StarRating`/`rate.tsx` while it runs; the design refresh resumes after.
  PLAN lists both files in Allowed Files; do not run the two loops concurrently.
- **Server bypass of the client widget** — likelihood: low — impact: med —
  **mitigation:** the `ratings` edge function validates with the same shared
  `CreateRatingRequestSchema`/`RatingValueSchema`, so a crafted `4.87`/`6`/`-1`
  request is rejected server-side, not just in the UI. CR3 covers the DTO;
  `M-rate-e2e-precision` covers the served path.

## Edge cases

- Exactly `0.0` (valid, intentional) and exactly `5.0` (valid).
- `0.05` / `4.75` / `4.87` (reject — not a tenth); negative; `> 5`; `NaN`/`Infinity`
  (reject).
- Publish attempted with no value set → blocked by the empty-state (Publish
  disabled), not a validation error.
- Editing a rating that currently holds a `0.5`-step value via the new slider → the
  slider represents `4.5` correctly and snaps further drags to the nearest `0.1`.
- Pre-existing `.0`/`.5` rows and the `4.5` test fixtures remain valid (no backfill).

## Security concerns

- **Input validation parity (client + server).** The widened `RatingValueSchema` is
  shared, so the edge function enforces `0–5` tenth-step on the server. No new
  endpoint, auth surface, or secret. Ownership/visibility of ratings is unchanged.

## Performance concerns

- Negligible. Partial-fill via an SVG clip/overlay is cheap; drag uses local
  component state; no extra queries; aggregate `avg`/`round(avg,2)` math is untouched.

## Operational concerns

- **Migration is a CHECK widening (superset) → backward-compatible** and forward-only.
  No backfill, no data migration risk.
- **Rollback:** revert app + validators; **leave the DB constraint widened** — it is a
  harmless superset and cannot be safely re-tightened once any sub-`0.5` /
  non-half-step row exists. Re-add the `0.5` floor only if no such rows have been
  written.
- **Observability blind spot:** none new — `rating_created` keeps its shape (the
  `rating_value` value range just widens).
