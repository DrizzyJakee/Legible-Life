# PLAN: phase-10-notifications

Plan for the notifications vertical (project **L1–L4**). Read-only research drove
this inline from the scope context (no `codebase-explorer` spawn): the existing
`notifications` table (`0013`, **no RLS**) + its two indexes; the existing
producers `notify_on_comment` / `notify_on_reaction` (`0024`, the trigger
convention to mirror) and `recalculate_accolades` (`0031`, the `accolade_earned`
insert); the `friendships`/`follows` write paths (`0020`–`0022`) and
`make_my_version` (`0029`) where the missing producers hook; the `accolades` /
`search` edge 4-file pattern (index/types/handlers/runtime, rpc-call-then-hydrate
+ `make*Captor`); the `engagement.createComment` / `social.upsertFriendRequest`
runtimes (push-dispatch hook points) + the `ratings`/`rankings`/`engagement`
recalc hooks already present (the accolade-drain points); `vendor:shared` (vendors
types/validators/analytics/providers/media into `_shared`); the boot smoke's
**auto-discovery** of `functions/*/` (no list edit needed); the `tsconfig.json`
**hardcoded per-file excludes** (needs the new worker added); and the mobile
surface (`Bell.tsx`, `routes.ts` `toHref` helpers, `api/client.ts` `apiFetch`,
`_layout.tsx`, `jest.setup.ts` module mocks like `react-native-maps`).

## Strategy

Backend-first and **additive**, mirroring the Phase 9 posture. One migration
(`0032`) enables recipient-only **RLS on `notifications`**, adds the
`pushed_at` marker + the `notification_category` mapper + the read fns
(`notifications_list` / `_unread_count` / `mark_*`), the **four missing
producers** (`notify_on_friendship` + `notify_on_follow` triggers; a `list_remix`
insert inside a `make_my_version` v2), and the **push** machinery
(`notification_preferences` + `device_push_tokens` tables + the at-most-once,
pref-gated `claim_notification_pushes`). A **new** `notifications` edge function
serves the inbox/prefs/token routes (the `accolades` 4-file pattern). The four
edge runtimes that originate a push-eligible notification (`engagement` comment +
accolade-drain, `social` friend-request, `ratings`/`rankings` accolade-drain) gain
a thin best-effort `dispatchPushes(recipient)` (claim → `buildExpoPushMessages`
[pure, from `@legible/validators`] → POST Expo), swallowing errors like the
Phase 9 recalc hooks. Mobile adds the inbox screen (six tabs + mark-on-open), the
Settings screen (three push toggles), a live unread badge on `Bell`, and
launch-time token registration. Build order: pure-TS → migration → psql proofs →
seed → edge fn + push glue + dispatch hooks → mobile, so each layer is verifiable
before the next; inline gates each turn, with the formal `verifier` +
`diff-reviewer` run at the completion sweep (the Phase 3–9 turn posture).

### Locked decisions (carried from SPEC; resolve the RISKS open questions)

- **Producers = triggers / SQL side effects.** `friend_request` / `friend_accept`
  via `notify_on_friendship` on `friendships` (INSERT pending → addressee; UPDATE
  → accepted → requester); `follow` via `notify_on_follow` on `follows` (→
  followed); `list_remix` inside `make_my_version` v2 (→ source owner). Each is a
  single insert to one recipient, `actor <> recipient` guarded. No fan-out.
- **Push = at-most-once, pref-gated, best-effort.** `claim_notification_pushes`
  returns only `comment`/`friend_request`/`accolade_earned` rows with `pushed_at
  is null` where the category pref is on, stamps `pushed_at`, idempotent.
  `dispatchPushes` is best-effort in the runtime; a failure never fails the
  primary write. Live receipt is `M-push-device`.
- **Prefs = the three L3 categories** (`push_comments`/`push_friend_requests`/
  `push_accolades`, default true), owner-RLS `notification_preferences`.
- **Tab routing by `(type, target_type)`** — `comment`/`like` on `ranking` →
  Lists; on `activity_event` → Comments/Likes. Reuses existing producers.
- **RLS on `notifications` now** (recipient-only; service-role/`DEFINER` writes
  bypass) — closes the 0013 gap ahead of Phase 11's audit.
- **`buildExpoPushMessages` is a pure helper in `@legible/validators`** (vendored
  to `_shared`), unit-tested; the runtime only does claim + POST.

## Allowed Files

