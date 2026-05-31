# PLAN: phase-9-accolades-engine

Plan for the accolades engine (project **K1–K6**). Read-only research drove this
inline from the scope context (no `codebase-explorer` spawn): the existing
`accolades`/`user_accolades`/`notifications` tables + the six seeded definitions
(rule JSON already carries `xp_threshold`), the `earned_accolade` activity verb,
the `search` edge function as the read-worker template (index/types/handlers/
runtime with rpc-call-then-hydrate + `makeSearchCaptor`), the `ratings` /
`rankings` / `engagement` write runtimes (recalc hook points — ratings/rankings
emit activity via DB triggers; `engagement.createSave` already derives
`source_user_id` server-side), the `0030` SECURITY-DEFINER SQL idiom
(`language plpgsql … security definer set search_path = public`), the
`test-profile-rls` / `db-assert-profile` psql conventions (`\set ON_ERROR_STOP
on` + `begin…rollback` fixtures / `do $$ … raise exception`), `vendor:shared`
(vendors types/validators/analytics/providers/media), and the mobile surface
(`AccoladesGrid` embedded at `ProfileIdentity`'s accolades tab, `routes.ts`
href helpers, `api/client.ts` `apiFetch`).

## Strategy

Backend-first and **additive**, mirroring the Phase 8 posture. One migration
(`0031`) adds the `accolades.family` discriminator (backfilled) and **five**
SECURITY-DEFINER functions: the `recalculate_accolades(p_user)` evaluator (the
"pure rule evaluator" — interprets each definition's `rule` JSON, upserts
`user_accolades`, and performs the K3 side effects atomically on a level
increase) plus `accolade_overview` / `accolade_detail` / `accolade_percentiles`
reads. The three existing write runtimes gain a single post-write
`recalculate_accolades(...)` rpc call for the affected user. A **new** `accolades`
edge function serves the overview/detail/other-user reads (the `search`
4-file pattern). Mobile adds an overview screen + a detail screen and makes the
existing profile Accolades tab navigable. Build order is pure-TS → migration →
psql proofs → seed → edge fn + hooks → mobile, so each layer is verifiable before
the next; inline gates each turn, with the formal `verifier` + `diff-reviewer`
run at the completion sweep (the Phase 3–8 turn posture).

### Locked decisions (carried from SPEC; resolve the RISKS open questions)

- **Engine = one SQL `recalculate_accolades(p_user uuid)`** (`language plpgsql
  volatile security definer set search_path = public`). Iterates the user's
  families, computes the qualifying count per rule kind over indexed tables,
  derives `progress` (XP = count × `xp_per_unit`), `level` (highest fully-met
  level — compound rules gate on **all** requirements), `threshold` (next level's
  `xp_threshold`), upserts the family-anchored `user_accolades` row, and for each
  newly-crossed level inserts exactly one `activity_events` (verb
  `earned_accolade`) + one `notifications` (`type='accolade_earned'`). Guarded by
  the stored `level` so re-runs are idempotent.
- **Synchronous, affected-user-only invocation** from the edge runtimes:
  `ratings` → rater; `rankings` → creator; `engagement` save → `source_user_id`
  (the saved-content owner — Trusted Reviewer / Hidden Gem credit saves
  *received*). A catalog item-save with no `source_user_id` credits no one.
- **`accolades.family`** column (`movie_critic` / `book_worm` / `food_connoisseur`
  / `list_maker` / `trusted_reviewer` / `hidden_gem_finder`), backfilled; a
  `user_accolades` row is anchored on the family's level-1 `accolade_id`.
- **XP model:** `xp_per_unit = level-1 xp_threshold ÷ level-1 primary threshold`
  (Movie Critic 250÷25 = 10/movie); total **Accolades Earned** = Σ earned levels;
  percentile rank uses that same Σ. Percentile cohorts hide (null) under 10
  users-with-≥1-earned.
- **Reads are public identity** (counts/levels only); no private rating data
  surfaces. Next-Level-Reward is a static per-family string from the definition.

## Allowed Files

`/goal` may edit only the files in this table.

