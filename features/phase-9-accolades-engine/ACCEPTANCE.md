# ACCEPTANCE: phase-9-accolades-engine

Decomposes project **K1–K6** into independently verifiable items. Each maps to a
VERIFY command or a clearly-labeled manual check. `/goal` ticks an item only when
its check passes.

- [ ] P9a — **Shared DTOs + rule schema.** `@legible/types` + `@legible/validators`
  define `AccoladeRule` (single-kind + compound `requirements[]`),
  `AccoladeRequirementProgress`, `AccoladeOverviewItem`, `AccoladeOverview`
  (`items`, `totalEarned`, `allPct: number|null`, `friendsPct: number|null`),
  `AccoladeDetail`, and extend `AccoladeDefinition` with `family`. Compile with no
  `any`; Zod accept/reject tests cover a compound rule, an unknown rule kind, a
  negative threshold, and `pct` null-vs-number. (K1, K4) → `@legible/types`
  typecheck + `@legible/validators` test.

- [ ] P9b — **Definitions + level tables seeded.** Migration `0031` adds
  `accolades.family` (backfilled on the six existing rows) and the seed adds
  **Movie Critic L2** (`family='movie_critic'`, `level=2`, compound rule = 75
  movies AND 10 movie reviews) so all seven definitions K1 lists exist, each with
  a level table (`level → xp_threshold`) and contributing requirements.
  `db:reset` + `db:assert-accolades` pass; `db:assert-seed` still passes. (K1)

- [ ] P9c — **Synchronous recalc persists XP state.** `recalculate_accolades(p_user)`
  computes each family's `progress` (current XP), `threshold` (next-level XP
  target), and `level` (highest fully-met level) and upserts `user_accolades`;
  re-running it on unchanged data produces identical rows (idempotent/deterministic).
  (K2) → `test:accolades-engine`.

- [ ] P9d — **Every rule kind evaluates correctly.** `test:accolades-engine` proves
  each kind on fixtures: `rate_count` (movies), `rate_count_any` (restaurant|bar),
  `ranking_count`, `saves_received_from_friends`, `saves_on_low_global_items`, and
  the **compound** Movie Critic L2 (level stays 1 with 75 movies but < 10 reviews;
  reaches 2 only when both are met). (K1, K2) → `test:accolades-engine`.

- [ ] P9e — **Level-up side effects, idempotent.** Crossing a threshold sets
  `earned_at` / bumps `level`, inserts exactly **one** `activity_events` row
  (verb `earned_accolade`, `target_type='accolade'`, `metadata->>'level'`
  correct) and exactly **one** `notifications` row (`type='accolade_earned'`,
  `recipient_id` = the user); a second recalc with no new qualifying activity adds
  **no** new activity/notification rows. (K3) → `test:accolades-engine`.

- [ ] P9f — **Write paths invoke recalc for the right user.** The `ratings`,
  `rankings`, and `engagement` (save) edge runtimes call
  `recalculate_accolades` after their write — for the rater, the creator, and the
  **saved-content owner** respectively. Edge typecheck passes; `test:functions-boot`
  boots all workers including `accolades`; the save→recipient path is proven in
  `test:accolades-engine` (a save raises the recipient's Trusted Reviewer progress,
  not the saver's). (K2) → `supabase typecheck` + `test:functions-boot` +
  `test:accolades-engine`.

- [ ] P9g — **Overview read + total counter.** `accolade_overview(viewer, target)`
  returns the family grid (per-family earned level, progress, threshold) and the
  total **Accolades Earned** = Σ earned levels across families. (K5) →
  `test:accolades-engine` (or `db:assert-accolades` shape) + edge boot.

- [ ] P9h — **Percentile cohort floor.** `accolade_percentiles(target)` returns
  Top X% among all users and Top Y% among friends from earned-accolades count,
  and returns **null** for a cohort with < 10 users having ≥ 1 earned accolade.
  (K6) → `test:accolades-percentile`.

- [ ] P9i — **Detail read.** `accolade_detail(viewer, target, family)` returns
  level, current/next-level `xp_threshold` (progress/threshold), the requirement
  checklist with `x/y` (`have`/`need`) progress, recent milestones (the family's
  `earned_accolade` activity rows), and a next-level reward. (K4) →
  `test:accolades-engine` + edge boot.

- [ ] P9j — **Accolades edge function.** New `supabase/functions/accolades/`
  serves `GET /accolades/me`, `GET /accolades/:family`,
  `GET /profiles/:username/accolades` (other-user, visibility-aware), typechecks
  with no `any`, re-vendors `_shared` in sync, and boots. (K4, K5, K6) →
  `supabase typecheck` + `check:vendor-sync` + `test:functions-boot`.

- [ ] P9k — **Overview screen.** `app/accolades/index.tsx` renders the badge grid,
  the total **Accolades Earned** counter, and the two percentile stats — with the
  percentile **hidden** when null (cohort floor). (K5, K6) → `mobile run test` (RNTL).

- [ ] P9l — **Detail screen.** `app/accolades/[family].tsx` renders the badge,
  current/next level, an XP bar showing `progress / threshold` (e.g.
  `1,250 / 1,500 XP`), the requirement checklist with `x/y`, Recent Milestones,
  and Next Level Reward. (K4) → `mobile run test` (RNTL).

- [ ] P9m — **Profile tab is navigable.** The profile Accolades tab
  (`AccoladesGrid`) links a badge → detail and a header/"See all" → overview;
  empty-state still renders gracefully. (K4, K5) → `mobile run test` (RNTL).

- [ ] P9n — **Percentile hidden-state UI.** When `allPct`/`friendsPct` is null the
  overview shows no misleading percentage (renders a neutral state, not "Top 0%").
  (K6) → `mobile run test` (RNTL).

- [ ] P9o — **Completion sweep.** Full VERIFY command set passes via the
  `verifier` subagent and `diff-reviewer` returns PASS over the whole phase diff;
  every modified file maps to `PLAN.md` Allowed Files. (K1–K6)

## Manual checks (not auto-verified; surfaced at handoff)

- **M-accolades-e2e** — live round-trip via `supabase functions serve` + the
  mobile app: rate enough movies to cross Movie Critic L1, confirm the feed post +
  notification row + overview total increments, open the detail screen (XP bar +
  checklist + milestone), and view another user's overview.
- **M-supabase-services-up** — Docker + local Supabase stack running for the SQL
  gates (standard carry-forward).