`/goal` may edit only the files in this table.

| File | Why it may change | Acceptance link |
| --- | --- | --- |
| `CURRENT.md` | Track active stage, turn, timestamp, activity log | All |
| `features/phase-10-notifications/PLAN.md` | Record scope updates if `/goal` finds a needed file outside this set | All |
| `features/phase-10-notifications/NEXT_SESSION.md` | Turn status, evidence, blockers, next prompt | All |
| `features/phase-10-notifications/ACCEPTANCE.md` | `/goal` ticks acceptance checkboxes | All |
| `features/phase-10-notifications/VERIFY.md` | Record verifier evidence + Last result | All |
| `packages/types/src/notification.ts` | New — `NotificationTab`/`NotificationCategory`/`NotificationItem`/`NotificationPage`/`NotificationPreferences`/`UpdateNotificationPreferencesRequest`/`RegisterPushTokenRequest`/`ExpoPushMessage` DTOs | P10a, P10j, P10l |
| `packages/types/src/index.ts` | Re-export the new notification types | P10a |
| `packages/validators/src/notification.ts` | New — Zod schemas + the push-eligible category const + the pure `buildExpoPushMessages` helper | P10d, P10j, P10l |
| `packages/validators/src/index.ts` | Re-export the new schemas + helper | P10a |
| `packages/validators/src/__tests__/notification.test.ts` | New — `Equals` markers + accept/reject + `buildExpoPushMessages` per type | P10d, P10j, P10l |
| `supabase/migrations/20260530000032_notifications_inbox.sql` | New — RLS + `pushed_at` + category/list/unread/mark fns + producers + prefs/tokens + claim + `make_my_version` v2 | P10a–P10f, P10h, P10i, P10l |
| `supabase/seed.sql` | Add notifications across all tabs (one unread) + a `notification_preferences` row; keep `db:assert-seed` intact | P10a (supports M-notifications-e2e) |
| `supabase/scripts/db-assert-notifications.sql` | New — RLS enabled + recipient policy; `pushed_at`; prefs/tokens tables; the fns/triggers/`make_my_version` v2 exist | P10a, P10f, P10i, P10l |
| `supabase/scripts/test-notifications.sql` | New — tab filter, unread count, mark-read/all + no-op re-mark, recipient-only RLS, the four producers single-insert + self-skip | P10a, P10b, P10d, P10f |
| `supabase/scripts/test-notifications-push.sql` | New — claim eligibility (no likes/saves) + pref gate + idempotent `pushed_at` + token owner-scope | P10h, P10i, P10l |
| `supabase/package.json` | 3 new psql script entries (`db:assert-notifications`, `test:notifications`, `test:notifications-push`) | P10a–P10l |
| `supabase/functions/notifications/index.ts` | New — Deno entrypoint + router (inbox/unread/read/read-all/preferences/push-token) | P10e |
| `supabase/functions/notifications/types.ts` | New — gateway ports + context (typechecked) | P10e |
| `supabase/functions/notifications/handlers.ts` | New — pure handler logic returning `NotificationPage`/prefs | P10e |
| `supabase/functions/notifications/runtime.ts` | New — rpc-call the 0032 fns + hydrate; `dispatchPushes` + `makeNotificationsCaptor` (excluded from tsc) | P10e, P10k |
| `supabase/functions/engagement/runtime.ts` | `dispatchPushes(owner)` after `createComment`; drain after the existing recalc | P10k |
| `supabase/functions/social/runtime.ts` | `dispatchPushes(addressee)` after the friend-request write | P10k |
| `supabase/functions/ratings/runtime.ts` | `dispatchPushes(rater)` after the existing recalc (accolade drain) | P10k |
| `supabase/functions/rankings/runtime.ts` | `dispatchPushes(creator/viewer)` after the existing recalc (accolade drain) | P10k |
| `supabase/functions/_shared/**` | Re-vendored by `vendor:shared` (generated mirror of the packages) | P10e, P10j |
| `supabase/functions/tsconfig.json` | Add `notifications/index.ts` + `notifications/runtime.ts` to the excludes (hardcoded per-file list) | P10e |
| `apps/mobile/src/api/notifications.ts` | New — `fetchNotifications`/`fetchUnreadCount`/`markRead`/`markAllRead`/`fetchPreferences`/`updatePreferences`/`registerPushToken` | P10c, P10e, P10g, P10m |
| `apps/mobile/app/notifications.tsx` | New — inbox screen (six tabs + list + mark-on-open) | P10c, P10g |
| `apps/mobile/app/settings.tsx` | New — Settings screen (three push toggles) | P10m |
| `apps/mobile/src/components/Bell.tsx` | Live unread badge (react-query) + route to inbox | P10c |
| `apps/mobile/src/lib/push.ts` | New — `registerForPushNotifications` (expo-notifications/device, best-effort) | P10n |
| `apps/mobile/app/_layout.tsx` | Register the `notifications`/`settings` routes; launch-time token registration after sign-in | P10n |
| `apps/mobile/src/routes.ts` | Add `notificationsHref()` + `settingsHref()` | P10c, P10m |
| `apps/mobile/src/__tests__/notifications.test.tsx` | New — RNTL: bell badge + clear-on-open, six tabs + filter | P10c, P10g |
| `apps/mobile/src/__tests__/settings.test.tsx` | New — RNTL: push toggles persist | P10m |
| `apps/mobile/src/__tests__/push.test.ts` | New — RNTL/unit: launch registration best-effort (denial never throws) | P10n |
| `apps/mobile/jest.setup.ts` | Mock `expo-notifications` + `expo-device` | P10c, P10n |
| `apps/mobile/package.json` | Add `expo-notifications` + `expo-device` | P10n |
| `pnpm-lock.yaml` | Lockfile updated for the two new deps | P10n |