| File | Why it may change | Acceptance link |
| --- | --- | --- |
| `CURRENT.md` | Track active stage, turn, timestamp, activity log | All |
| `features/phase-9-accolades-engine/PLAN.md` | Record scope updates if `/goal` finds a needed file outside this set | All |
| `features/phase-9-accolades-engine/NEXT_SESSION.md` | Turn status, evidence, blockers, next prompt | All |
| `features/phase-9-accolades-engine/ACCEPTANCE.md` | `/goal` ticks acceptance checkboxes | All |
| `features/phase-9-accolades-engine/VERIFY.md` | Record verifier evidence + Last result | All |
| `packages/types/src/accolade.ts` | Extend `AccoladeDefinition` (`family`, richer `rule`); add `AccoladeRule`, `AccoladeRequirementProgress`, `AccoladeOverviewItem`, `AccoladeOverview`, `AccoladeDetail` | P9a |
| `packages/types/src/index.ts` | Re-export the new accolade types | P9a |
| `packages/validators/src/accolade.ts` | New — Zod schemas + the rule discriminated union + constants | P9a |
| `packages/validators/src/index.ts` | Re-export the new schemas | P9a |
| `packages/validators/src/__tests__/accolade.test.ts` | New — `Equals` markers + accept/reject tests | P9a |
| `supabase/migrations/20260530000031_accolades_engine.sql` | New — `accolades.family` + backfill; `recalculate_accolades` + `accolade_overview`/`accolade_detail`/`accolade_percentiles` | P9b–P9i |
| `supabase/seed.sql` | Add Movie Critic L2 definition; position ≥ 1 user near a level-up + percentile supply; keep `db:assert-seed` thresholds intact | P9b |
| `supabase/scripts/db-assert-accolades.sql` | New — `family` col + backfill + 7 definitions + 4 functions exist | P9b, P9g |
| `supabase/scripts/test-accolades-engine.sql` | New — per-rule recalc + compound L2 + XP state + idempotent level-up side effects + save→recipient + overview total + detail checklist | P9c, P9d, P9e, P9f, P9g, P9i |
| `supabase/scripts/test-accolades-percentile.sql` | New — Top X%/Top Y% + < 10-cohort null floor | P9h |
| `supabase/package.json` | 3 new psql script entries (`db:assert-accolades`, `test:accolades-engine`, `test:accolades-percentile`) | P9b–P9i |
| `supabase/functions/accolades/index.ts` | New — Deno entrypoint + router (`/me`, `/:family`, `/profiles/:username/accolades`) | P9j |
| `supabase/functions/accolades/types.ts` | New — gateway ports + context (typechecked) | P9j |
| `supabase/functions/accolades/handlers.ts` | New — pure handler logic returning `AccoladeOverview`/`AccoladeDetail` | P9j |
| `supabase/functions/accolades/runtime.ts` | New — rpc-call the 0031 fns + hydrate; `makeAccoladesCaptor` (excluded from tsc) | P9j |
| `supabase/functions/ratings/runtime.ts` | Add `recalculate_accolades(rater)` after the rating write | P9f |
| `supabase/functions/rankings/runtime.ts` | Add `recalculate_accolades(creator)` after `createRanking` | P9f |
| `supabase/functions/engagement/runtime.ts` | Add `recalculate_accolades(source_user_id)` after `createSave` when a source owner exists | P9f |
| `supabase/functions/_shared/**` | Re-vendored by `vendor:shared` (generated mirror of the packages) | P9a |
| `supabase/functions/tsconfig.json` | Add the new `accolades` `index.ts`/`runtime.ts` to excludes only if it uses a per-file list (else no change) | P9j |
| `supabase/scripts/functions-boot-smoke.sh` | Register `accolades` in the boot list only if the list is hardcoded (else no change) | P9j |
| `apps/mobile/src/api/accolades.ts` | New — `fetchAccoladeOverview`/`fetchAccoladeDetail`/`fetchAccoladesByUsername` | P9k–P9m |
| `apps/mobile/app/accolades/index.tsx` | New — overview screen (grid + total + percentiles + hidden-state) | P9k, P9n |
| `apps/mobile/app/accolades/[family].tsx` | New — detail screen (badge + XP bar + checklist + milestones + reward) | P9l |
| `apps/mobile/src/components/AccoladesGrid.tsx` | Add an `onPressBadge` so the profile grid links into detail | P9m |
| `apps/mobile/src/components/ProfileIdentity.tsx` | Wire the accolades tab grid → detail + a "See all" → overview | P9m |
| `apps/mobile/src/routes.ts` | Add `accoladesHref()` + `accoladeDetailHref(family)` | P9k, P9l, P9m |
| `apps/mobile/src/__tests__/accolades.test.tsx` | New — RNTL for overview (total + percentile hidden-state) + detail (XP bar + checklist + milestones) | P9k, P9l, P9n |
| `apps/mobile/src/__tests__/profile.test.tsx` | Extend: tapping an accolade badge navigates to detail (P9m) | P9m |
| `apps/mobile/jest.setup.ts` | Add a module mock only if a new screen pulls one in | P9k |

