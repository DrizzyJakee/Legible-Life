---
feature: phase-5-feed-and-post-detail
turn: 7
status: done
last_run_at: 2026-05-29T17:45:00Z
---

# NEXT_SESSION: phase-5-feed-and-post-detail

## What Was Done This Iteration

Turn 7 — **completion sweep. DONE.** Ran the full 15-command verifier + the
diff-reviewer over the whole Phase 5 diff. diff-reviewer returned **BLOCK** (2
MEDIUM + 2 LOW); all four fixed this iteration; re-review returned **PASS**;
re-ran the full verifier → all 15 PASS. **23/23 acceptance items ticked.**

Fixes applied (all within PLAN Allowed Files):

- **MEDIUM — post detail showed a 200-char snippet, not the full review (G1/P5h).**
  `feed/runtime.ts` `getPost` now fetches the full `ratings.review_text` for
  `reviewText`; the truncated `reviewSnippet` stays feed-card-only.
- **MEDIUM — FYP paginated a score-ordered set with a `(created_at,id)` keyset
  → unstable (F7/P5g).** `feed/handlers.ts` now returns `nextCursor: null` for
  the FYP tab (single scored window in MVP); Friends/Following keep the keyset.
- **LOW — `save_from_friend_activity` (O4) fired for every feed save.**
  `home.tsx` gates that emit on `tab === 'friends'`; `save_created` still always
  fires.
- **LOW — who-liked list exposed blocked-pair users.** `post_liked_by` (migration
  `0025`) adds `and can_view(viewer, r.user_id, 'public')`.

## Acceptance Progress

All **23** items verified (P5a–P5w).

- [x] P5a — Home tabs exactly Friends/Following/FYP, no chips (F1).
- [x] P5b — Friends feed scope (F2).
- [x] P5c — Following feed scope (F3).
- [x] P5d — FYP scoring (§11) + per-card dev explainer (F4).
- [x] P5e — Rating/list/accolade cards + single/2-up/3+-with-`+N` layouts (F5).
- [x] P5f — Server-side feed privacy via can_view (F6).
- [x] P5g — Opaque-cursor pagination, no duplicates (F7).
- [x] P5h — Post detail complete (full review, who-liked, friend-ratings, save, rate-it-too) (G1).
- [x] P5i — Idempotent like/comment/save (G2).
- [x] P5j — Comments one level deep + visibility-scoped (G3).
- [x] P5k — Exactly one notification per like/comment (G4).
- [x] P5l — Save attribution (source_user_id + source_activity_id) (G5).
- [x] P5m — Per-comment heart toggle, optimistic (G6).
- [x] P5n — `feed` edge function (GET /feed, GET /posts/:id).
- [x] P5o — `engagement` edge function (comments/reactions/saves).
- [x] P5p — Full `+` rate-compose flow.
- [x] P5q — "Rate it too" entry (item pre-filled).
- [x] P5r — Feed/post/interaction DTOs + cursor codec.
- [x] P5s — Five engagement events (O3 + O4 partial).
- [x] P5t — Seed renders all 3 card types + feeds FYP.
- [x] P5u — Visibility-aware comments/reactions RLS + FYP fn + flag.
- [x] P5v — Mobile RNTL suite green (9 suites / 32 tests).
- [x] P5w — Repo-wide gates green, no `any`.

**Progress: 23 of 23 ticked. Phase 5 complete.**

## Verification Evidence

Full verifier re-run after the diff-reviewer fixes — **all 15 PASS** (local
Supabase stack up):