## Reused Utilities

| Utility | Used by step | Notes |
| --- | --- | --- |
| `notify_on_comment` / `notify_on_reaction` trigger idiom (0024) | 2 | Template for `notify_on_friendship` / `notify_on_follow` |
| `0031` SECURITY-DEFINER idiom (`language plpgsql … set search_path = public`) | 2 | Template for the read/claim fns |
| `target_owner` polymorphic predicate (0023) | 2 | Resolve content owner where needed |
| opaque base64url cursor codec (`@legible/validators`, Phase 5) | 1, 5 | Keyset cursor for `notifications_list` |
| `make_my_version` (0029) | 2 | Replaced by v2 adding the `list_remix` insert |
| `accolades` / `search` edge fn 4-file pattern + `make*Captor` | 5 | Template for the `notifications` worker |
| `buildExpoPushMessages` (pure, new in validators) | 5, 6 | Shared message build; runtime only claims + POSTs |
| existing recalc hooks in `ratings`/`rankings`/`engagement` | 6 | Accolade-drain dispatch sits right after them |
| `apiFetch` (`api/client.ts`) | 7 | Mobile API client |
| `Bell` / `routes.ts` `toHref` / react-query | 8 | Badge + navigation |
| `react-native-maps` jest-mock precedent (Phase 7) | 9 | Mock `expo-notifications`/`expo-device` the same way |
| `Equals`/`AssertTrue` DTO-parity markers | 1 | Compile-time z.infer ↔ types parity |

## Steps Ordered

### Step 1 — Shared DTOs + push-message builder + validators + tests
- Files: `packages/types/src/notification.ts`, `packages/types/src/index.ts`,
  `packages/validators/src/notification.ts`, `packages/validators/src/index.ts`,
  `packages/validators/src/__tests__/notification.test.ts`
- Change: the DTOs in SPEC §Interface; the `PUSH_ELIGIBLE_TYPES` const
  (`['comment','friend_request','accolade_earned']`); the pure
  `buildExpoPushMessages(rows, tokens)` (per-type title/body, `data` carries
  `{ type, targetType, targetId }`); Zod schemas + `Equals` markers; accept/reject
  tests (tab union, prefs, push-token, builder per type + empty-token → []).
- Acceptance link: P10d, P10j, P10l.

### Step 2 — Migration 0032: RLS + reads + producers + push machinery
- Files: `supabase/migrations/20260530000032_notifications_inbox.sql`
- Change: `enable row level security` on `notifications` + recipient-only
  select/update policy; `alter table notifications add column if not exists
  pushed_at timestamptz`; `notification_category(type, target_type)` (`immutable`);
  `notifications_list` (keyset over the recipient/created index, tab via the
  category fn), `notifications_unread_count`, `mark_notifications_read(ids)`,
  `mark_all_notifications_read`; `notify_on_friendship` + `notify_on_follow`
  triggers; `make_my_version` **v2** (= the 0029 body + a `list_remix` insert to
  the source owner, self-skip); `notification_preferences` +
  `device_push_tokens` tables (+ owner RLS); `claim_notification_pushes(recipient)`
  (eligible types ∧ `pushed_at is null` ∧ pref-on → stamp + return rows×tokens).