## Reused Utilities

| Utility | Used by step | Notes |
| --- | --- | --- |
| `0030` SECURITY-DEFINER idiom (`language plpgsql … set search_path = public`) | 2 | Template for the recalc + read fns |
| `can_view` / `are_friends` (0022/0028) | 2 | Friends cohort for percentile; visibility-safe reads |
| `item_stats` (global rating counts) | 2 | `saves_on_low_global_items` low-global predicate |
| `search` edge fn 4-file pattern + `makeSearchCaptor` | 5 | Template for the `accolades` worker |
| `engagement.createSave` server-derived `source_user_id` | 6 | The save recalc target |
| `test-profile-rls` / `db-assert-profile` psql conventions | 4 | `begin…rollback` fixtures / `do $$ … raise exception` |
| `apiFetch` (`api/client.ts`) | 7 | Mobile API client |
| `AccoladesGrid` / `ProfileIdentity` / `SegmentedControl` / `tokens` | 8 | Overview/detail reuse the existing primitives |
| `routes.ts` `toHref` pattern | 8 | New accolade href helpers |
| `Equals`/`AssertTrue` DTO-parity markers | 1 | Compile-time z.infer ↔ types parity |

## Steps Ordered

### Step 1 — Shared DTOs + rule schema + validators + tests
- Files: `packages/types/src/accolade.ts`, `packages/types/src/index.ts`,
  `packages/validators/src/accolade.ts`, `packages/validators/src/index.ts`,
  `packages/validators/src/__tests__/accolade.test.ts`
- Change: extend `AccoladeDefinition` with `family` + a typed `rule`; add
  `AccoladeRule` (discriminated union over the five kinds + an optional
  `requirements[]` for compound levels), `AccoladeRequirementProgress
  { label, have, need }`, `AccoladeOverviewItem { family, name, iconKey?, level,
  maxLevel, earned, progress, threshold }`, `AccoladeOverview { items,
  totalEarned, allPct: number|null, friendsPct: number|null }`, `AccoladeDetail
  { family, name, level, maxLevel, progress, threshold, requirements,
  recentMilestones, nextLevelReward }`. Zod schemas + `Equals` markers; accept/
  reject tests (compound rule, unknown kind, negative threshold, pct null-vs-number).
- Acceptance link: P9a.

### Step 2 — Migration 0031: family column + recalc + read functions
- Files: `supabase/migrations/20260530000031_accolades_engine.sql`
- Change: `alter table accolades add column if not exists family text`; backfill
  family from the seeded keys; index `(family, level)`.
  `recalculate_accolades(p_user)` — per family: compute the qualifying count
  (`rate_count` movie; `rate_count_any` restaurant|bar; movie-review count for the
  compound L2; `ranking_count`; `saves_received_from_friends` via
  `saves.source_user_id = p_user` ∧ saver is an accepted friend;
  `saves_on_low_global_items` via `source_user_id = p_user` ∧ `item_stats`
  low-global), derive XP/level/threshold, upsert the family-anchored
  `user_accolades`, and for each newly-crossed level insert one `earned_accolade`
  activity + one `accolade_earned` notification (guarded by the stored level).
  `accolade_overview(p_viewer, p_target)`, `accolade_detail(p_viewer, p_target,
  p_family)`, `accolade_percentiles(p_target)` (null per cohort < 10).
