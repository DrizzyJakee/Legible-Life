# SPEC: phase-9-accolades-engine

> Scoped autonomously by `/autopilot` (2026-05-30) from `ROADMAP.md` §Phase 9,
> `project/ACCEPTANCE.md` **K1–K6**, the design doc
> (`legible_life_agentic_context_v1_1.md` §10 Accolades / §14 Accolades Engine /
> §15 Notifications / §18 API), and the Phase 8 docs as the structural pattern.
> No interview. Defaulted forks are recorded in `RISKS.md` §Open questions for a
> human to audit; the read/visibility, engine-location, and XP-model decisions are
> locked below.

## Problem

Phases 1–8 seeded six accolade **definitions** (`accolades` table) and read
existing `user_accolades` rows read-only on the profile Accolades tab
(`AccoladesGrid`), but there is **no engine**: nothing recalculates a user's XP
when they rate, list, or receive a save; nothing awards levels, emits the
`earned_accolade` activity event, or creates the `accolade_earned`
notification; and there is no overview/detail UI or percentile ranking. Phase 9
builds the full accolades vertical so behavior turns into earned, levelled badges
with visible progress.

## Goals

- Seed/define the full MVP accolade set with **level tables** and contributing
  requirements: **Movie Critic L1 + L2**, Book Worm L1, Food Connoisseur L1, List
  Maker L1, Trusted Reviewer L1, Hidden Gem Finder L1 (**K1**).
- A **rule-based, pure evaluator**: a single deterministic recalc that interprets
  each definition's `rule` JSON against the user's current counts and persists XP
  state to `user_accolades` (`progress`/`threshold`/`level`) — with per-rule unit
  coverage (**K2**).
- **Synchronous recalc** for the affected user on every rating / list / save
  event (**K2**).
- Crossing a level threshold sets `earned_at` / bumps `level`, writes one
  `activity_events` row verb `earned_accolade`, and creates one
  `accolade_earned` `notifications` row — **idempotently** (**K3**).
- **Detail UI**: badge, current/next level, XP bar (e.g. `1,250 / 1,500 XP`),
  requirement checklist with `x/y` progress, Recent Milestones, Next Level Reward
  (**K4**).
- **Overview UI**: badge grid, a total **Accolades Earned** counter = Σ earned
  levels (**K5**), and **Top X% Among All Users** + **Top Y% Among Friends**,
  hidden when the cohort has < 10 users with ≥ 1 earned accolade (**K6**).

## Non-goals

- Notifications inbox UI / push delivery / per-category prefs — **Phase 10** (L1–L4).
  Phase 9 only *writes* the `accolade_earned` notification row.
- Background/queued recalc — design says synchronous for MVP; the move-to-queue
  trigger is documented in `RISKS.md`, not built.
- Admin "recalculate accolades" route — **Phase 11** (M4). Phase 9 exposes the
  recalc as an internal SQL function the write paths call; no admin surface.
- New accolade families beyond the seven definitions K1 lists, behavior-inferred
  level rewards, or social-comparison beyond the two K6 percentiles.
- New analytics events — the ROADMAP coverage table assigns Phase 9 **only**
  K1–K6 (no O-event). No `@legible/analytics` change.

## User stories

- As a rater, when I rate my 25th movie, I want Movie Critic L1 to unlock with a
  feed post + a notification, so the app rewards my activity in real time.
- As a list maker, I want to see how many more lists I need for List Maker L1, so
  progress feels legible (`x/y` requirement checklist + XP bar).
- As a profile owner, I want an Accolades overview with my total earned count and
  how I rank vs. everyone / vs. friends, so accolades convey status.
- As a viewer of a small app, I should **not** see a misleading "Top 3%" when
  fewer than 10 people have any accolade, so early-stage percentiles aren't noise.

## Data model

All changes are **additive**. No existing column is dropped or retyped.

### Existing (Phase 1), reused as-is

- `accolades(id, key unique, name, description, category, level int, rule jsonb,
  icon_key, created_at)` — one row **per (family, level)**.
- `user_accolades(user_id, accolade_id, progress int, threshold int, level int,
  earned_at, updated_at, primary key (user_id, accolade_id))`.