- Acceptance link: P10a, P10b, P10c (data), P10d, P10f, P10h, P10i, P10l.

### Step 3 — Seed
- Files: `supabase/seed.sql`
- Change: add `notifications` rows for the demo recipient across every tab (a
  rating-like, a rating-comment, a list-comment, a follow, a friend_request, a
  list_remix, an accolade_earned), at least one with `read_at is null`; add a
  `notification_preferences` row (all true). Keep `db:assert-seed` thresholds
  intact (additive, `on conflict do nothing`).
- Acceptance link: P10a (supports M-notifications-e2e).

### Step 4 — psql proof scripts + package.json
- Files: `supabase/scripts/db-assert-notifications.sql`,
  `supabase/scripts/test-notifications.sql`,
  `supabase/scripts/test-notifications-push.sql`, `supabase/package.json`
- Change: `db-assert-notifications` — RLS enabled + recipient policy exists;
  `pushed_at` col; `notification_preferences`/`device_push_tokens` tables; the
  category/list/unread/mark/claim fns + the two triggers + `make_my_version` v2.
  `test-notifications` (`begin…rollback`) — category mapping per `(type,
  target_type)`; unread count; mark-read + mark-all + no-op re-mark; recipient-only
  RLS via `set role authenticated`; each producer inserts exactly one row to the
  right recipient + self-skip. `test-notifications-push` — claim returns only the
  three eligible types, never `like`/`save`; pref-off suppresses; second claim
  returns nothing (`pushed_at`); token upsert owner-scoped. Add the three `docker
  exec … psql` entries.
- Acceptance link: P10a, P10b, P10d, P10f, P10h, P10i, P10l.

### Step 5 — notifications edge function + re-vendor
- Files: `supabase/functions/notifications/{index,types,handlers,runtime}.ts`,
  `supabase/functions/_shared/**`, `supabase/functions/tsconfig.json`
- Change: the 4-file `accolades` pattern. Routes per SPEC §Interface (inbox list +
  unread-count + read + read-all + preferences GET/PATCH + push-token PUT). Runtime
  rpc-calls the 0032 fns, encodes the keyset cursor, exposes `dispatchPushes`
  (claim → `buildExpoPushMessages` → POST Expo) + `makeNotificationsCaptor`. Add
  the worker's `index.ts`/`runtime.ts` to the tsconfig excludes; re-vendor
  `_shared`.
- Acceptance link: P10e; `test:functions-boot`.

### Step 6 — Dispatch hooks in the originating runtimes
- Files: `supabase/functions/engagement/runtime.ts`,
  `supabase/functions/social/runtime.ts`,
  `supabase/functions/ratings/runtime.ts`,
  `supabase/functions/rankings/runtime.ts`
- Change: after `createComment` → `dispatchPushes(owner)`; after the friend-request
  write → `dispatchPushes(addressee)`; after each existing `recalculate_accolades`
  call → `dispatchPushes(recalcTarget)` (drains a freshly-created `accolade_earned`).
  Each is best-effort (try/catch, log + continue), reusing the runtime's
  service-role client. (The `dispatchPushes` body is a ~6-line wrapper; share via
  import from `notifications/runtime.ts` or inline per runtime — whichever keeps
  the boot graph clean; both are tsc-excluded.)
- Acceptance link: P10k.

### Step 7 — Mobile API client
- Files: `apps/mobile/src/api/notifications.ts`
- Change: `fetchNotifications(token, tab, cursor)` → `NotificationPage`,
  `fetchUnreadCount(token)`, `markRead(token, id)`, `markAllRead(token)`,
  `fetchPreferences(token)`, `updatePreferences(token, prefs)`,
  `registerPushToken(token, body)`, over `apiFetch`.
- Acceptance link: P10c, P10e, P10g, P10m (data layer).

### Step 8 — Mobile screens + Bell badge + navigation
- Files: `apps/mobile/app/notifications.tsx`, `apps/mobile/app/settings.tsx`,
  `apps/mobile/src/components/Bell.tsx`, `apps/mobile/src/routes.ts`,
  `apps/mobile/app/_layout.tsx`
