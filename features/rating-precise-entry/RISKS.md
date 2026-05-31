# RISKS: rating-precise-entry

## Risks

- **`measureInWindow` async timing on the drag fix.** — likelihood: med — impact:
  med — **mitigation:** capture the row's window-left into a ref on `onLayout` (fires
  before any touch) **and** re-measure on `onResponderGrant` (handles the bottom-sheet
  slide-in / scroll reposition). The grant handler also rates at its own touch point,
  so the first frame is correct even if a re-measure callback lands a tick later. Keep
  `ratingFromX` pure and unit-tested so the math is proven independent of the native
  measurement.
- **Altering a column type under an existing CHECK + triggers.** — likelihood: low —
  impact: med — **mitigation:** `numeric(3,1)` → `numeric(3,2)` is an implicit
  widening cast (no `USING` needed); Postgres re-validates the retained CHECK
  automatically and seed rows (`4.0`/`4.5`/`5.0`) cast losslessly. Proven by
  `db:reset` + `db:assert-rating-precision` (scale = 2) + `db:assert-rating-scale`
  (bounds intact).
- **Float precision at 0.01.** — likelihood: med — impact: med — **mitigation:**
  hundredths are not binary-exact, so the step refine uses an absolute tolerance
  `Math.abs(n*100 - Math.round(n*100)) < 1e-9` (same class of bug the tenth-step rule
  already guards). The editable field rounds parsed input with
  `Math.round(x*100)/100` before setting state, so `4.82` never leaks `4.8200000001`.
- **Reversing a locked decision (two-decimal precision).** — likelihood: n/a —
  impact: low — **mitigation:** record the reversal in `DECISIONS.md` at handoff with
  the rationale (user-requested; drag stays coarse 0.1, typing adds 0.01) so the
  history is explicit and not mistaken for drift.
- **Stale `.toFixed(1)` call sites showing `4.8` for a stored `4.82`.** —
  likelihood: med — impact: low — **mitigation:** route every rating-number display
  through the single `formatRating` helper; the PLAN enumerates the call sites and
  RP10 unit-tests them.

## Edge cases

- Typed `5` / `5.0` / `5.00` → all normalize to `5`; `5.01` clamps to `5`.
- Typed `0`, `0.00`, empty string → `0` is a valid published rating; empty leaves
  the rating unset (Publish disabled), distinct from `0`.
- More than two decimals typed (`4.825`) → rounded to `4.83` (2 dp) on commit, never
  sent raw; the validator independently rejects a raw `4.825`.
- Leading `.` / `4.` / multiple dots / non-numeric → parsed defensively; invalid
  intermediate states don't crash and don't enable Publish.
- Dragging then typing then dragging → last interaction wins; field and stars never
  diverge.
- A `numeric(3,2)` value at the boundary (`5.00`) fits precision 3; values can't
  exceed `9.99` structurally, and the CHECK caps at `5`.

## Security concerns

- Input validation is the security boundary: the re-vendored `RatingValueSchema`
  makes the `ratings` edge function reject out-of-range / >2dp values server-side via
  `safeParse` — the client clamp is UX, not the gate. No authn/authz change, no PII,
  no new surface.

## Performance concerns

- None. Single-row insert/update; no aggregate or query-shape change. `measureInWindow`
  runs only on layout + drag start, not per move frame (move uses `pageX` + the cached
  ref).

## Operational concerns

- `db:reset` re-seeds and restarts the local stack (logs out anyone using it,
  reverts live patches) — same heads-up as prior DB-touching features
  (`M-supabase-services-up`). The seed's auth-user sign-in fix is durable, so a fresh
  seed still yields a working login.
- Migration is forward-only widening; rollback leaves the column at `numeric(3,2)`
  (re-narrowing would round/lose any 2-dp rows already written).