- `notifications(id, recipient_id, actor_id, type, target_type, target_id,
  metadata jsonb, read_at, created_at)`.
- `activity_events(... verb ..., target_type, target_id, metadata, visibility)` —
  verb `earned_accolade`, `target_type='accolade'`, `target_id=accolades.id`,
  `metadata->>'level'`.

### New (migration `0031`)

- `accolades.family text` — added + backfilled so level rows group into a family
  (`movie_critic`, `book_worm`, `food_connoisseur`, `list_maker`,
  `trusted_reviewer`, `hidden_gem_finder`). Indexed `(family, level)`.
- A `user_accolades` row is keyed per **(user, family-anchor level-1 row)** — the
  L1 `accolade_id` is the family anchor (matches the existing seed). `level` is
  the highest **earned** level (0 = none yet), `progress` = current XP, `threshold`
  = the next level's `xp_threshold` (or the max level's threshold when maxed).
- **Rule JSON, extended (back-compatible).** Existing single-kind rules
  (`rate_count` / `rate_count_any` / `ranking_count` /
  `saves_received_from_friends` / `saves_on_low_global_items`, each carrying
  `threshold` + `xp_threshold`) stay valid. Compound levels (Movie Critic L2 =
  *rate 75 movies AND write 10 movie reviews*) use an optional
  `requirements: [{kind, category?|categories?, threshold}, ...]` array; a
  single-kind rule is treated as a one-element requirement list. Each level row's
  `xp_threshold` is the XP needed to **reach** that level.

### Seed (`seed.sql`, additive)

- Add `movie_critic_l2` (`family='movie_critic'`, `level=2`, compound rule, e.g.
  `xp_threshold` 750) and backfill `family` on the six existing rows.
- Ensure ≥ 1 seeded user is positioned to demo a level-up and the percentile
  stats; keep `db:assert-seed` thresholds intact (additive, `on conflict do nothing`).

## Locked decisions

### Engine location & invocation (resolves the SQL-vs-TS fork)

- The evaluator is **one SQL `SECURITY DEFINER` function**
  `recalculate_accolades(p_user uuid)` that interprets each definition's `rule`
  JSON against the user's live counts, upserts every family's `user_accolades`
  row, and on a level increase performs the K3 side effects in the **same
  transaction** (atomic). Rationale: matches the Phase 3/5/7 write-path-in-SQL
  pattern, keeps recalc + side effects atomic, and is psql-provable per rule
  (the "pure-function rule evaluator with per-rule unit tests" = a deterministic
  function proven by `test:accolades-engine` fixtures). SQL-vs-TS logged as an
  open question for `/plan-feature` to confirm.
- **Invoked synchronously, for the affected user only**, by the existing edge
  write paths after their own write, in-request: `ratings` (rater),
  `rankings` (creator), `engagement` save (the **saved-content owner** — Trusted
  Reviewer / Hidden Gem Finder are about saves *received*, so the recalc target
  is the recipient, not the saver). Explicit invocation (not a DB trigger) keeps
  recalc off the seed path and out of unrelated writes; trigger-vs-call logged as
  an open question.

### XP & level model (documented algorithm — the K-phase analogue of Phase 8's Top Genres)

