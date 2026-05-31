# RISKS: phase-10-notifications

## Risks

- **Notification fan-out** (the headline `project/RISKS.md` risk) — likelihood:
  med — impact: high — **mitigation:** every producer is a **single insert to
  exactly one recipient** (`actor <> recipient` guarded). `friend_request` →
  addressee, `friend_accept` → requester, `follow` → followed, `list_remix` →
  source owner, `comment`/`like`/`accolade_earned` (existing) → content owner /
  earner. No producer ever iterates a friend/follower set. `test:notifications`
  asserts exactly one row per event.
- **Push noise / over-delivery** — likelihood: med — impact: med —
  **mitigation:** push is gated **twice** — by a hard server-side eligibility set
  (`comment` / `friend_request` / `accolade_earned` only; never likes/saves) and
  by the recipient's `notification_preferences`; and **at-most-once** via the
  `pushed_at` claim. `test:notifications-push` pins the eligibility set, the pref
  gate, and idempotency.
- **Push dispatch failure breaks the primary write** — likelihood: med — impact:
  high — **mitigation:** `dispatchPushes` is **best-effort** (try/catch, log +
  continue), exactly like the Phase 9 recalc hooks; the comment/friend/save/rating
  write commits regardless of Expo API availability. `test:functions-boot` proves
  the workers boot with the dispatch wiring present.
- **Unread badge drift** — likelihood: med — impact: low — **mitigation:** the
  badge is a query over `notifications_unread_count` (single index-backed count on
  `notifications_unread_idx`); opening the inbox marks the visible rows read and
  invalidates the count query, so the badge reflects server truth, not optimistic
  local state alone.
- **Notifications RLS regression** — likelihood: low — impact: high (a user
  reading another's inbox) — **mitigation:** recipient-only `select`/`update`
  policy proven by `test:notifications` (a non-recipient `set role authenticated`
  sees zero rows); the worker never trusts a body-supplied recipient id. This row
  also feeds Phase 11's RLS audit.

## Edge cases

- A user with zero notifications → empty inbox, badge hidden (not "0"), every tab
  empty-state-safe.
- Self-action (you comment on your own post / follow yourself is impossible /
  remix your own list) → **no** notification (the `actor <> recipient` guard).
- A friend request accepted, then the friendship deleted → the `friend_accept`
  notification already sent stays (historical), no retraction in MVP.
- `make_my_version` of a now-deleted source → tombstone path; no `list_remix`
  notification when the source owner can't be resolved.
- Push pref toggled off **after** a notification row exists but **before** the
  claim → the claim skips it (pref checked at claim time, not insert time).
- Multiple devices for one user → `device_push_tokens` holds one row per token;
  the claim returns the cross-product of payload × tokens; a stale token's Expo
  receipt error is swallowed (no cleanup in MVP — noted as follow-up).
- Marking already-read rows read again → no-op, returns 0 affected.

## Security concerns

- `notifications` gets recipient-only RLS; the read/mark/claim functions are
  `SECURITY DEFINER set search_path = public`, take an explicit `p_recipient`, and
  are invoked by the service-role edge client with `recipient = caller` (no
  `grant execute` to anon/authenticated — Phase 5–9 convention).
- `device_push_tokens` and `notification_preferences` are owner-only RLS; a user
  cannot read or write another user's tokens or prefs.
- Push payloads carry only non-sensitive metadata (actor display name, a type, a
  target id) — never private rating content.
- Producers never broadcast; a single insert per recipient bounds any abuse.

## Performance concerns

- `notifications_list` is a keyset page over `notifications_recipient_created_idx`
  (`(recipient_id, created_at desc)`); the unread count uses the partial
  `notifications_unread_idx`. No table scan.
- `claim_notification_pushes` filters on `recipient_id` + `pushed_at is null`; it
  runs only on the originating write path for the affected recipient, not on a
  schedule, so it touches a tiny row set.
- The category function is `immutable` (pure on its two args) so it can be used in
  an indexed/`where` filter without per-row surprise cost.

## Operational concerns

- Migration `0032` is additive and reversible (drop the new fns/tables/triggers +
  the `pushed_at` column + the RLS policy; `make_my_version` reverts to the 0029
  body). The dispatch call sites are isolated additions; a revert restores Phase-9
  behavior with no read-shape change to prior phases.
- `_shared` must be re-vendored (`vendor:shared`) for the new `notifications`
  worker; `check:vendor-sync` gates drift.
- `expo-notifications` / `expo-device` are added to `apps/mobile`; the lockfile is
  updated in `/goal` so `--frozen-lockfile` stays green. Live iOS push needs an
  EAS dev build + APNs credentials (new `B-apns-credentials`).

## Open questions / assumptions (autonomous-scope forks — audit these)

> `/autopilot` defaulted each fork below to the most defensible,
> pattern-consistent option and proceeded. `/plan-feature` should confirm or
> override; none of these block concrete VERIFY commands.

1. **Producer mechanism:** defaulted `friend_request` / `friend_accept` / `follow`
   to **DB triggers** on `friendships`/`follows` (mirrors `notify_on_comment` /
   `notify_on_reaction`) and `list_remix` to an insert **inside** `make_my_version`
   — rather than edge-runtime inserts. Atomic with the social write, un-bypassable.
2. **Push architecture:** defaulted to an **at-most-once (`pushed_at`),
   pref-gated `claim_notification_pushes` drained best-effort at the originating
   edge path** — rather than a `pg_net`/DB-webhook on notification insert or a
   polling worker. Live receipt deferred to `M-push-device`.
3. **Preferences granularity:** defaulted to **exactly the three L3 push
   categories** as booleans default-true (`push_comments` / `push_friend_requests`
   / `push_accolades`) — not per-notification-type, not in-app-visibility prefs.
4. **Device token storage:** defaulted to a dedicated **`device_push_tokens`**
   table (multi-device) — not a column on `profiles`.
5. **Tab routing of list activity:** defaulted `notification_category` to route by
   **`(type, target_type)`** so a `comment`/`like` on a `ranking` → **Lists** and
   on an `activity_event` → **Comments**/**Likes** — reusing the existing
   `comment`/`like` producers rather than adding `comment_list`/`like_list` types.
6. **Lists-tab producers:** defaulted to adding only **`list_remix`**; deferred
   dedicated `save_list` / `like_list` notifications (saves are push-excluded and
   no L-item requires them).
7. **Enable RLS on `notifications` now:** defaulted **yes** (closes the 0013 gap
   ahead of Phase 11's audit; service-role/`DEFINER` writes bypass it).
8. **Mark-read trigger:** defaulted to **mark the visible items read on inbox
   open** (the L1 wording) rather than mark-all-on-open or per-row tap-to-read.
9. **`expo-notifications` + `expo-device` added** as mobile deps (lockfile
   updated, RNTL-mocked); the live push path needs a dev build (`B-eas-dev-build`)
   + APNs credentials (`B-apns-credentials`).