- Change: inbox screen (six locked tabs + list + mark-the-visible-read on open,
  invalidating the unread query); Settings screen (three push toggles → `PATCH`,
  optimistic + persisted); `Bell` shows a numeric unread badge (hidden at zero) and
  routes to `/notifications`; href helpers; register the routes in `_layout`.
- Acceptance link: P10c, P10g, P10m.

### Step 9 — Push registration + mobile deps + tests
- Files: `apps/mobile/src/lib/push.ts`, `apps/mobile/app/_layout.tsx`,
  `apps/mobile/jest.setup.ts`, `apps/mobile/package.json`, `pnpm-lock.yaml`,
  `apps/mobile/src/__tests__/{notifications,settings,push}.test.tsx`
- Change: add `expo-notifications` + `expo-device` (update lockfile);
  `registerForPushNotifications` (permission request → Expo token →
  `registerPushToken`; denial/error returns null, never throws); call it on launch
  after sign-in; mock both modules in `jest.setup`. RNTL: bell badge + clear-on-open
  + six tabs (notifications), toggles persist (settings), best-effort registration
  (push). Note: `app/_layout.tsx` already listed in Step 8 — single edit covering
  both route registration and the launch hook.
- Acceptance link: P10c, P10g, P10m, P10n.

### Step 10 — Completion sweep
- Files: (no code) `features/phase-10-notifications/{ACCEPTANCE,VERIFY,NEXT_SESSION}.md`,
  `CURRENT.md`
- Change: run the full 17-command VERIFY set via `verifier`; run `diff-reviewer`
  over the whole diff; fix any actionable finding (or move it back into this
  PLAN). Tick remaining items; record evidence.
- Acceptance link: P10o.

## Test Plan

| Test file or command | Coverage | Acceptance |
| --- | --- | --- |
| `packages/validators/src/__tests__/notification.test.ts` | DTO parity + tab/prefs/token accept-reject + `buildExpoPushMessages` per type | P10d, P10j, P10l |
| `supabase/scripts/db-assert-notifications.sql` | RLS + `pushed_at` + tables + fns/triggers/`make_my_version` v2 | P10a, P10f, P10i, P10l |
| `supabase/scripts/test-notifications.sql` | Category map, unread, mark-read/all, recipient RLS, producers single-insert | P10a, P10b, P10d, P10f |
| `supabase/scripts/test-notifications-push.sql` | Claim eligibility/pref-gate/idempotent + token owner-scope | P10h, P10i, P10l |
| `supabase/scripts/functions-boot-smoke.sh` (`test:functions-boot`) | `notifications` worker boots; dispatch wiring present | P10e, P10k |
| `apps/mobile/src/__tests__/notifications.test.tsx` | Bell badge + clear-on-open + six tabs + filter | P10c, P10g |
| `apps/mobile/src/__tests__/settings.test.tsx` | Push toggles persist | P10m |
| `apps/mobile/src/__tests__/push.test.ts` | Launch registration best-effort | P10n |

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
13. `pnpm --filter supabase run db:assert-notifications`
14. `pnpm --filter supabase run db:assert-seed`
15. `pnpm --filter supabase run test:notifications`
16. `pnpm --filter supabase run test:notifications-push`
17. `pnpm --filter supabase run test:functions-boot`

(These mirror `VERIFY.md` exactly — no normalization was needed; the three psql
scripts + their `package.json` entries are authored in Step 4.)

## Rollback Plan

Additive only. Reverting the `notifications` edge fn + the `dispatchPushes` call
sites in `engagement`/`social`/`ratings`/`rankings` + migration `0032` (drop the
new fns/tables/triggers + the `pushed_at` column + the RLS policy; restore the
0029 `make_my_version` body) restores Phase-9 behavior. No existing read path
changes shape, so a revert cannot regress a prior phase; the new producers only
ever **add** notification rows for a single recipient.

## Deferred Work

- Realtime/websocket delivery, notification grouping/digests, `save_list` /
  `like_list` notifications, stale-token cleanup, admin moderation (Phase 11), the
  PostHog event sweep (Phase 12).
- Live iOS push receipt (`M-push-device`) needs an EAS dev build
  (`B-eas-dev-build`) + APNs credentials (`B-apns-credentials`).
- If the 20-turn brake nears, the trimmable tail is the **Settings polish** +
  launch permission-prompt UX (P10n) — the inbox + six tabs + the four producers +
  the push claim/gate carry the bulk of L1–L4.