```text
pnpm install --frozen-lockfile               PASS
pnpm -r list --depth -1                       PASS (11 workspaces)
pnpm run lint                                 PASS
pnpm run typecheck                            PASS
pnpm exec prettier --check .                  PASS
pnpm run test                                 PASS
pnpm --filter @legible/validators run test    PASS (feed.test + schemas)
pnpm --filter @legible/analytics run test     PASS (5 engagement events)
pnpm --filter @legible/types run typecheck    PASS
pnpm --filter mobile run test                 PASS (9 suites / 32 tests)
pnpm --filter supabase run typecheck          PASS (feed + engagement fns)
pnpm --filter supabase run db:reset           PASS (25 migrations + seed)
pnpm --filter supabase run db:assert-feed     PASS
pnpm --filter supabase run test:feed-rls      PASS (P5b/c/f/g/i/j/k/l/m)
pnpm --filter supabase run test:fyp           PASS (P5d + P5u)
```

No regression: all 8 prior-phase SQL gates (db:assert-schema/seed/media/ratings,
test:media-rls, test:ratings-rls, db:assert-social, test:social-rls) still PASS.

## Diff Review Evidence

```text
diff-reviewer (turn 7, full Phase 5 diff): BLOCK — 2 MEDIUM (post-detail full
review P5h; FYP cursor stability F7/P5g) + 2 LOW (save_from_friend over-count;
who-liked block filter). All four fixed this iteration.
diff-reviewer (re-review): PASS — "All four prior-BLOCK items are resolved … No
regressions found and no scope creep — all edited files are in the PLAN Allowed
Files table." Privacy core confirmed: every feed/post/comment/reaction read
delegates to can_view/can_view_target; notifications are server-trigger-created
(not forgeable); deletes are owner-scoped (no IDOR); save attribution is
server-validated.

/handoff verifier (final, re-run by the verifier subagent): VERIFIER: PASS — all
15 required commands exit 0 (stack up). No prior-phase regression.
/handoff diff-reviewer (final): PASS — privacy/IDOR/notification-forgery all
clean; ONE MEDIUM non-blocking follow-up: engagement createSave trusts the
client's source_user_id instead of deriving it server-side from the source
activity's actor (B-save-attribution-server-derive; integrity of O4 attribution,
not a leak). Recorded in KNOWN_GOTCHAS + DECISIONS for a fast-follow / Phase 11.
```

## Decisions Made This Iteration

- Post-detail renders the **full** review; the 200-char snippet is feed-card-only.
- **FYP is a single scored window in MVP** (no cursor) — a recency keyset cannot
  paginate a score-ordered set; documented + enforced in the handler.
- `save_from_friend_activity` (O4) is **Friends-tab-only**; `save_created` is
  universal.
- `post_liked_by` filters blocked-pair likers via `can_view` (privacy polish on
  top of the Phase 11 audit).

## Blockers / Open Questions (carry to `/handoff`)

These do NOT block the automated gate; surface them at handoff as open manual
checks (like Phase 4's `M-siwa-device`):

- **M-feed-e2e** — the live feed + compose + interaction round-trip on a served
  stack. **Blocked by B-edge-fn-bundling** (below).
- **M-fyp-tuning** — qualitative FYP ranking sanity on seeded data.
- **B-edge-fn-bundling (cross-cutting).** Served Supabase edge workers 503 on
  boot because `deno.json` maps `@legible/*` outside the `supabase/functions`
  container mount. Affects every served function incl. Phase 5's `feed`/
  `engagement`. The automated gate does not depend on it (functions are
  typecheck-only; SQL is psql-proven; mobile mocks the API). Owned by the
  separately-scoped `features/edge-function-package-bundling`; sequence before
  TestFlight.
- **B-supabase-services-up** — local stack up for the SQL gates.
- **B-save-attribution-server-derive (NEW, fast-follow).** `engagement` `createSave`
  must derive `source_user_id` from `target_owner('activity_event', sourceActivityId)`
  rather than trusting the client (+ a forged-attribution `test-feed-rls` case).
  Non-blocking; natural fit for the Phase 11 RLS-safety audit if not done sooner.

## Next Paste-Prompt

Phase 5 handed off 2026-05-29 (23/23; verifier 15/15 PASS; diff-reviewer PASS with
1 MEDIUM non-blocking follow-up). Next roadmap phase is **Phase 6 — Search**:

```text
/scope-feature features/phase-6-search
```
