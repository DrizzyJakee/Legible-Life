---
feature: rating-precise-entry
turn: 0
status: in-progress
last_run_at: null
---

# NEXT_SESSION: rating-precise-entry

## What Was Done This Iteration

- Scoped only. SPEC/ACCEPTANCE/VERIFY/RISKS written. No implementation iterations
  have run yet.

## Acceptance Progress

Mirror `features/rating-precise-entry/ACCEPTANCE.md`. Tick items only when verified.

- [ ] RP1 — drag uses absolute `pageX` − row window-left; `ratingFromX` 0.1 + tested
- [ ] RP2 — editable numeric readout sets rating + stars + enables Publish
- [ ] RP3 — typed input clamps to [0,5], rounds to 2 dp, empty → unset
- [ ] RP4 — drag/tap still snaps 0.1 and syncs the field
- [ ] RP5 — publish sends the exact entered value (e.g. 4.82)
- [ ] RP6 — `RatingValueSchema` 0.01 step, float-tolerant, "multiple of 0.01"
- [ ] RP7 — request DTOs accept 4.82/0, reject 4.825/5.1
- [ ] RP8 — migration → `numeric(3,2)`, CHECK retained, seed rows valid
- [ ] RP9 — `_shared` re-vendored, server parity, fns boot
- [ ] RP10 — `formatRating` trims trailing zeros on every rating-number surface
- [ ] RP11 — no stale "0.1 step / one-decimal" language in executable areas
- [ ] RP12 — full repo suite + vendor-sync + fns-boot + db:reset + both asserts green

## Verification Evidence

Most recent verifier run:

```text
Not run.
```

## Diff Review Evidence

Most recent diff-reviewer run:

```text
Not run.
```

## Decisions Made This Iteration

- **Reverses** the `continuous-rating-scale` "two-decimal OUT" decision, per explicit
  user request. New model: **drag snaps to 0.1; typed entry allows 0.01** (2 dp).
- Display rule (default, reversible): rating numbers render via a shared
  `formatRating` with **≥1 decimal, 2nd decimal only when non-zero** (`5.0`, `4.8`,
  `4.82`, `0.0`) — chosen over "trim to integer" so existing 1-dp renders/tests are
  unchanged and only genuinely-2dp values gain a digit.
- Drag fix uses absolute `pageX` − measured row window-left (no new dependency); the
  pure `ratingFromX` is unchanged.
- DB widening `numeric(3,1)` → `numeric(3,2)` (forward-only, lossless cast).

## Blockers / Open Questions

- None. (Display formatting defaulted to trim-trailing-zeros; flag at handoff if a
  different convention is wanted — it's a one-helper change.)

## Next Paste-Prompt

```text
/loop /goal features/rating-precise-entry/ACCEPTANCE.md is fully satisfied, all required automated commands in features/rating-precise-entry/VERIFY.md pass, no files outside features/rating-precise-entry/PLAN.md Allowed Files are modified, diff-reviewer returns PASS, and NEXT_SESSION.md is updated with evidence or stop after 20 turns
```

When status flips to `done`, replace the paste-prompt with `/handoff features/rating-precise-entry`.
