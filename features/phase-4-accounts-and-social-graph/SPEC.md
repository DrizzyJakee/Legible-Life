# SPEC: phase-4-accounts-and-social-graph

> Phase 4 of the Legible Life roadmap. Source-of-truth design lives in
> [`../../project/SPEC.md`](../../project/SPEC.md),
> [`../../project/ACCEPTANCE.md`](../../project/ACCEPTANCE.md) (items **B1 finish**,
> **B2, B3, B4, C1, C2, C3, C4**, partial **O2** — `account_created`,
> `profile_completed`, `first_friend_added`), [`../../ROADMAP.md`](../../ROADMAP.md)
> (Phase 4 detail), and
> [`../../legible_life_agentic_context_v1_1.md`](../../legible_life_agentic_context_v1_1.md)
> §10 (`profiles` / `friendships` / `follows` DDL), §16 (privacy necessities:
> block / mute / remove-friend), §18 (Auth/Profile + Social Graph contracts),
> and §6/§14 (`(auth)` route group + Step 3 Auth & Profiles). Where this phase
> doc conflicts with the project docs, the project docs win and this phase doc
> must be amended.

## Problem

Phases 1–3 deliberately shipped as **backend-only verticals with no logged-in
user**: Phase 1 migrated `profiles` / `friendships` / `follows` with
owner/public-only baseline RLS, Phase 2 built the media pipeline, and Phase 3
built the rating vertical — but Phase 3's scope decision #1 explicitly deferred
"there is no real sign-in until Phase 4; the mobile rate flow lands after auth
exists." Today the app has a five-tab shell with **no authentication, no profile
surface, and an empty social graph**: a user cannot sign up, set a username,
edit a profile, send a friend request, follow a creator, or block/mute anyone,
and friends-only content is invisible even to friends because baseline RLS
(migration `0014`) only knows owner-or-public (its own comment: *"friend-aware
visibility lands with the friend graph in Phase 4"*).

This phase makes Legible Life a real multi-user product. It lands **accounts**
(email/password + Sign in with Apple, server-side unique-username validation,
profile edit with avatar through the Phase 2 media pipeline), the **full social
graph** (friend request/accept/reject/cancel with idempotent race-collapse,
follow/unfollow, friends-of-friends suggestions, block, mute), the
**friend-aware visibility predicate** that finally lets accepted friends see
friends-only content (unblocking Phase 5's feed privacy), and the **mobile UI**
for all of it (auth screens, profile, profile-edit, friends/suggestions,
block/mute management) — the first user-facing surface in the project. The three
activation PostHog events (`account_created`, `profile_completed`,
`first_friend_added`) fire through the established `@legible/analytics` stub
captor. Building it behind typed contracts with pure, deterministically testable
logic + psql RLS proofs + RNTL screen tests is the explicit mitigation for the
ROADMAP/RISKS items "Empty social graph at launch / cold-start", "iOS SIWA
compliance miss", "Friend acceptance race", and "Brute-force protection on auth".

## Goals

- **Users can create an account.** Email/password sign-up via Supabase Auth and
  **Sign in with Apple** (native `expo-apple-authentication` → identity-token
  exchange) both create/link an account and a `profiles` row. SIWA renders and
  exchanges a token in the iOS simulator; the on-device + TestFlight pass is the
  manual check `M-siwa-device` (B2; gated on an Apple Developer account).
- **Usernames are unique and validated server-side.** A username is **3–20
  chars matching `^[a-z0-9_]+$`**, unique across `profiles`, validated on the
  server (not just the client). Taken / too-short / too-long / bad-char /
  uppercase usernames surface a clear 4xx error. A new user picks a username
  during onboarding and **lands on their own profile in under 90 seconds** (B1,
  B3).
- **Profiles are editable.** `PATCH /me/profile` persists `display_name`, `bio`,
  `avatar`, and `default_visibility`; the avatar flows through the **Phase 2
  `/media/*` pipeline** (upload-url → complete → attach as `avatar`-role
  `media_attachment`), finishing the **B1 "avatar via media" partial** deferred
  from Phase 3. The profile screen re-renders the new values (B4).
- **The social graph works.** `POST /friends/request` / `/friends/accept` +
  reject + cancel drive a mutual `friendships` row to `accepted` after both
  sides agree; **simultaneous A↔B requests collapse to one row** (canonical-pair
  guard, no duplicate). `POST /follows/:userId` / `DELETE /follows/:userId`
  create/remove a one-way `follows` row, idempotently. `GET /social/friends` and
  `GET /social/following` return the viewer's edges (C1, C2).
- **Suggestions help cold-start.** `GET /social/suggestions` returns **≤ 25
  candidates**, excluding self, already-connected (friend **or** pending) and
  blocked users — generated from **friends-of-friends + followed-by-friends
  ranked by mutual-connection count**, with a **popular-creators / recently-active
  fallback** when the 2nd-degree set is empty (the cold-start case) (C3).
- **Block and mute protect users.** Dedicated **directional `blocks` and `mutes`
  tables**. Blocking **auto-removes any friendship and follow in both
  directions** and prevents re-friending/following while the block stands
  (unblock does not auto-restore); a blocked user **cannot see the blocker's
  content** (enforced in RLS). Mute is a **one-way feed/suggestion filter only** —
  no edge change, no notification to the muted user (C4).
- **Friends can finally see friends-only content.** A SECURITY DEFINER
  `are_friends(a, b)` / `can_view(viewer, owner_id, visibility)` predicate (the
  Phase 2 `media_visible_to` pattern) plus a rewrite of the friends-sensitive
  RLS policies on `ratings` and `activity_events` so an accepted friend sees
  `friends` rows, a non-friend does not, and a blocked viewer is excluded. This
  unblocks Phase 5's feed privacy (F2/F6); Phase 11 still owns the full audit +
  CI regression gate.
- **The app has real screens.** An Expo Router `(auth)` route group gates the
  `(tabs)` shell: unauthenticated users see sign-in / sign-up / username-setup;
  authenticated users see the tabs with a real Profile tab (replacing the Phase 1
  placeholder), a Profile-edit screen, a Friends & Suggestions surface (with
  incoming-request handling, accept/reject, follow, add-friend), and block/mute
  management with a destructive-action confirmation on block. The Supabase
  session persists across reloads.
- **Activation events fire.** `account_created`, `profile_completed`, and
  `first_friend_added` are emitted **exactly once per user from the right
  surface** through the `@legible/analytics` stub captor (the union extends the
  Phase 3 `rating_created` event); the real PostHog client is still Phase 12
  (partial O2).
- **Verified deterministically.** Username / profile / social DTO validation and
  the activation-event emits are pure and unit-tested; the friend lifecycle +
  race-collapse, follow/unfollow, suggestions exclusions, block edge-cleanup +
  content-hiding, mute filtering, and friend-aware visibility are proven by a
  psql SQL test; the auth / profile / friends / block-mute screens are covered by
  RNTL render+interaction tests with a mocked Supabase client; SIWA-on-device,
  TestFlight, and the live authenticated end-to-end flow are documented manual
  checks. Mirrors the Phase 2/3 verification posture.

## Non-goals

This phase lands **accounts + the social graph + their mobile UI**. It does
**not** build the surfaces that consume them. Explicitly out of scope here (and
the phase that owns each):

- **Full profile-identity surface** — Top 5 cards (Movies/Albums/Books/
  Restaurants/Date Spots), taste-identity tags, percentage-weighted Top Genres,
  featured-lists strip, full stats row, and the locked Top 5s / Lists / Activity
  / Accolades profile-tab set, plus graceful-empty rendering of *other* users'
  full profiles — all **Phase 8** (B5, J1–J5). Phase 4 ships only the **minimal
  profile** B1/B4 require: header (avatar / display name / username) + basic
  counts, an Edit affordance for the owner, and an empty-safe shell.
- **Feed, post detail, likes, comments, saves, reactions** — **Phase 5** (F/G).
  Phase 4 provides the friend-aware visibility predicate the feed will consume
  but does not render a feed.
- **The full notifications inbox + bell + push** — **Phase 10** (L1–L4). Phase 4
  surfaces **incoming friend requests** as a list on the Friends screen so C1 is
  usable; it does **not** build the notifications bell, tabs, or push. Whether a
  friend-request `notifications` row is written now or in Phase 10 is an open
  question (see §Open questions).
- **Report, delete-own-account, delete-own-content, admin moderation** — **Phase
  11** (M3/M4). Phase 4 ships **block + mute only** (the two §16 controls the
  social graph needs); report / account-deletion / admin tooling are Phase 11.
- **Contact-based friend discovery, invite links, seeded-creator onboarding** —
  **Phase 12** onboarding (the broader cold-start mitigation). Phase 4's
  suggestions endpoint with its popular/recently-active fallback is the in-phase
  cold-start control.
- **The full five-tab Search (incl. People search)** — **Phase 6** (I1–I5). Phase
  4's "add a friend" surface drives suggestions + a minimal username/display-name
  people lookup (the `profiles` trigram indexes already exist), **not** the
  canonical `/search` People tab.
- **Mobile rate-and-post UI** — still **Phase 5+**; Phase 4 unblocks it (auth now
  exists) but does not build the `+` rate flow. The `+` tab remains the Phase 1
  placeholder.
- **Real PostHog / Sentry SDKs.** No SDK install or init; the three activation
  events emit through the `@legible/analytics` stub captor; edge functions log
  via structured `console.*`. Full wiring + sanity sweep is **Phase 12**.
- **Account brute-force / rate-limiting hardening beyond Supabase defaults.** MVP
  relies on Supabase Auth's built-in throttling; documented in RISKS as a
  follow-up, not built here.

## User stories

- As **a new user**, I want to sign up with email/password or Sign in with
  Apple, pick a unique username, set my display name / bio / avatar, and land on
  my own profile in under a minute and a half.
- As **a user**, I want to find people, send a friend request, accept incoming
  requests, follow creators, and see suggested people so the app is not empty.
- As **a user**, I want to block someone so they can no longer see my content or
  interact with me, and mute someone so they vanish from my feed without their
  knowing.
- As **a friend**, I want to actually see my accepted friends' `friends`-only
  ratings and activity — which today's owner/public-only RLS hides.
- As **a security reviewer**, I need username validation enforced server-side,
  the friend-acceptance race to collapse to one row, blocked users excluded from
  every read path, and SIWA wired to Apple's requirements for App Store parity.
- As **the build agent**, I need stable `/me`, `/profiles/*`, `/friends/*`,
  `/follows/*`, `/social/*` surfaces with typed DTOs and a `can_view` predicate
  so Phase 5's feed and Phase 8's profile read these without re-deriving the
  graph or the visibility rules.

## Data model

Phase 1 already created `profiles`
([`...000002_profiles.sql`](../../supabase/migrations/20260528000002_profiles.sql))
and `friendships` / `follows`
([`...000003_social_graph.sql`](../../supabase/migrations/20260528000003_social_graph.sql)),
with owner/public-only baseline RLS
([`...000014_baseline_rls.sql`](../../supabase/migrations/20260528000014_baseline_rls.sql)).
Phase 4 reuses these and adds the following **forward-only** migrations (exact
file split is a PLAN decision; the objects below are binding).

### Block + mute (new tables)

```sql
-- directional: blocker_id has blocked blocked_id
create table blocks (
  blocker_id uuid not null references profiles(id) on delete cascade,
  blocked_id uuid not null references profiles(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (blocker_id, blocked_id),
  check (blocker_id <> blocked_id)
);

-- directional: muter_id has muted muted_id (one-way feed/suggestion filter)
create table mutes (
  muter_id uuid not null references profiles(id) on delete cascade,
  muted_id uuid not null references profiles(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (muter_id, muted_id),
  check (muter_id <> muted_id)
);
```

Plus indexes for the reverse lookups the read paths need (`blocks(blocked_id)`,
`mutes(muter_id)`). RLS: a user reads/writes only their own `blocks`/`mutes`
rows.

### Friendship race-collapse guard (new migration / constraint)

The existing `friendships unique (requester_id, addressee_id)` does **not**
prevent a duplicate `A→B` + `B→A` pair. Phase 4 adds a **canonical-pair guard**
so concurrent or crossed requests collapse to one row — a unique index over the
ordered pair `least(requester_id, addressee_id), greatest(...)`, or an
equivalent trigger/upsert. **Exact mechanism is a PLAN decision** (see §Open
questions); the invariant — *at most one friendship row per unordered pair, and
crossed/simultaneous requests resolve to a single `accepted` row* — is binding
and SQL-testable.

### Block edge-cleanup (new trigger / handler)

When a `blocks` row is inserted, any `friendships` row between the two users (in
either direction) and any `follows` row (in either direction) is **removed**, and
new friend/follow edges are prevented while the block stands. **Mechanism
(trigger on `blocks` vs. edge-function handler in one transaction) is a PLAN
decision** (see §Open questions); the behavior is identical and SQL-testable.

### Friend-aware visibility (new predicate + RLS rewrite)

A SECURITY DEFINER predicate (the Phase 2 `media_visible_to` pattern):

- `are_friends(a uuid, b uuid) returns boolean` — true iff an `accepted`
  `friendships` row joins the unordered pair.
- `can_view(viewer uuid, owner_id uuid, vis text) returns boolean` — true iff
  `owner_id = viewer`, or `vis = 'public'`, or (`vis = 'friends'` **and**
  `are_friends(viewer, owner_id)`) — and in all non-owner branches the viewer is
  **not blocked by** the owner and has **not blocked** the owner.

The friends-sensitive **RLS SELECT policies on `ratings` and `activity_events`**
are rewritten from the Phase 1 `visibility = 'public' or owner` form to use
`can_view(...)`, so accepted friends finally see `friends` rows and blocked
viewers are excluded. Owner-write policies are unchanged. (Whether the
`activity_events` policy rewrite belongs here or is left for Phase 5 where the
feed consumes it is an open question — default: do it here.)

### Profile-row creation on sign-up

A new account needs a `profiles` row. **Mechanism is a PLAN decision** (see §Open
questions): an `auth.users` insert trigger (`handle_new_user`) that creates a
stub profile, vs. a `POST /me` "complete profile" endpoint that creates the row
once the user picks a username. Either way, `username` uniqueness + format is
enforced server-side and `account_created` fires once on account creation,
`profile_completed` once when the username + required profile fields are set.

### `profiles` (no schema change expected)

`avatar_url` is populated from an `avatar`-role `media_attachment` produced by
the Phase 2 pipeline; `default_visibility` is edited via `PATCH /me/profile`.
The existing `profiles_username_trgm_idx` / `profiles_display_name_trgm_idx`
back the minimal people-lookup the add-friend surface uses. A profile-edit
migration is added only if a column is missing (PLAN confirms).

### MVP limits (enforced server-side)

`username` 3–20 chars `^[a-z0-9_]+$` unique · `display_name` non-empty (length
cap per PLAN) · `bio` length-capped · `default_visibility ∈
{private,friends,public}` · avatar = 1 image via Phase 2 (`avatar` role) ·
suggestions ≤ 25 · blocks/mutes are directional and self-targets rejected.

## Interface

### Edge functions (Supabase Deno runtime, under `supabase/functions/`)

New functions following the Phase 2/3 pattern: typechecked handler modules
(importing `@legible/validators` / `@legible/analytics`) plus a Deno entrypoint
with injected ports (auth, db, captor) so handlers are unit-testable without a
live runtime. Bodies follow agentic context §18. Grouping (one `profiles`/`me`
function + one `social` function vs. a combined function) is a PLAN detail; the
routes below are binding. Email/password + SIWA session creation is handled by
the Supabase Auth platform + the mobile `supabase-js` client; the server
functions own profile/username and the social graph.

| Method + path | Behavior |
| --- | --- |
| `GET /me` | Auth required. Return the caller's `Profile`. |
| `PATCH /me/profile` | Auth required. Validate `UpdateProfileRequest`. Persist `display_name`/`bio`/`avatar` (via Phase 2 attach)/`default_visibility`. Enforce + (if changed) re-validate `username` uniqueness/format. Emit `profile_completed` on first completion. Return the updated `Profile`. |
| `GET /profiles/:username` | Auth required. Return the **minimal public profile** (header + counts), `can_view`-scoped. (Full identity surface is Phase 8.) |
| `POST /friends/request` | Auth required. Create/`upsert` a `pending` friendship via the canonical-pair guard; a crossing request collapses to one row; reject self-target and blocked pairs (403/409). |
| `POST /friends/accept` | Auth required; addressee only. Flip the row to `accepted`. Emit `first_friend_added` on the actor's first accepted friendship. |
| `DELETE /friends/:id` | Auth required; participant only. Reject (decline pending) / cancel (own pending) / unfriend (remove accepted) depending on state. |
| `POST /follows/:userId` | Auth required. Idempotent insert of a `follows` row; reject self + blocked. |
| `DELETE /follows/:userId` | Auth required. Idempotent remove. |
| `GET /social/friends` | Auth required. The caller's accepted friends. |
| `GET /social/following` | Auth required. The users the caller follows. |
| `GET /social/suggestions` | Auth required. ≤ 25 `SuggestionResult[]`: friends-of-friends + followed-by-friends ranked by mutual count, popular/recently-active fallback; excludes self/connected/pending/blocked. |
| `POST /blocks/:userId` | Auth required. Insert a `blocks` row; cascade edge-cleanup (remove friendship+follow both ways). Reject self. |
| `DELETE /blocks/:userId` | Auth required. Remove the block (no edge restore). |
| `POST /mutes/:userId` | Auth required. Insert a `mutes` row (one-way; target not notified). Reject self. |
| `DELETE /mutes/:userId` | Auth required. Remove the mute. |

(Block/mute route shapes — dedicated `/blocks|/mutes` paths vs. folding into
`/social/*` — are a PLAN detail; §18 does not pin them.)

### DTOs (`@legible/types` + `@legible/validators`, following §18)

- `UpdateProfileRequest` — `{ displayName?: string; bio?: string | null; avatarMediaAssetId?: string | null; defaultVisibility?: Visibility; username?: string }` (partial; at least one field).
- `UsernameSchema` — `z.string().regex(/^[a-z0-9_]+$/).min(3).max(20)`; the single source of truth for B3, reused client + server.
- `FriendRequestInput` / `AcceptFriendInput` — `{ addresseeId | friendshipId }`.
- `FollowInput` / `BlockInput` / `MuteInput` — `{ userId }` (self-target rejected).
- `PublicProfile` — `{ id; username; displayName; avatarUrl?; isCreator; counts: { friends; following; ratings; lists } }` (the §18 `PublicProfile`; full identity fields are Phase 8).
- `SuggestionResult` — `{ id; username; displayName; avatarUrl?; mutualCount; reason: 'friends_of_friends' | 'followed_by_friends' | 'popular' | 'recently_active' }`.

Reuse existing `Profile` / `Visibility` types and `ProfileSchema` /
`VisibilitySchema`. New schemas accept valid fixtures and reject: bad usernames
(too short/long, uppercase, `[^a-z0-9_]`, taken — uniqueness is a server check
surfaced as an error), bad `defaultVisibility`, and self-targeted
friend/follow/block/mute.

### `@legible/analytics` (extend the existing stub captor)

Extend the `AnalyticsEvent` union (today only `rating_created`) with the three
Phase 4 activation events, each with structured properties:

- `account_created` — `{ method: 'email' | 'apple' }`.
- `profile_completed` — `{ hasAvatar: boolean }`.
- `first_friend_added` — `{ friendId: string }`.

Add `emitAccountCreated` / `emitProfileCompleted` / `emitFirstFriendAdded`
helpers mirroring `emitRatingCreated`, spy-tested; `noopCaptor` stays the
default until Phase 12. The mobile app instantiates a captor (no-op until Phase
12) and emits from the right surface; whether each event fires client-side or in
the edge function is a PLAN detail (the **once-per-user** guarantee is binding).

### Mobile app (`apps/mobile`, Expo Router) — first user-facing surface

- **Auth session.** Add `@supabase/supabase-js` + a session provider; gate the
  router on session state. The session persists across reloads (secure storage).
- **`(auth)` route group.** Sign-in, sign-up (email/password), **Sign in with
  Apple** button (`expo-apple-authentication`), and username-setup / profile
  completion. Forms use the existing React Hook Form + Zod + TanStack Query, with
  `UsernameSchema` client-side and the server check authoritative.
- **`(tabs)` shell.** Unchanged five-tab layout (Home / Search / + / Lists /
  Profile) now gated behind auth. The **Profile tab** renders the real minimal
  profile (replacing the Phase 1 placeholder) with an Edit affordance for the
  owner; the **Profile-edit screen** persists via `PATCH /me/profile` incl.
  avatar pick → Phase 2 upload → attach.
- **Friends & Suggestions surface.** A screen (reachable from Profile/Search)
  listing accepted friends, **incoming friend requests** (accept/reject),
  followed users, and suggestions with add-friend / follow actions; follow
  buttons on viewed profiles.
- **Block / mute management.** Block / unblock / mute / unmute actions on a
  profile or a management list, with a **destructive-action confirmation on
  block** (per project M3 confirmation requirement, applied to block here).

### CLI / scripts touched

- `supabase/package.json`: add `db:assert-social` (asserts `blocks` / `mutes`
  tables + indexes, the friendship canonical-pair guard, `follows`, the
  `are_friends` / `can_view` functions, the friend-aware RLS policies, and the
  block edge-cleanup mechanism) and `test:social-rls` (psql test of the friend
  lifecycle + race-collapse, follow/unfollow, suggestions exclusions, block
  edge-cleanup + content-hiding, mute filter, and friend-aware visibility). Same
  `docker exec … psql` pattern Phase 1/2/3 used for `db:assert-*` / `test:*-rls`.
- New packages (if any) get standard `test` / `typecheck` / `lint` scripts so
  repo-wide `pnpm -r` gates pick them up.

## Dependencies

### Tooling / runtime (unchanged from Phase 1/2/3)

- pnpm 10.x, Node 20 LTS, `supabase` CLI + Docker for the local stack; Deno
  runtime bundled with the Supabase CLI for `functions` typecheck/serve;
  jest-expo + React Native Testing Library (already wired in Phase 1) for the new
  screen tests.

### New libraries

- **Mobile:** `@supabase/supabase-js` (auth session + typed RPC/REST),
  `expo-apple-authentication` (native SIWA), and a secure session store
  (`expo-secure-store` or the Supabase SDK's storage adapter). Exact versions are
  pinned to Expo SDK 54 compatibility at PLAN/`/goal` time. TanStack Query, React
  Hook Form, and Zod are already present.
- `zod` ^3 (already present) for the new DTO schemas. The pure social/username
  logic needs **no** new runtime library.

### Services

- **Supabase Auth** — email/password is built in; **Sign in with Apple** needs
  the Apple provider configured (Apple Service ID + key) on the Supabase project
  and an Apple Developer account for on-device/TestFlight (the `M-siwa-device`
  blocker). The automated gate does **not** require either — username/profile/
  social logic is validated by Vitest + psql, and SIWA is exercised by a mocked
  client in RNTL.
- **Supabase** local stack for `db:reset` / `db:assert-social` /
  `test:social-rls` and the manual live e2e check.

### Env vars

- Reuse `EXPO_PUBLIC_SUPABASE_URL`, `EXPO_PUBLIC_SUPABASE_ANON_KEY`,
  `SUPABASE_SERVICE_ROLE_KEY` from Phase 1.
- New (live SIWA path only; never bundled): Apple provider config on the Supabase
  project (`APPLE_SERVICE_ID`, Apple key) — documented in `.env.example` /
  Supabase config. Their absence does not affect the automated gate.

## Observability

- **Logs.** Edge functions emit structured `console.*` JSON (request id, route,
  outcome, actor/target id, edge type; never secrets or tokens). Sentry
  breadcrumbs wired in Phase 12.
- **Metrics.** Phase 4 owns the three activation events (partial O2):
  `account_created`, `profile_completed`, `first_friend_added`, emitted through
  the `@legible/analytics` stub captor with structured properties, **once per
  user**. No real PostHog client until Phase 12.
- **Alerts.** None in Phase 4. (Auth abuse / brute-force alerting is documented
  in RISKS as a Supabase-default-plus-follow-up; not built here.)

## Deployment

- **Feature flag.** None — accounts + social graph are foundational, not gated.
  (FYP and any abuse-prone surfaces are flagged in their own phases.)
- **Migration.** Yes — `blocks` / `mutes` tables, the friendship canonical-pair
  guard, the block edge-cleanup, the `are_friends` / `can_view` predicate, the
  friends-sensitive RLS rewrite, and (if chosen) the `handle_new_user` trigger.
  All forward-only SQL under `supabase/migrations/`. Local rollback =
  `supabase db reset`.
- **Rollback plan.** Nothing is in production. Schema additions are additive; the
  RLS rewrite uses `create or replace policy`-style forward migrations (drop +
  recreate the named SELECT policy). A later phase needing to change a Phase-4
  object writes a new forward-only migration. The mobile auth gate is shipped
  behind the same EAS/dev build; no production users yet.

## Out of scope / future work

- Full profile-identity surface — Top 5s / taste tags / Top Genres / featured
  lists / full stats / locked profile tabs / graceful-empty other-profiles
  (Phase 8, B5/J).
- Feed, post detail, likes, comments, saves, reactions (Phase 5).
- Notifications bell / tabs / push (Phase 10); Phase 4 surfaces incoming friend
  requests on the Friends screen only.
- Report / delete-own-account / delete-own-content / admin moderation (Phase 11).
- Full five-tab Search incl. People tab (Phase 6); Phase 4 uses suggestions + a
  minimal username/display-name lookup for "add a friend".
- Mobile rate-and-post `+` UI (Phase 5+).
- Contact-based discovery / invite links / seeded-creator onboarding (Phase 12).
- Real PostHog / Sentry SDK install + sanity sweep (Phase 12).
- Auth brute-force / rate-limiting hardening beyond Supabase defaults
  (documented RISK; revisit pre-TestFlight).

## Decisions locked at /scope-feature

User-confirmed during the scope interview (2026-05-29):

1. **Full accounts & social UI — not a backend-only vertical.** Unlike Phases
   1–3, Phase 4 ships the mobile UI: auth screens (incl. native SIWA),
   username/profile-completion, the real Profile tab + edit, the
   Friends & Suggestions surface, and block/mute management with a block
   confirmation. The automated gate adds RNTL screen tests (mocked Supabase
   client) on top of the Vitest + psql proofs; SIWA-on-device + TestFlight + live
   e2e are manual checks. *(This is the largest of the offered options — see
   RISKS "20-turn brake" for the sequencing mitigation.)*
2. **Land the friend-aware visibility predicate AND rewrite friends-sensitive
   RLS now.** `are_friends` / `can_view` plus the `ratings` + `activity_events`
   SELECT-policy rewrite ship in Phase 4, unblocking Phase 5's feed privacy;
   Phase 11 still owns the full RLS audit + CI regression gate. Proven by
   `test:social-rls`.
3. **Suggestions = friends-of-friends + followed-by-friends with a
   popular/recently-active fallback.** Ranked by mutual-connection count; the
   fallback handles the cold-start empty-graph case within Phase 4 (broader
   onboarding-based discovery is Phase 12).
4. **Block and mute are dedicated directional tables; block cleans up edges.**
   New `blocks` + `mutes` tables. Blocking auto-removes any friendship/follow in
   both directions and prevents re-friending/following while blocked (unblock
   does not restore). Mute is a one-way feed/suggestion filter — no edge change,
   no notification.

## Open questions / blockers

Unknowns recorded in prose for `/plan-feature` to resolve or for `/goal` to
surface — **not** placeholders in any executable area.

1. **Profile-row creation mechanism.** `auth.users` insert trigger
   (`handle_new_user` → stub profile, username set later) vs. a `POST /me`
   complete-profile endpoint that creates the row at username pick. Affects where
   `account_created` vs. `profile_completed` fire and how username uniqueness is
   enforced at signup. PLAN decides.
2. **Friendship race-collapse mechanism.** Canonical-pair unique index on
   `least/greatest` + upsert, vs. a trigger normalizing the pair, vs. handler
   transaction with an advisory lock. PLAN picks one; `db:assert-social` asserts
   the chosen object, `test:social-rls` asserts the collapse behavior.
3. **Block edge-cleanup mechanism.** Trigger on `blocks` insert (DB guarantees
   the cleanup) vs. edge-function handler in one transaction. PLAN decides;
   affects what `db:assert-social` asserts.
4. **`activity_events` RLS rewrite location + block exclusion shape.** Confirm
   the `activity_events` SELECT-policy rewrite belongs in Phase 4 (default: yes,
   alongside `ratings`), and whether block-exclusion lives inside `can_view` or
   in a separate policy clause. PLAN confirms what `test:social-rls` asserts.
5. **Suggestions implementation + ranking-helper home.** SQL function/view vs.
   edge-function query; and whether the pure ranking/scoring helper lives in a
   new `@legible/social` package, in `@legible/validators`, or inline in the edge
   function. PLAN picks a home so the automated test target is concrete.
6. **SIWA automatable depth.** How much of B2 is automated (SIWA button renders +
   identity-token-exchange handler unit-tested with a mocked Apple credential +
   simulator render) vs. manual (`M-siwa-device`: real device + TestFlight,
   gated on an Apple Developer account). PLAN sets the automated/manual line.
7. **Edge-function grouping.** One `profiles`/`me` + one `social` function vs. a
   combined function; and whether sign-up/username need a server function at all
   or are client-driven via `supabase-js` + a `handle_new_user` trigger + the
   `PATCH /me/profile` username path. PLAN decides; routes above are binding.
8. **Friend-request notification row now vs. Phase 10.** Whether
   `POST /friends/request` writes a `notifications` row in Phase 4 (consumed by
   Phase 10's bell later) or Phase 10 owns it end-to-end. Default: defer the row
   to Phase 10; Phase 4 surfaces incoming requests by querying `friendships`
   directly.
9. **Mobile session/route-group structure.** The `(auth)` vs. `(tabs)` Expo
   Router group layout, session provider, and secure-storage adapter choice
   (`expo-secure-store` vs. the Supabase SDK default). PLAN confirms the
   structure the RNTL tests assert against.

## Blockers

- **B-apple-developer-account.** Required for the SIWA entitlement on a real
  device and TestFlight (`M-siwa-device`, the on-device half of B2). The
  automated gate (mocked client + simulator) and the rest of the phase do not
  depend on it; B2's device/TestFlight tick stays open until the account +
  provisioning exist.
- **B-supabase-auth-apple-config.** The Supabase project's Apple provider
  (Service ID + key) must be configured for the **live** SIWA token exchange.
  Not needed for the automated gate (mocked) or for email/password sign-up.
- **B-supabase-services-up.** The local stack must be up (`supabase start`)
  before the SQL-backed verifier commands run (carried over from Phase 1/2/3).
