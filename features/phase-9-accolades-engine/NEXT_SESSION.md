---
feature: phase-9-accolades-engine
turn: 5
status: done
last_run_at: 2026-05-30T22:20:00Z
---

# NEXT_SESSION: phase-9-accolades-engine

## What Was Done This Iteration

**Turn 5 — PLAN Step 10 (completion sweep). DONE — 15/15.** Ran the full 17-command
`verifier` → **ALL PASS**; `diff-reviewer` (whole Phase-9 diff) → **PASS** with 4
findings (1 MEDIUM, 3 LOW). Resolved all four: (1) added `rate_count_any` (U3 → 10
restaurants/bars → Food Connoisseur L1) + `ranking_count` (U3 → 3 lists → List
Maker L1) fixtures to `test-accolades-engine.sql`; (2) updated SPEC §Interface to
the as-built routes; (3) extended `profile.test.tsx` to assert the owner badge →
`/accolades/[family]` (family `movie_critic`) nav (P9m integration); (4) added a
`recalcAccolades(viewerId)` after `make_my_version` (clone) in `rankings/runtime.ts`.
Re-ran **verifier → ALL PASS (17/17)** and **diff-reviewer → PASS** (all four
confirmed resolved, no new issues). Ticked **P9o → 15/15**; status → **done**.

**Turn 4 — PLAN Steps 7–9 (mobile API client + overview/detail screens + nav + RNTL).**
`src/api/accolades.ts` (`fetchAccoladeOverview`/`fetchAccoladeDetail`/
`fetchAccoladesByUsername` over `apiFetch`). `app/accolades/index.tsx` (overview:
total **Earned** counter + Top X%/Top Y% percentiles hidden when null + a
pressable badge grid → detail). `app/accolades/[family].tsx` (detail: name, level/
max, XP bar `progress/threshold` with a fill width, requirement checklist `x/y`,
Recent Milestones, Next Level Reward). `AccoladesGrid` gained `onPressBadge`;
`ProfileIdentity` wires the accolades tab → detail (owner only; family derived
from the badge key) + a "See all accolades" → overview; `routes.ts` got
`accoladesHref`/`accoladeDetailHref`. New `src/__tests__/accolades.test.tsx`.
Fixed an `exactOptionalPropertyTypes` error (conditional-spread `onPressBadge`
instead of passing `undefined`).

**Inline gates green:** mobile typecheck clean; **mobile test 12 suites / 59 pass**
(new accolades suite: overview total + percentile hidden-state + numeric
percentiles + badge nav; detail XP bar/checklist/milestone/reward; AccoladesGrid
onPressBadge); lint clean (added a leaf-schema runtime test to satisfy
consistent-type-imports); format:check clean (prettier --write 4 files);
validators **140**; check:vendor-sync OK.

**Turn 3 — PLAN Steps 5–6 (new `accolades` edge fn + write-path recalc hooks).**
New `supabase/functions/accolades/` (4 files, the `search` pattern):
`GET /accolades/me` (overview), `GET /accolades/me/:family` (detail),
`GET /accolades/user/:username` (other-user overview). `types.ts`/`handlers.ts`
typecheck-clean (no captor — Phase 9 has no analytics event); `runtime.ts`
rpc-calls the 0031 fns + shapes the DTOs (totalEarned = Σ earned levels client-side;
percentile null passthrough). Added `accolades/index.ts`+`runtime.ts` to the
tsconfig excludes; re-vendored `_shared` (42 files in sync). Recalc hooks: a
best-effort `recalculate_accolades` rpc in `ratings/runtime.ts` (upsert +
review-PATCH → rater), `rankings/runtime.ts` (createRanking → creator),
`engagement/runtime.ts` (createSave → the `source_user_id` owner, skipping
self-saves) — each swallows errors so the badge never fails the primary write.

**Inline gates green:** `vendor:shared` (42); supabase `typecheck` clean;
`check:vendor-sync` OK; **`test:functions-boot` PASS — all 10 workers boot incl.
`accolades`** (before + after the recalc hooks).

**Turn 2 — PLAN Steps 2–4 (migration `0031` + seed + 3 psql proofs).**
Migration `0031`: `accolades.family` (+ backfill + `(family,level)` index); the
`accolade_requirement_count(user, rule)` per-kind counter + `accolade_req_label`;
`recalculate_accolades(p_user)` (per-family XP/level/threshold upsert + one
`earned_accolade` activity + one `accolade_earned` notification per newly-crossed
level, not-exists-guarded → idempotent); and `accolade_overview` /
`accolade_detail` / `accolade_percentiles` reads. Seed: rewrote the 6 rules into
the uniform `{requirements[], xp_threshold}` shape + `family` + added Movie Critic
**L2** (75 movies AND 10 reviews); aligned the seeded `user_accolades` threshold
to the L2 target. Three psql scripts + `package.json` entries.
Fixed an ambiguous-`family` ref in `accolade_detail` (RETURNS TABLE out-columns
collided with bare table columns → qualified with table aliases).

**Inline gates ALL green:** `db:reset` (31 migrations + seed); **db:assert-accolades
ALL PASS**; **test:accolades-engine ALL PASS** (per-rule recalc; compound L2
gating [75 movies/0 reviews stays L1 with XP full at 750; +10 reviews → L2];
idempotent side effects; **save→recipient** [10 friend low-global saves earn the
RECIPIENT Trusted Reviewer L1 **and** Hidden Gem Finder L1, not the saver];
overview total Σ levels = 4; detail checklist); **test:accolades-percentile ALL
PASS** (all_pct populated at ≥10 global earned; friends_pct null under the <10
floor then non-null at ≥10 friends; zero-earned → null); **db:assert-seed** OK (7
accolades).

