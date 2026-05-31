# ACCEPTANCE: phase-4-accounts-and-social-graph

Every item is independently verifiable and gets a checkbox the `/goal` loop
ticks. Items map to project [`../../project/ACCEPTANCE.md`](../../project/ACCEPTANCE.md)
**B1 (finish) / B2 / B3 / B4**, **C1 / C2 / C3 / C4**, and partial **O2**
(`account_created`, `profile_completed`, `first_friend_added`). The
`(automated|manual)` tag on each item names how it is checked; manual items are
surfaced by `/handoff`, not run by the verifier. See
[`VERIFY.md`](VERIFY.md) for the command backing each automated item.

## Accounts, auth, profile (project B)

- [ ] P4a — **Sign-up creates an account + profile.** Email/password sign-up via
  Supabase Auth creates an `auth.users` row and a `profiles` row; the new user
  completes username setup and lands on their own profile. (automated: psql
  `test:social-rls` proves the profile-row + username path; RNTL proves the
  signup→username→profile screen flow with a mocked client. → project **B1**.)
- [ ] P4b — **Sign in with Apple is wired.** A native SIWA button renders and the
  Apple identity-token exchange creates/links the account; the SIWA flow renders
  and exchanges in the iOS simulator. (automated: RNTL renders the SIWA button +
  unit-tests the token-exchange handler with a mocked Apple credential; manual:
  `M-siwa-device` on a real device + TestFlight. → project **B2**.)
- [ ] P4c — **Username validated server-side.** A username outside 3–20 chars,
  not matching `^[a-z0-9_]+$`, uppercase, or already taken is rejected with a
  clear 4xx error; a valid unique username is accepted. (automated:
  `@legible/validators` `UsernameSchema` accept/reject + `test:social-rls`
  uniqueness rejection. → project **B3**.)
- [ ] P4d — **Profile edit persists + re-renders.** `PATCH /me/profile` persists
  `display_name`, `bio`, `avatar`, and `default_visibility`; the profile screen
  re-renders the new values. (automated: `@legible/validators`
  `UpdateProfileRequest` + RNTL profile-edit screen persists & re-renders against
  a mocked mutation; `test:social-rls` proves the row update. → project **B4**.)
- [ ] P4e — **Avatar flows through the Phase 2 media pipeline.** Setting an
  avatar produces an `avatar`-role `media_attachment` via the existing `/media/*`
  pipeline (upload-url → complete → attach), single image, and `profiles.avatar_url`
  reflects it. (automated: `test:social-rls`/`db:assert-social` assert the
  avatar attachment + `avatar_url`; RNTL drives the picker with a mocked upload.
  → finishes project **B1** "avatar via media".)
- [ ] P4f — **Minimal profile reads.** `GET /me` returns the caller's profile and
  `GET /profiles/:username` returns the minimal public header (avatar / display /
  username + counts), `can_view`-scoped. (automated: edge-fn typecheck +
  `test:social-rls` read scoping; full identity surface is Phase 8. → supports
  **B1/B4**.)

## Social graph (project C)

- [ ] P4g — **Friend request lifecycle.** `POST /friends/request` →
  `POST /friends/accept` drives the mutual `friendships` row to `accepted`;
  reject and cancel work; the mutual row reflects `accepted` only after both
  sides agree. (automated: `test:social-rls`. → project **C1**.)
- [ ] P4h — **Idempotent race-collapse.** Simultaneous / crossed requests between
  A and B collapse to a **single** `friendships` row (no duplicate), and the pair
  resolves to one `accepted` row. (automated: `test:social-rls` exercises the
  canonical-pair guard; `db:assert-social` asserts the guard object. → ROADMAP
  "Friend acceptance race".)
- [ ] P4i — **Follow / unfollow.** `POST /follows/:userId` creates a `follows`
  row and `DELETE /follows/:userId` removes it; both are idempotent and reject
  self-follow. (automated: `test:social-rls`. → project **C2**.)
- [ ] P4j — **Suggestions ≤ 25 with correct exclusions.** `GET /social/suggestions`
  returns at most 25 candidates and excludes self, already-connected (accepted
  **or** pending), and blocked users; friends-of-friends + followed-by-friends
  are ranked by mutual count with a popular/recently-active fallback when the
  2nd-degree set is empty. (automated: `test:social-rls` asserts the cap +
  exclusions + fallback; pure ranking helper unit-tested. → project **C3**.)
- [ ] P4k — **Friends / following lists.** `GET /social/friends` returns the
  caller's accepted friends; `GET /social/following` returns followed users.
  (automated: `test:social-rls`. → supports **C1/C2**.)

## Block + mute (project C4)

- [ ] P4l — **Block hides content + cleans up edges.** Inserting a `blocks` row
  removes any friendship and follow in both directions, prevents re-friending /
  following while the block stands, and makes the blocker's `friends`/`public`
  content unreadable to the blocked user (and vice-versa where applicable) via
  RLS. (automated: `test:social-rls` proves edge-cleanup + content-hiding;
  `db:assert-social` asserts the `blocks` table + cleanup mechanism. → project
  **C4**.)
