# SPEC: phase-10-notifications

> Scoped autonomously by `/autopilot` (2026-05-30) from `ROADMAP.md` §Phase 10,
> `project/ACCEPTANCE.md` **L1–L4**, the design doc
> (`legible_life_agentic_context_v1_1.md` §15 Notifications / §10 schema /
> §18 API), `project/RISKS.md` ("Notification fan-out"), and the Phase 9 docs as
> the structural pattern. No interview. Defaulted forks are recorded in
> `RISKS.md` §Open questions for a human to audit; the producer-mechanism,
> push-architecture, prefs-shape, and tab-mapping decisions are locked below.

## Problem

Phases 1–9 created notification **rows** for three event types — `comment` and
`like` (Phase 5 triggers `notify_on_comment` / `notify_on_reaction`) and
`accolade_earned` (Phase 9 `recalculate_accolades`) — but there is **no inbox**:
nothing reads `notifications` back, the top-right `Bell` (Phase 1) is a static
glyph with no unread count, there are no tabs, no mark-read, no push delivery,
and no Settings surface for push preferences. The `notifications` table also has
**no RLS** (a gap from migration `0013`). Two of the locked inbox tabs
(**Follows**, **Lists**) have **no producer at all** yet — friend requests,
friend accepts, follows, and list remixes create no notification. Phase 10 builds
the full notifications vertical so the bell becomes a working inbox with push.

## Goals

- **Inbox read model + RLS (L1).** Enable recipient-only RLS on `notifications`;
  add `notifications_list` (tab-filtered, keyset-paginated),
  `notifications_unread_count`, `mark_notifications_read(ids)`,
  `mark_all_notifications_read`. The `Bell` shows the unread count; opening the
  inbox marks the visible items read and the badge clears.
- **Six locked tabs (L2).** A `notification_category(type, target_type)` function
  maps every notification to exactly one of **All / Likes / Comments / Follows /
  Lists / Accolades**; the inbox edge function and mobile screen expose exactly
  those tabs. Add the missing producers so **Follows** (`friend_request`,
  `friend_accept`, `follow`) and **Lists** (`list_remix`) tabs are populated —
  each as a **single insert per recipient** (no fan-out, per `project/RISKS.md`).
- **Push delivery (L3).** Push is sent **only** for `comment`, `friend_request`,
  and `accolade_earned` — **never** for `like` or any `save`. A device-token
  registry + an at-most-once (`pushed_at`) server-side claim + a pure Expo
  push-message builder + best-effort dispatch wired into the originating edge
  paths. Live on-device delivery is a manual check (needs a dev build + APNs).
- **Push preferences in Settings (L4).** A `notification_preferences` row per user
  with the three push categories (comments / friend_requests / accolades, default
  on); a Settings screen toggles them; the preference persists server-side and a
  disabled category suppresses the push claim.

## Non-goals

- New **notification event types** beyond the four producers L2's tabs require
  (`friend_request`, `friend_accept`, `follow`, `list_remix`). List-comment and
  list-like notifications already exist as `comment`/`like` rows with
  `target_type='ranking'` and are routed to the **Lists** tab by the category
  function — no new producer. Dedicated `save_list` / `like_list` notifications
  are **out of scope** (saves are push-excluded; no L-item requires them).
- **Real-time** delivery (websockets / Supabase Realtime), notification grouping/
  digest, and read receipts beyond `read_at` — post-MVP.
- The **admin** "recalculate accolades" / moderation surfaces — Phase 11 (M4).
- The **PostHog / Sentry** SDK install — Phase 12. No new `@legible/analytics`
  event: the ROADMAP coverage table assigns Phase 10 only L1–L4 (no O-event).
- Email/SMS channels; Android-specific push channels beyond the default.

## User stories

- As a user, I see a number on the bell when something happens, and opening the
  inbox clears it for what I've seen, so the badge reflects real unread state.
- As a user, I can filter my inbox by Likes / Comments / Follows / Lists /
  Accolades, so I can find the kind of activity I care about.
- As a user, I get a push when someone comments on my post, sends me a friend
  request, or I earn an accolade — but **not** for every like or save, so the app
  feels refined, not noisy.
- As a user, I can turn off a push category in Settings and it stays off across
  sessions and devices, because the preference lives on the server.

## Data model

All changes are **additive**. No existing column is dropped or retyped.

### Existing (reused as-is)

- `notifications(id, recipient_id, actor_id, type, target_type, target_id,
  metadata jsonb, read_at, created_at)` (migration `0013`) + its two indexes.
  Currently produced as `comment` / `like` / `accolade_earned`.
- `notify_on_comment` / `notify_on_reaction` (0024), `recalculate_accolades`
  (0031) — the existing producers, unchanged.