- Acceptance link: P9b, P9c, P9d, P9e, P9g, P9h, P9i.

### Step 3 — Seed
- Files: `supabase/seed.sql`
- Change: add the `movie_critic_l2` definition (`family='movie_critic'`,
  `level=2`, compound rule, `xp_threshold` 750); position ≥ 1 seeded user just
  below a level-up (so M-accolades-e2e + the engine test have live data) and
  ensure ≥ 10 users carry ≥ 1 earned accolade for a non-null percentile demo (or
  document the hidden state). Keep `db:assert-seed` thresholds intact (additive,
  `on conflict do nothing`).
- Acceptance link: P9b (supports M-accolades-e2e).

### Step 4 — psql proof scripts + package.json
- Files: `supabase/scripts/db-assert-accolades.sql`,
  `supabase/scripts/test-accolades-engine.sql`,
  `supabase/scripts/test-accolades-percentile.sql`, `supabase/package.json`
- Change: `db-assert-accolades` — `family` col present + backfilled, 7 definitions
  with level tables, the 4 functions exist. `test-accolades-engine`
  (`begin…rollback` fixtures) — each rule kind; compound L2 gating; XP
  `progress`/`threshold`/`level`; **idempotent** re-run (no new activity/
  notification); a friend-save raises the **recipient's** Trusted Reviewer; the
  overview total = Σ levels; the detail checklist `have/need`.
  `test-accolades-percentile` — Top X%/Top Y% from earned count + the < 10 null
  floor. Add the three `docker exec … psql` entries.
- Acceptance link: P9c, P9d, P9e, P9f, P9g, P9h, P9i (+ P9b shape).

### Step 5 — accolades edge function + re-vendor
- Files: `supabase/functions/accolades/{index,types,handlers,runtime}.ts`,
  `supabase/functions/_shared/**`, (`tsconfig.json` / `functions-boot-smoke.sh`
  only if their lists are hardcoded)
- Change: the 4-file `search` pattern. `GET /accolades/me` → `AccoladeOverview`
  (self); `GET /accolades/:family` → `AccoladeDetail` (self); `GET
  /profiles/:username/accolades` → `AccoladeOverview` (other user). Runtime
  rpc-calls the 0031 fns + hydrates badge metadata + `makeAccoladesCaptor`.
  Re-vendor `_shared`.
- Acceptance link: P9j; `test:functions-boot`.

### Step 6 — Write-path recalc hooks
- Files: `supabase/functions/ratings/runtime.ts`,
  `supabase/functions/rankings/runtime.ts`,
  `supabase/functions/engagement/runtime.ts`
- Change: after the rating insert → `client.rpc('recalculate_accolades', { p_user:
  raterId })`; after `createRanking` → recalc the creator; after `createSave`,
  when a `source_user_id` was derived → recalc that owner. Best-effort: a recalc
  error must not fail the user's write (log + continue), since the badge is
  secondary to the primary action.
- Acceptance link: P9f.

### Step 7 — Mobile API client
- Files: `apps/mobile/src/api/accolades.ts`
- Change: `fetchAccoladeOverview(token)` → `AccoladeOverview`,
  `fetchAccoladeDetail(token, family)` → `AccoladeDetail`,
  `fetchAccoladesByUsername(token, username)` → `AccoladeOverview`, over `apiFetch`.
- Acceptance link: P9k–P9m (data layer).

### Step 8 — Mobile screens + navigation
- Files: `apps/mobile/app/accolades/index.tsx`,
  `apps/mobile/app/accolades/[family].tsx`,
  `apps/mobile/src/components/AccoladesGrid.tsx`,
  `apps/mobile/src/components/ProfileIdentity.tsx`, `apps/mobile/src/routes.ts`,
  `apps/mobile/jest.setup.ts`