- [ ] P4m — **Mute filters one-way without notice.** Inserting a `mutes` row
  removes the muted user from the muter's suggestions (and, where Phase 5
  consumes it, feed) without changing any friendship/follow edge and without
  notifying the muted user. (automated: `test:social-rls` proves the mute is a
  one-way filter and leaves edges intact; `db:assert-social` asserts the `mutes`
  table. → project **C4**.)

## Friend-aware visibility (unblocks Phase 5)

- [ ] P4n — **`can_view` predicate + RLS rewrite.** `are_friends(a,b)` and
  `can_view(viewer, owner_id, visibility)` exist; the `ratings` and
  `activity_events` SELECT policies use `can_view` so an accepted friend sees
  `friends` rows, a non-friend does not, the owner sees their own, and a blocked
  viewer is excluded. (automated: `db:assert-social` asserts the functions +
  rewritten policies; `test:social-rls` proves the friend / non-friend / blocked
  visibility matrix. → scope decision 2; unblocks project **F2/F6**.)

## Mobile UI (full accounts & social surface — scope decision 1)

- [ ] P4o — **Auth-gated routing + persisted session.** Unauthenticated users
  see the `(auth)` group (sign-in / sign-up / username); authenticated users see
  the `(tabs)` shell; the Supabase session persists across reloads. (automated:
  RNTL asserts the gate renders the right tree for signed-out vs. signed-in
  mocked sessions.)
- [ ] P4p — **Real Profile tab + edit screen.** The Profile tab renders the real
  minimal profile (replacing the Phase 1 placeholder) with an owner Edit
  affordance; the Profile-edit screen submits `PATCH /me/profile` and reflects
  the result. (automated: RNTL. → supports **B4**.)
- [ ] P4q — **Friends & Suggestions surface.** A screen lists accepted friends,
  incoming friend requests (accept / reject), followed users, and suggestions
  with add-friend / follow actions; profiles show a follow button. (automated:
  RNTL drives accept/reject/follow/add against mocked queries. → supports
  **C1/C2/C3**.)
- [ ] P4r — **Block / mute management UI.** Block / unblock / mute / unmute
  actions are reachable from a profile or management list, and **block prompts a
  destructive-action confirmation** before firing. (automated: RNTL asserts the
  confirmation gate + the mutation calls. → supports **C4**; the confirmation
  pattern anticipates project **M3**.)

## Contracts, analytics, edge functions

- [ ] P4s — **New DTOs validate.** `UpdateProfileRequest`, `UsernameSchema`,
  `FriendRequestInput`, `AcceptFriendInput`, `FollowInput`, `BlockInput`,
  `MuteInput`, `PublicProfile`, and `SuggestionResult` types + Zod schemas accept
  valid fixtures and reject invalids (bad usernames, bad visibility, self-target
  friend/follow/block/mute). (automated: `@legible/validators` test;
  `@legible/types` typecheck.)
- [ ] P4t — **Activation events emit once via the stub captor.** The
  `@legible/analytics` union gains `account_created` / `profile_completed` /
  `first_friend_added` with structured properties; helpers emit them through an
  injected captor and default to `noopCaptor`. (automated: `@legible/analytics`
  spy test. → partial project **O2**.)
- [ ] P4u — **Edge functions typecheck.** The new `profiles`/`me` + `social`
  edge functions typecheck under the Deno tsconfig importing
  `@legible/validators` / `@legible/analytics`, with no `any`. (automated:
  `pnpm --filter supabase run typecheck`.)

## Build, schema, verification gates

- [ ] P4v — **Migrations apply + schema assertions pass.** `db:reset` applies
  every migration (incl. `blocks` / `mutes`, the friendship guard, the block
  edge-cleanup, `are_friends` / `can_view`, the RLS rewrite, and any
  profile-creation trigger) and runs `seed.sql`; `db:assert-social` asserts all
  new objects are present. (automated.)
- [ ] P4w — **Social RLS + write-path SQL test passes.** `test:social-rls`
  proves, against seeded users in `BEGIN…ROLLBACK` fixtures, the friend lifecycle
  + race-collapse (P4g/P4h), follow/unfollow (P4i), suggestions cap + exclusions
  + fallback (P4j), block edge-cleanup + content-hiding (P4l), mute one-way
  filter (P4m), and friend-aware visibility (P4n). (automated.)
- [ ] P4x — **Repo-wide gates green incl. mobile.** `pnpm install --frozen-lockfile`,
  `pnpm -r list --depth -1`, `pnpm run lint`, `pnpm run typecheck`,
  `pnpm exec prettier --check .`, `pnpm run test`, and the mobile RNTL suite all
  exit 0; TS strict everywhere, no `any` in the new code. (automated. → project
  **A4/A5** stay green.)
