# RISKS: phase-9-accolades-engine

## Risks

- **Accolade rule logic creeps and becomes opaque** — likelihood: med — impact:
  med — **mitigation:** keep rules **data-driven** (each definition's `rule` JSON
  declares kind + thresholds + `xp_threshold`); one generic evaluator interprets
  them; per-rule `test:accolades-engine` fixtures pin every kind's behavior. No
  per-accolade bespoke code paths.
- **Synchronous recalc slows the rating/list/save write path** — likelihood: med
  — impact: med — **mitigation:** recalc runs **only for the affected user** over
  indexed counts, in the same transaction as the write; document the
  move-to-background-queue trigger (when p95 of the write paths approaches the
  N5 `POST /ratings` < 1200 ms budget) as the post-MVP escalation. Phase 12 owns
  the budget gate.
- **Double-awarding on re-rating / repeated recalc** — likelihood: med — impact:
  med — **mitigation:** level-up side effects are guarded by the persisted
  `user_accolades.level`; recalc only emits an `earned_accolade` activity +
  `accolade_earned` notification when the computed level **exceeds** the stored
  level. Idempotency is asserted by re-running recalc → zero new rows
  (`test:accolades-engine` P9e).
- **Misleading early-stage percentiles** — likelihood: high (small cohort at
  launch) — impact: low — **mitigation:** the K6 < 10-user cohort floor returns
  null and the UI hides the stat (P9h/P9n).

## Edge cases

- User with zero qualifying activity → all families `level=0`, `progress=0`,
  `totalEarned=0`; overview renders the empty/neutral grid (B5-style).
- Compound level partially met (Movie Critic: 80 movies, 4 reviews) → stays L1;
  XP bar can show full primary progress while the review requirement gates the
  level — the checklist makes the gating requirement visible.
- Re-rating the same movie does not increase the rate-count (unique
  `(user_id, item_id)`), so recalc on an update is a no-op for `rate_count`.
- A save by the **saver** must not move the saver's saves-received accolades; only
  the recipient's. A self-save (if possible) must not count.
- Maxed family (highest level reached) → `threshold` = the max level's
  `xp_threshold`; no further side effects; XP bar shows complete.

## Security concerns

- The recalc + read functions are `SECURITY DEFINER`; they must `set search_path
  = public` and accept explicit user ids (no `auth.uid()` ambiguity), invoked by
  the service-role edge client — matching the Phase 5–8 convention (no
  `grant execute` to anon/authenticated).
- Other-user overview exposes **counts/levels only**, never the underlying private
  ratings; percentile cohorts leak no identities (aggregate only).
- The `accolade_earned` notification's `recipient_id` is the earner only; no
  fan-out (single insert).

## Performance concerns

- Recalc reads per-family counts (ratings by category, reviews, rankings, saves
  received). Reuse existing indexes (`activity_*`, ratings by user/category,
  saves). Avoid N+1: one set-based recalc query per user, not per-family
  round-trips.
- Percentile computation ranks users by earned-count; compute against a cohort
  aggregate (single query with a count floor), not a per-user scan on each read.

## Operational concerns

- Migration `0031` is additive and reversible. The recalc call sites in
  `ratings`/`rankings`/`engagement` are isolated additions; a revert restores
  Phase-8 behavior with no read-shape change to prior phases.
- `_shared` must be re-vendored (`vendor:shared`) for the new `accolades` worker;
  `check:vendor-sync` gates drift.

## Open questions / assumptions (autonomous-scope forks — audit these)

> `/autopilot` defaulted each fork below to the most defensible,
> pattern-consistent option and proceeded. `/plan-feature` should confirm or
> override; none of these block concrete VERIFY commands.

1. **Engine location:** defaulted to a **SQL `SECURITY DEFINER` recalc function**
   (atomic side effects, psql-provable per rule, matches Phase 3/5/7 write paths)
   rather than a TS `packages/accolades` pure evaluator. If plan moves it to TS,
   it adds that package's test command and normalizes VERIFY.
2. **Recalc invocation:** defaulted to **explicit edge-runtime call** after each
   write (keeps recalc off the seed path and out of unrelated writes) rather than
   a DB trigger on ratings/rankings/saves.
3. **Family modeling:** defaulted to an additive **`accolades.family` column**
   (backfilled) rather than deriving family from a `_lN` key suffix.
4. **`user_accolades` keying:** defaulted to **one row per (user, family)**
   anchored on the family's level-1 `accolade_id` (matches the existing seed),
   `level` = highest earned level.
5. **XP-per-unit:** defaulted to `level-1 xp_threshold ÷ level-1 primary
   threshold` (e.g. 10 XP/movie), constant across a family's levels.
6. **Save recalc target:** defaulted to the **saved-content owner** (Trusted
   Reviewer / Hidden Gem Finder measure saves *received*), reading K2's "actor"
   as "the user whose progress the event can change."
7. **Percentile metric:** defaulted percentile rank to the same **Σ earned
   levels** total used for K5, not distinct-family count.
8. **Next Level Reward (K4):** defaulted to a static per-family reward string
   carried on the definition (no economy/unlock system in MVP); plan to confirm
   the source field.
9. **Level set:** only the K1 definitions get multiple levels (Movie Critic L1+L2);
   the other five stay single-level L1 in MVP.