- Change: overview screen (grid + total Earned counter + the two percentile stats,
  hidden when null); detail screen (badge, current/next level, XP bar
  `progress / threshold`, requirement checklist `have/need`, Recent Milestones,
  Next Level Reward); `AccoladesGrid` gains `onPressBadge`; `ProfileIdentity`
  wires the accolades tab → detail + a "See all" → overview; add the href helpers.
- Acceptance link: P9k, P9l, P9m, P9n.

### Step 9 — Mobile RNTL tests
- Files: `apps/mobile/src/__tests__/accolades.test.tsx`,
  `apps/mobile/src/__tests__/profile.test.tsx`
- Change: overview renders the grid + total + percentile, and **hides** the
  percentile when null (P9k/P9n); detail renders the XP bar + `x/y` checklist +
  milestones + reward (P9l); profile accolade badge tap → detail (P9m). Mock
  `src/api/accolades` like the existing tests.
- Acceptance link: P9k, P9l, P9m, P9n.

### Step 10 — Completion sweep
- Files: (no code) `features/phase-9-accolades-engine/{ACCEPTANCE,VERIFY,NEXT_SESSION}.md`,
  `CURRENT.md`
- Change: run the full 16-command VERIFY set via `verifier`; run `diff-reviewer`
  over the whole diff; fix any actionable finding (or move it back into this
  PLAN). Tick remaining items; record evidence.
- Acceptance link: P9o.

## Test Plan

| Test file or command | Coverage | Acceptance |
| --- | --- | --- |
| `packages/validators/src/__tests__/accolade.test.ts` | Rule union + DTO parity + accept/reject | P9a |
| `supabase/scripts/db-assert-accolades.sql` | `family` + 7 defs + 4 fns | P9b, P9g |
| `supabase/scripts/test-accolades-engine.sql` | Per-rule recalc, compound L2, XP, idempotent side effects, save→recipient, overview total, detail checklist | P9c–P9i |
| `supabase/scripts/test-accolades-percentile.sql` | Percentile + < 10 null floor | P9h |
| `supabase/scripts/functions-boot-smoke.sh` (`test:functions-boot`) | `accolades` worker boots | P9j |
| `apps/mobile/src/__tests__/accolades.test.tsx` | Overview total + percentile hidden-state; detail XP bar/checklist/milestones | P9k, P9l, P9n |
| `apps/mobile/src/__tests__/profile.test.tsx` | Accolade badge → detail nav | P9m |

## Verification Sequence

1. `pnpm install --frozen-lockfile`
2. `pnpm -r list`
3. `pnpm run lint`
4. `pnpm run typecheck`
5. `pnpm run format:check`
6. `pnpm run test`
7. `pnpm --filter @legible/validators run test`
8. `pnpm --filter @legible/types run typecheck`
9. `pnpm --filter mobile run test`
10. `pnpm --filter supabase run typecheck`
11. `pnpm --filter supabase run check:vendor-sync`
12. `pnpm --filter supabase run db:reset`
13. `pnpm --filter supabase run db:assert-accolades`
14. `pnpm --filter supabase run db:assert-seed`
15. `pnpm --filter supabase run test:accolades-engine`
16. `pnpm --filter supabase run test:accolades-percentile`
17. `pnpm --filter supabase run test:functions-boot`

(These mirror `VERIFY.md` exactly — no normalization was needed; the three psql
scripts + their `package.json` entries are authored in Step 4.)

## Rollback Plan

Additive only. Reverting the `accolades` edge fn + the recalc call sites in
`ratings`/`rankings`/`engagement` + migration `0031` (drop the `family` column +
the four functions) restores Phase-8 behavior. No existing read path
(feed/search/lists/ratings/profiles) changes shape, so a revert cannot regress a
prior phase; the recalc side effects only ever add `earned_accolade` activity /
`accolade_earned` notification rows for the actor.

## Deferred Work

- Notifications inbox/push (Phase 10), admin recalc route (Phase 11), background/
  queued recalc (post-MVP), accolade families beyond K1, the PostHog event sweep
  (Phase 12).
- If the 20-turn brake nears, the **detail-screen polish** (Recent Milestones +
  Next Level Reward copy, P9l tail) is the trimmable item — the engine + side
  effects + overview carry the bulk of K1–K6.
