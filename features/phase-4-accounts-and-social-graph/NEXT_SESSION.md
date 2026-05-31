---
feature: phase-4-accounts-and-social-graph
turn: 7
status: done
last_run_at: 2026-05-29T13:55:00Z
---

# NEXT_SESSION: phase-4-accounts-and-social-graph

## What Was Done This Iteration

Turn 7 — **PLAN Step 13 + Step 14 landed; completion iteration. DONE.**

- **Step 13 (block/mute):** added `GET /blocks` + `GET /mutes` to the `social`
  edge fn (`listBlocked`/`listMuted` ports + handlers + runtime); `src/api/social.ts`
  `fetchBlocked`/`fetchMuted`; new `src/components/ConfirmDialog.tsx` (controlled,
  RNTL-testable); new `app/blocked.tsx` (Unblock/Unmute management list); added
  Mute + Block actions to the Friends rows, **Block gated behind `ConfirmDialog`**.
  New `src/__tests__/block-mute.test.tsx` (block-confirm gate + cancel path +
  unblock/unmute).
- **Step 14:** Apple-provider note added to `.env.example`.
- **Formal gate:** `verifier` ran all 14 VERIFY commands → **ALL PASS**.
  `diff-reviewer` → BLOCK (1 MEDIUM + 1 LOW); both fixed this iteration:
  - MEDIUM — `signInWithApple` re-fired `account_created` for returning Apple
    users (Apple id-token exchange creates-or-signs-in). Fixed in `useAuth.ts`:
    emit only when `fetchMe` finds no profile (new account). Email path
    unchanged/correct.
  - LOW — P4n's blocked-viewer exclusion was proven only via `can_view()`. Fixed
    in `test-social-rls.sql`: seed A's PUBLIC rating, positive-control that a
    non-blocked stranger reads it, and assert the blocked viewer E reads **zero**
    rows for it + its activity_event through an actual authenticated RLS SELECT.
  - **Re-review verdict: PASS.** Full 14-command VERIFY set re-run post-fix → ALL PASS.

**Phase 4 is complete: 24/24 acceptance items ticked; verifier 14/14 PASS;
diff-reviewer PASS.** Next: `/handoff`.

## Acceptance Progress

All items verified.

- [x] P4a — Sign-up creates an account + profile; new user lands on own profile (B1). **[signup/username screens + auth gate (RNTL) + server profile-creation path (`test:social-rls` P4c/P4f) compose the flow; live end-to-end + the <90s budget are the manual `M-auth-e2e`.]**
- [x] P4b — Sign in with Apple wired (simulator + handler automated; device manual `M-siwa-device`).
- [x] P4c — Username validated server-side: 3–20, `^[a-z0-9_]+$`, unique (B3).
- [x] P4d — Profile edit persists display_name/bio/avatar/default_visibility + re-renders (B4).
- [x] P4e — Avatar flows through the Phase 2 media pipeline (finishes B1 avatar-via-media).
- [x] P4f — `GET /me` + minimal `GET /profiles/:username` (header + counts), can_view-scoped.
- [x] P4g — Friend request/accept/reject/cancel → mutual `accepted` row (C1).
- [x] P4h — Simultaneous/crossed requests collapse to one friendship row.
- [x] P4i — Follow/unfollow idempotent, self-reject (C2).
- [x] P4j — Suggestions ≤ 25 excluding self/connected/pending/blocked + fallback (C3).
- [x] P4k — `GET /social/friends` + `GET /social/following` lists.
- [x] P4l — Block hides content + cleans up friendship/follow edges both ways (C4).
- [x] P4m — Mute is a one-way feed/suggestion filter, no edge change, no notice (C4).
- [x] P4n — `are_friends` / `can_view` + friend-aware RLS rewrite on ratings/activity_events.
- [x] P4o — Auth-gated routing `(auth)` vs `(tabs)` + persisted session.
- [x] P4p — Real Profile tab + edit screen (replaces Phase 1 placeholder).
- [x] P4q — Friends & Suggestions surface (accept/reject/follow/add).
- [x] P4r — Block/mute management UI with destructive-action confirmation on block.
- [x] P4s — New DTOs + Zod schemas accept valid / reject invalid.
- [x] P4t — `account_created` / `profile_completed` / `first_friend_added` emit once via stub captor (O2).
- [x] P4u — New `profiles`/`me` + `social` edge functions typecheck under Deno tsconfig.
- [x] P4v — Migrations apply + `db:assert-social` passes.
- [x] P4w — `test:social-rls` passes (friend/follow/suggest/block/mute/visibility).
- [x] P4x — Repo-wide gates green incl. mobile RNTL suite.