- A family is its ordered level rows `1..N`. **`progress` (XP)** = the user's
  qualifying count for the family's primary requirement × a fixed
  `xp_per_unit = (level-1 xp_threshold ÷ level-1 primary threshold)` (e.g. Movie
  Critic 250÷25 = 10 XP/movie). `threshold` = the next level's `xp_threshold`
  (max level's when maxed).
- **`level` (earned)** = the highest level L whose **every** requirement count is
  met (compound rules gate on *all* requirements, not XP alone — Movie Critic L2
  needs both 75 movies and 10 reviews). The XP bar visualizes the primary metric
  toward the next level's `xp_threshold`.
- **Total Accolades Earned (K5)** = Σ of earned `level` across the user's
  families (Movie Critic at L2 contributes 2).
- Deterministic: same inputs → identical `progress`/`threshold`/`level` and
  identical side-effect rows (proven by re-running recalc → no new activity /
  notification rows).

### Read visibility (K6 + other-user overview)

- Earned accolades and the overview grid are **public identity** (like the
  existing read-only `AccoladesGrid`): any authenticated viewer sees another
  user's earned badges and total. Percentile cohorts count **all** users (and the
  target's accepted friends) with ≥ 1 earned accolade; the stat is **omitted**
  when its cohort < 10. No rating-derived private data is exposed by the accolade
  surfaces (counts only, never the underlying private ratings).

## Interface

### SQL (migration `0031`, `SECURITY DEFINER`, `set search_path = public`)

- `recalculate_accolades(p_user uuid)` → void. Upserts all families' progress;
  emits K3 side effects on level increase.
- `accolade_overview(p_viewer uuid, p_target uuid)` →
  `(family, name, icon_key, level, max_level, earned, progress, threshold)` rows
  + the total-earned count is derivable (Σ level).
- `accolade_detail(p_viewer uuid, p_target uuid, p_family text)` → level,
  current/next `xp_threshold`, the requirement checklist `(label, have, need)`,
  recent milestones (the family's `earned_accolade` activity rows), next-level
  reward text.
- `accolade_percentiles(p_target uuid)` →
  `(all_pct numeric|null, friends_pct numeric|null)` — null per cohort when
  < 10 users-with-≥1-earned in that cohort.

### Edge function `supabase/functions/accolades/` (new)

```text
GET /accolades/me                  -> AccoladeOverview (self)
GET /accolades/me/:family          -> AccoladeDetail (self)
GET /accolades/user/:username      -> AccoladeOverview (other user, visibility-aware)
```

(As-built route shapes. The design doc's `/accolades/me` + `/profiles/:id/accolades`
are adapted so the detail and other-user reads stay self-contained inside the
`accolades` worker and never collide with the `profiles` function's namespace.)

Recalc has **no public HTTP route** in MVP; it is the SQL function the write
paths call. (`POST /internal/accolades/recalculate` from the design doc is the
admin Phase-11 surface; out of scope here.)

### Shared DTOs (`@legible/types` + `@legible/validators`)

- `AccoladeRule` (kinds + optional `requirements[]`), `AccoladeRequirementProgress`
  (`{ label, have, need }`), `AccoladeOverviewItem`, `AccoladeOverview`
  (`{ items, totalEarned, allPct: number|null, friendsPct: number|null }`),
  `AccoladeDetail` (`{ family, name, level, maxLevel, progress, threshold,
  requirements, recentMilestones, nextLevelReward }`). Zod schemas + accept/reject
  tests; the existing `AccoladeDefinition` type is extended to carry `family` +
  the richer rule.

### Mobile

```text
app/accolades/index.tsx     -> Accolades overview (grid + total + percentiles)
app/accolades/[family].tsx  -> Accolade detail (badge + XP bar + checklist + milestones + reward)
```

The profile **Accolades tab** (`AccoladesGrid`) becomes navigable: tapping a
badge → detail; a "See all" / header → overview.

## Dependencies

- Libraries: **none new** expected — reads + one additive migration + edge fn
  reusing the established ports/runtime pattern + screens reusing existing
  primitives. `pnpm install --frozen-lockfile` must stay green.
- Services: none new (no external API). Uses the existing Supabase stack.

## Observability

- Logs: the recalc function is pure SQL (no app log). The new `accolades` edge
  worker logs request/looks like the other workers (structured error → Sentry
  breadcrumb via `console.error`, per the repo's pre-Phase-12 convention).
- Metrics/Alerts: none added in this phase (SDK init is Phase 12).

## Deployment

- Feature flag: none.
- Migration: **yes**, additive (`0031`), reversible (drop the new fns + `family`
  column; the write-path call sites revert independently).
- Rollback plan: reverting the `accolades` edge fn + the recalc call sites in
  `ratings`/`rankings`/`engagement` + migration `0031` restores Phase-8 behavior;
  no existing read path changes shape, so a revert cannot regress a prior phase.

## Out of scope / future work

- Notifications inbox/push (Phase 10), admin recalc route + moderation (Phase 11),
  background/queued recalc (post-MVP), accolade families beyond K1, and the
  PostHog event sweep (Phase 12). If the 20-turn brake nears, the **detail
  screen polish** (Recent Milestones + Next Level Reward copy, P9l tail) is the
  trimmable item — the engine + side effects + overview carry the bulk of K1–K6.
