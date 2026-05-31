---
feature: phase-10-notifications
turn: 4
status: done
last_run_at: 2026-05-30T23:55:00Z
---

# NEXT_SESSION: phase-10-notifications

## What Was Done This Iteration

**Phase 10 (notifications, project L1–L4) — DONE, 15/15.** Built the full
notifications vertical over 4 `/goal` turns (backend-first, the Phase 3–9
posture), driven by `/autopilot` Stage C.

- **Turn 1 (PLAN Step 1).** Shared DTOs + validators + the pure
  `buildExpoPushMessages`: `@legible/types` `notification.ts` (NotificationTab/
  Category/Item/Page/Preferences/RegisterPushTokenRequest/PushableNotification/
  ExpoPushMessage + the `PUSH_ELIGIBLE_NOTIFICATION_TYPES` const) + Zod schemas +
  parity-marker tests. types typecheck clean; validators 150.
- **Turn 2 (Steps 2–4).** Migration `0032`: recipient-only RLS on `notifications`
  (closing the 0013 gap) + `pushed_at`; `notification_category(type,target_type)`;
  `notifications_list`/`_unread_count`/`mark_*`; the `notify_on_friendship` +
  `notify_on_follow` triggers + `make_my_version` v2 (`list_remix`);
  `notification_preferences` + `device_push_tokens` (owner RLS); the at-most-once,
  pref-gated `claim_notification_pushes`. Seed §11 (a row per tab, one unread, a
  prefs row). 3 psql proofs + package.json. `db:reset` + all 3 SQL gates +
  `db:assert-seed` green.
- **Turn 3 (Steps 5–6).** New `notifications` edge fn (the accolades 4-file
  pattern: inbox/unread/read/read-all/preferences/push-token) + the shared
  best-effort `dispatchPushes` (claim → `buildExpoPushMessages` → Expo POST),
  wired into `engagement` (comment owner + accolade drain), `social`
  (friend-request addressee), and `ratings`/`rankings` (accolade drain) via a
  cross-function import. tsconfig excludes + re-vendor (44). supabase typecheck +
  vendor-sync + **all 11 workers boot** (incl. the cross-function import).
- **Turn 4 (Steps 7–9).** Mobile: `src/api/notifications.ts`; inbox screen
  (`app/notifications.tsx` — six locked tabs + mark-visible-read-on-open); Settings
  (`app/settings.tsx` — the 3 push toggles); `Bell` unread badge (null-safe
  SessionContext read + a react-query badge child); `src/lib/push.ts` launch
  registration + `PushRegistrar` in `_layout`; `expo-notifications`/`expo-device`
  added (lockfile updated, RNTL-mocked); jest.setup mocks (async-storage +
  supabase + expo-notifications/device). RNTL: notifications/settings/push.
  **mobile 69 (15 suites).**

## Acceptance Progress — 15 / 15

- [x] P10a — Inbox read model + recipient-only RLS. ✓ turn 2.
- [x] P10b — Unread count + mark-read semantics. ✓ turn 2.
- [x] P10c — Bell unread badge + mark-on-open. ✓ turn 4.
- [x] P10d — Tab category mapping (six tabs). ✓ turn 2.
- [x] P10e — Inbox edge function. ✓ turn 3.
- [x] P10f — Missing producers, single-insert (friend_request/accept/follow/list_remix). ✓ turn 2.
- [x] P10g — Six locked tabs in the UI. ✓ turn 4.
- [x] P10h — Push eligibility + idempotent claim. ✓ turn 2.
- [x] P10i — Device-token registry. ✓ turn 2/3.
- [x] P10j — Pure Expo push-message builder. ✓ turn 1.
- [x] P10k — Best-effort dispatch wired in. ✓ turn 3.
- [x] P10l — Preferences persist + gate push. ✓ turn 2/3.
- [x] P10m — Settings screen. ✓ turn 4.
- [x] P10n — Launch-time token registration. ✓ turn 4.
- [x] P10o — Completion sweep (verifier + diff-reviewer PASS). ✓.

## Verification Evidence

Completion-sweep `verifier` subagent → **ALL PASS (17/17)**. See `VERIFY.md`
Evidence Log. Doubles as the handoff verification (no code changed since).

## Diff Review Evidence

`diff-reviewer` (whole Phase-10 working tree) → **PASS**, no actionable findings.
Verified clean: the fan-out invariant (every producer a single insert to one
recipient, `actor <> recipient` guarded); recipient-only RLS + owner-only
prefs/tokens (proven via `set_config` jwt-claim); push eligibility limited to
comment/friend_request/accolade_earned and never likes/saves; `pushed_at`
at-most-once + pref-gate + no-token-no-stamp; SECURITY DEFINER `search_path` on
every new fn; best-effort `dispatchPushes` never throws; every file maps to PLAN
Allowed Files (no scope creep).

## Decisions Made This Iteration

- Cross-function import: `dispatchPushes` lives once in `notifications/runtime.ts`
  and is imported by the 4 originating runtimes (`../notifications/runtime.ts`) —
  the edge container mounts all of `supabase/functions`, so it resolves; proven by
  `test:functions-boot` (all 11 workers boot). Kept DRY rather than 4 inline copies.
- `notification_category(type, target_type)` routes list-comments/likes
  (`target_type='ranking'`) to the **Lists** tab, reusing the existing
  `comment`/`like` producers — so only `friend_request`/`friend_accept`/`follow`/
  `list_remix` needed new producers.
- jest.setup now mocks `src/lib/supabase` (a real client needs a WebSocket Node 20
  lacks) + async-storage + expo-notifications/expo-device — required because `Bell`
  now imports `SessionContext`.

## Blockers / Open Questions

- None blocking. Live iOS push receipt (`M-push-device`) needs an EAS dev build
  (`B-eas-dev-build`) + APNs credentials (`B-apns-credentials`) — a manual check.
  The nine forks in `RISKS.md` §Open questions remain the defaulted choices
  (plan + diff-reviewer confirmed them).

## Next Paste-Prompt

Phase 10 is **done** (verifier 17/17 + diff-reviewer PASS, 15/15). Handed off;
autopilot advances to Phase 11:

```text
/scope-feature features/phase-11-privacy-safety-moderation
```