**Progress: 24 of 24 ticked.**

## Verification Evidence

`verifier` subagent, all 14 required commands (turn 7), then **re-run in full
after the two diff-reviewer fixes** — ALL PASS:

```text
 1 pnpm install --frozen-lockfile            OK
 2 pnpm -r list --depth -1                    OK (11 workspaces)
 3 pnpm run lint                              OK
 4 pnpm run typecheck                         OK
 5 pnpm exec prettier --check .               OK
 6 pnpm run test                              OK (providers 13, validators 62, mobile 22, …)
 7 pnpm --filter @legible/validators run test OK (62)
 8 pnpm --filter @legible/analytics run test  OK (6)
 9 pnpm --filter @legible/types run typecheck OK
10 pnpm --filter mobile run test              OK (6 suites / 22 tests; --forceExit clean)
11 pnpm --filter supabase run typecheck       OK
12 pnpm --filter supabase run db:reset        OK (22 migrations + seed)
13 pnpm --filter supabase run db:assert-social OK
14 pnpm --filter supabase run test:social-rls  OK (P4c/e/f/g/h/i/j/k/l/m/n incl. blocked-viewer RLS)
```

No regression: the Phase 2/3 SQL gates (`db:assert-schema`/`seed`/`media`/`ratings`,
`test:media-rls`, `test:ratings-rls`) still pass under the `can_view` RLS rewrite
(verified turn 2 + by the diff-reviewer).

## Diff Review Evidence

```text
diff-reviewer (turn 7): BLOCK — MEDIUM (apple account_created re-fires) + LOW
(P4n blocked-viewer proven only via can_view()). Both fixed; re-review PASS.

/handoff verifier (final): ALL 14 PASS (stack healthy).
/handoff diff-reviewer (final): PASS. 3 LOW non-blocking follow-ups:
  1) upsertFriendRequest returns {created:false}/200 for a blocked pair instead
     of 409 (tsc-excluded runtime glue; trigger still blocks the edge; no leak).
  2) db-assert-social asserts the new policy names exist but not that the policy
     *body* references can_view (behaviorally proven in test-social-rls P4n).
  3) .expo/types/router.d.ts + tsconfig.json + expo-env.d.ts are generated /
     earlier-phase files outside Allowed Files; .expo/ is gitignored (confirmed).
Security verified clean: can_view excludes blocked viewers in every non-owner
branch; self-target guards on friend/follow/block/mute; anon-key-only client.
```

## Decisions Made This Iteration

- **Block gated by a controlled `ConfirmDialog`** (returns null when hidden, so
  it is deterministically RNTL-testable) — mute is non-destructive (no confirm).
- **Added `GET /blocks` + `GET /mutes`** to back the management list (unblock/unmute).
- **Apple `account_created` now fires once** — gated on the absence of a profile
  after the id-token exchange (diff-reviewer MEDIUM fix).
- **P4n now proves block-exclusion through real RLS** (authenticated SELECT as
  the blocked viewer), not just `can_view()` (diff-reviewer LOW fix).

## Blockers / Open Questions (carry to `/handoff`)

These do not block the automated gate; surface them at handoff:

- **Manual checks (not automatable here):** `M-siwa-device` (real device +
  TestFlight SIWA), `M-auth-e2e` (live signup → username → profile + avatar +
  friend-accept + activation events + the <90s budget for P4a), `M-block-mute-e2e`
  (live block edge-cleanup + content-hiding; mute filter). `M-supabase-services-up`
  for the SQL gates.
- **B-apple-developer-account** + **B-supabase-auth-apple-config** — required for
  live SIWA on device/TestFlight (the device half of B2 / `M-siwa-device`).
- **Suggestions cold-start fallback** is implemented but exercised only by
  `M-auth-e2e` (the SQL test proves the FoF path + exclusions + the ≤25 cap).

## Next Paste-Prompt

Phase 4 handed off 2026-05-29 (verifier 14/14 PASS; diff-reviewer PASS). Next
roadmap phase is **Phase 5 — feed & post detail**:

```text
/scope-feature features/phase-5-feed-and-post-detail
```