**Turn 1 — PLAN Step 1 (shared DTOs + rule schema + validators + tests).**
Extended `@legible/types` `accolade.ts`: added `family?` to `AccoladeDefinition`
(optional → non-breaking for the existing `equals`/`schemas`/`fixtures` consumers)
and added `AccoladeRequirement` (discriminated union over the 5 rule kinds +
`review_count` for the compound L2), `AccoladeRule` (`requirements[]` +
`xp_threshold`, snake_case mirroring the raw DB JSON), and the camelCase API
DTOs `AccoladeRequirementProgress` / `AccoladeMilestone` / `AccoladeOverviewItem`
/ `AccoladeOverview` (`totalEarned` + nullable `allPct`/`friendsPct`) /
`AccoladeDetail`. Mirrored Zod schemas in `validators/accolade.ts`
(`AccoladeRequirementSchema` `discriminatedUnion('kind')`, `AccoladeRuleSchema`,
+ the DTO schemas); kept `AccoladeDefinitionSchema.rule` loose so the Phase-1
consumers don't break. New `__tests__/accolade.test.ts`: 7 `Equals` parity
markers + accept/reject (compound rule, single-kind reqs, unknown kind,
non-positive threshold, percentile null-vs-number, full detail).

**Inline gates green:** `@legible/types` typecheck clean; `@legible/validators`
test **139 pass** (9 new; `equals`/`schemas`/`profile` parity unaffected).

## Acceptance Progress

- [x] P9a — Shared DTOs + rule schema (types + validators). ✓ turn 1 (types
  typecheck + validators 139 tests).
- [x] P9b — Definitions + level tables seeded (`family` + Movie Critic L2). ✓ turn 2.
- [x] P9c — Synchronous recalc persists XP state (idempotent/deterministic). ✓ turn 2.
- [x] P9d — Every rule kind evaluates correctly (incl. compound L2). ✓ turn 2.
- [x] P9e — Level-up side effects (one activity + one notification), idempotent. ✓ turn 2.
- [x] P9f — Write paths invoke recalc for the right user (rater/creator/recipient).
  ✓ turn 3 (SQL save→recipient proven turn 2; edge wiring + boot turn 3).
- [x] P9g — Overview read + total Accolades Earned counter. ✓ turn 2.
- [x] P9h — Percentile cohort floor (null under 10). ✓ turn 2.
- [x] P9i — Detail read (level/XP/checklist/milestones/reward). ✓ turn 2.
- [x] P9j — Accolades edge function (me / me/:family / user/:username). ✓ turn 3.
- [x] P9k — Overview screen (grid + total + percentiles + hidden-state). ✓ turn 4.
- [x] P9l — Detail screen (XP bar + checklist + milestones + reward). ✓ turn 4.
- [x] P9m — Profile Accolades tab navigable into overview/detail. ✓ turn 4.
- [x] P9n — Percentile hidden-state UI. ✓ turn 4.
- [x] P9o — Completion sweep (verifier + diff-reviewer PASS). ✓ turn 5.

## Verification Evidence

Most recent — turn 5 `verifier` subagent, full 17-command VERIFY → **ALL PASS**:

```text
1 install --frozen-lockfile  2 -r list  3 lint  4 typecheck  5 format:check
6 test (validators 140; mobile 12 suites/59)  7 validators test  8 types typecheck
9 mobile test  10 supabase typecheck  11 check:vendor-sync (42 in sync)
12 db:reset (31 migrations + seed)  13 db:assert-accolades ALL PASS
14 db:assert-seed (7 accolades)  15 test:accolades-engine ALL PASS
16 test:accolades-percentile ALL PASS  17 test:functions-boot (10 workers incl. accolades)
-> 17/17 exit 0. Verdict: PASS.
```

## Diff Review Evidence

Most recent diff-reviewer run (turn 5, post-fix re-review):

```text
diff-reviewer (whole Phase-9 diff) -> PASS
All 4 prior findings RESOLVED (rate_count_any/ranking_count fixtures;
SPEC routes; profile P9m nav assertion; make_my_version recalc). No new issues.
Verified clean: SECURITY DEFINER search_path on all 6 fns; no grant-execute
(service-role convention); single accolade_earned notification (no fan-out);
other-user reads = counts/levels only; idempotent not-exists-guarded side
effects; save recalcs recipient + skips self-save; every file maps to PLAN
Allowed Files (no scope creep).
```

## Decisions Made This Iteration

- Uniform `accolades.rule` JSON shape `{ requirements: [...], xp_threshold }`
  (snake_case, SQL-evaluator-friendly); `requirements[0]` is the family's primary
  XP metric, every requirement gates the level. The 6 existing seed rules will be
  rewritten into this shape in Step 3 (db:reset re-seeds, so it's safe).
- `family?` kept optional on `AccoladeDefinition` to avoid editing the
  out-of-Allowed-Files `validators/__tests__/fixtures.ts`.

## Blockers / Open Questions

- None blocking. The nine scope forks in `RISKS.md` §Open questions remain the
  defaulted choices (plan confirmed them).

## Next Paste-Prompt

Phase 9 is **done** (verifier 17/17 + diff-reviewer PASS, 15/15). Handed off;
autopilot advances to Phase 10:

```text
/scope-feature features/phase-10-notifications
```