- `friendships` / `follows` (0020–0022) and `make_my_version` (0029) — the new
  producers hook here.

### New (migration `0032`)

- **RLS on `notifications`** — `enable row level security`; a recipient-only
  `select` + `update` (read_at) policy. Service-role / `SECURITY DEFINER` writes
  bypass RLS, so the existing producers are unaffected (L1, defense-in-depth for
  Phase 11's audit).
- **`notifications.pushed_at timestamptz`** (nullable) — at-most-once push marker.
- **`notification_category(p_type text, p_target_type text) returns text`** —
  `like→likes`, `comment→comments` (but `comment`/`like` with
  `target_type='ranking'`→`lists`), `follow`/`friend_request`/`friend_accept`→
  `follows`, `list_remix`→`lists`, `accolade_earned`→`accolades`.
- **Read fns** (all `SECURITY DEFINER set search_path = public`):
  `notifications_list(p_recipient, p_tab, p_cursor_created, p_cursor_id, p_limit)`
  (keyset over `(created_at desc, id desc)`, tab-filtered via the category fn);
  `notifications_unread_count(p_recipient) → int`;
  `mark_notifications_read(p_recipient, p_ids uuid[]) → int`;
  `mark_all_notifications_read(p_recipient) → int`.
- **Producers (single insert per recipient, guarded against self):**
  - `notify_on_friendship()` trigger — on `friendships` INSERT (status `pending`)
    → `friend_request` to the addressee; on UPDATE to `accepted` → `friend_accept`
    to the requester.
  - `notify_on_follow()` trigger — on `follows` INSERT → `follow` to the followed.
  - `list_remix` insert **inside** `make_my_version` (0032 replaces the function)
    → one notification to the source owner (skipped on self-remix / deleted source).
- **Push prefs + tokens:**
  - `notification_preferences(user_id uuid pk, push_comments bool default true,
    push_friend_requests bool default true, push_accolades bool default true,
    updated_at)` + owner RLS.
  - `device_push_tokens(user_id, token text, platform text, created_at,
    updated_at, primary key (user_id, token))` + owner RLS.
  - **`claim_notification_pushes(p_recipient uuid)`** — selects this recipient's
    push-eligible (`type in ('comment','friend_request','accolade_earned')`)
    notifications with `pushed_at is null` **where the matching category pref is
    on**, stamps `pushed_at = now()`, and returns `(notification payload, token)`
    rows. Idempotent: a second call returns nothing. Likes/saves never qualify.

### Seed (`seed.sql`, additive)

- A handful of `notifications` rows for the demo user spanning every tab (a like,
  a rating-comment, a list-comment, a follow, a friend_request, a list_remix, an
  accolade_earned), one unread, so the inbox + badge + tab filters demo with real
  data. A `notification_preferences` row (all on). Keep `db:assert-seed` intact.

## Locked decisions

### Producer mechanism (resolves the trigger-vs-call fork)

- `friend_request` / `friend_accept` / `follow` are **DB triggers** on
  `friendships` / `follows` (mirrors the existing `notify_on_comment` /
  `notify_on_reaction` trigger convention; keeps the insert atomic with the
  social write and impossible to bypass from any call site). `list_remix` is
  inserted **inside** the `make_my_version` SQL function (same transaction as the
  clone). All four are **one insert to exactly one recipient**, `actor <> recipient`
  guarded — no fan-out (`project/RISKS.md` invariant).

### Push architecture (resolves the delivery fork)

- **At-most-once, pref-gated, drained at the originating edge path.** A push is a
  best-effort side effect, never blocking the primary write (matches the Phase 9
  recalc-hook convention). After an edge runtime performs an action that may have
  created a push-eligible notification, it calls `dispatchPushes(recipientId)`
  which: (1) `claim_notification_pushes(recipient)` (pref-gated, stamps
  `pushed_at`), (2) builds Expo messages with the pure `buildExpoPushMessages`
  helper, (3) POSTs to the Expo push API (errors swallowed). Wired at:
  `engagement` createComment → owner; `social` friend-request → addressee; the
  recalc-invoking runtimes (`ratings`/`rankings`/`engagement`) → the recalc-target
  user (drains any `accolade_earned`). Idempotency + pref-gating make repeated
  drains safe.
- **Live on-device receipt** (APNs) is **`M-push-device`**, gated on the existing
  `B-eas-dev-build` + a new `B-apns-credentials`. The automated bar proves the
  *decision + claim + message build*, not the network receipt — mirroring how
  Phase 4 deferred `M-siwa-device` and Phase 2 deferred `M-media-e2e`.

### Preferences shape (resolves the granularity fork)

- Exactly the **three L3 push categories** as booleans (default true):
  `push_comments`, `push_friend_requests`, `push_accolades`. Not per-notification-
  type and not in-app-visibility prefs (the inbox always shows every category;
  prefs gate **push only**, per L4).

### Tab mapping (resolves the list-comment routing fork)

- `notification_category(type, target_type)` routes by **both** columns: a
  `comment`/`like` on `target_type='ranking'` → **Lists**; on `'activity_event'`
  → **Comments**/**Likes**. So list-comments reuse the existing `comment` producer
  (no new code) and land in the Lists tab; rating-comments land in Comments.

### Read visibility / RLS

- A user reads and marks read **only their own** notifications (recipient-only
  RLS). The edge worker uses the service-role client with an explicit
  `recipient = caller` and never accepts a recipient id from the body.

## Interface

### SQL (migration `0032`, `SECURITY DEFINER`, `set search_path = public`)

- `notification_category(p_type, p_target_type) → text`
- `notifications_list(p_recipient, p_tab, p_cursor_created, p_cursor_id, p_limit)`
- `notifications_unread_count(p_recipient) → int`
- `mark_notifications_read(p_recipient, p_ids uuid[]) → int`
- `mark_all_notifications_read(p_recipient) → int`
- `claim_notification_pushes(p_recipient uuid) → setof (...)`
- triggers `notify_on_friendship` / `notify_on_follow`; `make_my_version` v2

### Edge function `supabase/functions/notifications/` (new)

```text
GET   /notifications?tab=all|likes|comments|follows|lists|accolades&cursor=  -> NotificationPage (+ unreadCount)
GET   /notifications/unread-count                                           -> { unreadCount }
PATCH /notifications/:id/read                                               -> { read: true }
PATCH /notifications/read-all                                               -> { marked: n }
GET   /notifications/preferences                                            -> NotificationPreferences
PATCH /notifications/preferences                                            -> NotificationPreferences
PUT   /notifications/push-token                                             -> { registered: true }
```

The push **send** has no public route; it is the `dispatchPushes` runtime helper
the originating workers call after their write.

### Shared DTOs (`@legible/types` + `@legible/validators`)

- `NotificationTab` (the six-value union), `NotificationCategory`,
  `NotificationItem` (`{ id, category, type, actor?, targetType?, targetId?,
  metadata, readAt, createdAt }`), `NotificationPage` (`{ items, nextCursor,
  unreadCount }`), `NotificationPreferences`
  (`{ pushComments, pushFriendRequests, pushAccolades }`),
  `UpdateNotificationPreferencesRequest`, `RegisterPushTokenRequest`
  (`{ token, platform }`), and the pure `buildExpoPushMessages` helper input/
  output (`ExpoPushMessage`). Zod schemas + accept/reject tests; the push-eligible
  category set is a shared const.

### Mobile

```text
app/notifications.tsx   -> inbox (six tabs, mark-visible-read-on-open, list)
app/settings.tsx        -> Settings (the three push toggles; persists via PATCH)
```

`Bell` (`src/components/Bell.tsx`) gains a live unread-count badge (react-query)
and routes to `app/notifications`. Push-token registration (best-effort, mocked
in tests) runs on launch after sign-in. `app/_layout.tsx` registers the routes.

## Dependencies

- Libraries: **`expo-notifications`** + **`expo-device`** (token + permission
  prompt). Both RNTL-mocked, like `react-native-maps` in Phase 7. `pnpm-lock.yaml`
  is updated in `/goal` so `pnpm install --frozen-lockfile` stays green.
- Services: the Expo push API (live path only; no key needed for the Expo
  service, but APNs credentials are needed for real iOS receipt — `M-push-device`).

## Observability

- Logs: the new `notifications` worker logs request shape like the other workers;
  push-dispatch failures `console.error` (Sentry breadcrumb, pre-Phase-12 convention).
- Metrics/Alerts: none added this phase (SDK init is Phase 12).

## Deployment

- Feature flag: none.
- Migration: **yes**, additive (`0032`), reversible (drop the new fns/tables/
  triggers + the `pushed_at` column + the RLS policy; the `make_my_version` v2
  reverts to the 0029 body).
- Rollback plan: reverting the `notifications` edge fn + the dispatch call sites
  in `engagement`/`social`/`ratings`/`rankings` + migration `0032` restores
  Phase-9 behavior. No existing read path changes shape, so a revert cannot
  regress a prior phase; the new producers only **add** notification rows.

## Out of scope / future work

- Realtime/websocket delivery, notification grouping, `save_list`/`like_list`
  notifications, admin moderation (Phase 11), the PostHog event sweep (Phase 12).
- If the 20-turn brake nears, the trimmable tail is the **Settings polish**
  (per-category copy + the launch-time permission prompt UX, P10n) — the inbox +
  tabs + the three producers + the push claim/gate carry the bulk of L1–L4.
