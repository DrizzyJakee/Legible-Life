# ACCEPTANCE: phase-10-notifications

Decomposes project **L1–L4** into independently verifiable items. Each maps to a
VERIFY command or a clearly-labeled manual check. `/goal` ticks an item only when
its check passes.

- [x] P10a — **Inbox read model + RLS.** Migration `0032` enables recipient-only
  RLS on `notifications` (a non-recipient cannot select another user's rows) and
  adds `notifications_list` / `notifications_unread_count` /
  `mark_notifications_read` / `mark_all_notifications_read` (all `SECURITY
  DEFINER set search_path = public`). `db:reset` + `db:assert-notifications` pass.
  (L1) → `db:reset` + `db:assert-notifications` + `test:notifications`.

- [x] P10b — **Unread count + mark-read semantics.** `notifications_unread_count`
  returns the count of `read_at is null` rows; `mark_notifications_read(ids)` and
  `mark_all_notifications_read` set `read_at` and return the affected count;
  re-marking an already-read row is a no-op. (L1) → `test:notifications`.

- [x] P10c — **Bell unread badge + mark-on-open.** `Bell` renders a numeric unread
  badge from `notifications_unread_count` and routes to the inbox; opening the
  inbox marks the visible items read and the badge clears (RNTL asserts the badge
  shows the count and hides at zero). (L1) → `mobile run test` (RNTL) + edge boot.

- [x] P10d — **Tab category mapping.** `notification_category(type, target_type)`
  maps every notification to exactly one of `all|likes|comments|follows|lists|
  accolades`: `like`→likes / `comment`→comments (both → **lists** when
  `target_type='ranking'`), `follow`/`friend_request`/`friend_accept`→follows,
  `list_remix`→lists, `accolade_earned`→accolades. (L2) → `test:notifications`.

- [x] P10e — **Inbox edge function.** `GET /notifications?tab=` returns the
  tab-scoped, keyset-paginated rows + the unread count (consecutive pages do not
  duplicate); `GET /notifications/unread-count`, `PATCH /notifications/:id/read`,
  `PATCH /notifications/read-all` work; the worker typechecks with no `any`,
  re-vendors `_shared` in sync, and boots. (L1, L2) → `supabase typecheck` +
  `check:vendor-sync` + `test:functions-boot`.

- [x] P10f — **Missing producers, single-insert.** New producers create exactly
  one notification per event to exactly one recipient, `actor <> recipient`:
  `friend_request` (on a friend request), `friend_accept` (on accept, to the
  requester), `follow` (on a follow, to the followed), `list_remix` (on
  `make_my_version`, to the source owner; skipped on self-remix). No fan-out.
  (L2) → `test:notifications`.

- [x] P10g — **Six locked tabs in the UI.** `app/notifications.tsx` renders
  exactly **All / Likes / Comments / Follows / Lists / Accolades** and filters the
  list when a tab is selected. (L2) → `mobile run test` (RNTL).

- [x] P10h — **Push eligibility + idempotent claim.** `claim_notification_pushes`
  returns only `comment` / `friend_request` / `accolade_earned` rows with
  `pushed_at is null`, stamps `pushed_at`, and is idempotent (a second call
  returns nothing). It **never** returns a `like` or any `save`-derived row. (L3)
  → `test:notifications-push`.

- [x] P10i — **Device-token registry.** `PUT /notifications/push-token` upserts a
  `device_push_tokens` row for the caller (owner RLS; a user cannot read another
  user's tokens). (L3) → `test:notifications-push` + edge boot.

- [x] P10j — **Pure Expo push-message builder.** `buildExpoPushMessages(rows,
  tokens)` maps a notification + the recipient's tokens to `ExpoPushMessage[]`
  with the correct `to` / `title` / `body` / `data` per type; unit accept tests
  cover comment / friend_request / accolade_earned and the empty-token case.
  (L3) → `@legible/validators` test (or the package that holds it) + types
  typecheck.

- [x] P10k — **Best-effort dispatch wired in.** `engagement` (comment), `social`
  (friend-request), and the recalc-invoking runtimes (`ratings`/`rankings`/
  `engagement`) call `dispatchPushes(recipient)` after their write; a dispatch
  error never fails the primary write; all workers still boot. (L3) → `supabase
  typecheck` + `test:functions-boot` (claim correctness proven in P10h).

- [x] P10l — **Preferences persist + gate push.** `notification_preferences`
  (push_comments / push_friend_requests / push_accolades, default true) +
  `GET`/`PATCH /notifications/preferences` persist server-side; a disabled
  category suppresses that type from `claim_notification_pushes`. (L4) →
  `test:notifications-push` + edge boot.

- [x] P10m — **Settings screen.** `app/settings.tsx` renders the three push
  toggles, reflects the persisted state, and a toggle issues the `PATCH` and
  re-renders. (L4) → `mobile run test` (RNTL).

- [x] P10n — **Launch-time token registration.** After sign-in the app requests
  notification permission and registers the Expo push token best-effort
  (`expo-notifications` / `expo-device`, RNTL-mocked); a failure or denial never
  crashes the app. (L3) → `mobile run test` (RNTL).

- [x] P10o — **Completion sweep.** Full VERIFY command set passes via the
  `verifier` subagent and `diff-reviewer` returns PASS over the whole phase diff;
  every modified file maps to `PLAN.md` Allowed Files. (L1–L4)

## Manual checks (not auto-verified; surfaced at handoff)

- **M-push-device** — live Expo/APNs push receipt on an **EAS dev build**: grant
  permission, register the token, trigger a comment / friend request / accolade,
  and confirm the device receives exactly those pushes and **no** like/save push.
  Gated on `B-eas-dev-build` + `B-apns-credentials`.
- **M-notifications-e2e** — live inbox round-trip via `supabase functions serve` +
  the mobile app: generate activity across all six tabs, confirm the bell badge
  counts unread, open the inbox (badge clears for visible items), filter each tab,
  and toggle a Settings push category and confirm it persists across a reload.
- **M-supabase-services-up** — Docker + local Supabase stack running for the SQL
  gates (standard carry-forward).
