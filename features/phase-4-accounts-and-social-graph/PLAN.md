# PLAN: phase-4-accounts-and-social-graph

> Plan stage for Phase 4 (accounts & social graph). Source-of-truth scope:
> [`SPEC.md`](SPEC.md), [`ACCEPTANCE.md`](ACCEPTANCE.md) (items P4a–P4x → project
> B1(finish)/B2/B3/B4 + C1–C4 + partial O2), [`VERIFY.md`](VERIFY.md),
> [`RISKS.md`](RISKS.md). Approved by the user on 2026-05-29. `/goal` may edit
> only files in the Allowed Files table below (RULES R5).

## Strategy

This is the largest phase scoped so far — the full backend (auth/profile/social
endpoints + friend-aware RLS + block/mute + suggestions) **and** the project's
first user-facing mobile UI. To survive the 20-turn brake (RISKS), build it
**backend-first** so a brake mid-UI still leaves a verifiable backend vertical
and a clean re-plan boundary. Each backend track stays deterministically
verifiable **without network or a served edge runtime**, mirroring Phases 2/3
(pure logic in packages + SQL proofs); the UI is verified with React Native
Testing Library against a **mocked Supabase client** (jest-expo, already wired in
Phase 1), and live SIWA/device/e2e are manual checks.

1. **`@legible/types` + `@legible/validators`** gain the profile/social DTOs:
   `UsernameSchema` (single source of truth for B3 — `^[a-z0-9_]+$`, 3–20),
   `UpdateProfileRequest`, `PublicProfile`, `FriendRequestInput`,
   `AcceptFriendInput`, `FollowInput`, `BlockInput`, `MuteInput`,
   `SuggestionResult` (+ `SuggestionReason`), `FriendshipStatus`, with
   accept/reject tests (bad/edge usernames, bad visibility, self-targets) —
   **P4c, P4s**.
2. **`@legible/analytics`** extends the existing `AnalyticsEvent` union (today
   only `rating_created`) with `account_created` / `profile_completed` /
   `first_friend_added`, each with structured properties, plus `emit*` helpers
   and spy tests; `noopCaptor` stays the default until Phase 12 — **P4t** (partial
   O2).
3. **Three forward-only migrations.** `0020` adds dedicated directional `blocks`
   + `mutes` tables (+ reverse-lookup indexes + owner-only RLS). `0021` adds the
   friendship **canonical-pair unique index** (race-collapse) + a block
   **edge-cleanup** trigger (`after insert on blocks` removes friendship+follow
   both ways) + **block-prevents-edge** `before insert` triggers on
   `friendships`/`follows`. `0022` adds the `are_friends(a,b)` + `can_view(viewer,
   owner, vis)` SECURITY DEFINER predicates (mirroring Phase 2's
   `media_visible_to`, with block-exclusion inside `can_view`) and **rewrites the
   friends-sensitive SELECT policies** on `ratings` + `activity_events` to use
   `can_view`. Putting these invariants in the DB makes **P4h/P4l/P4n** testable
   by inserting rows directly — no served function required.
4. **Two psql scripts.** `db-assert-social` asserts every new object (tables,
   indexes, the canonical-pair guard, the triggers, `are_friends`/`can_view`, the
   rewritten policies) — **P4v**. `test-social-rls` exercises the behavior end to
   end against ephemeral `begin…rollback` fixtures: friend lifecycle +
   race-collapse, follow/unfollow, suggestions cap+exclusions+fallback, block
   edge-cleanup + content-hiding, mute one-way filter, friend-aware visibility,
   username uniqueness, avatar attach, minimal-profile read scoping — **P4c, P4e,
   P4f, P4g, P4h, P4i, P4j, P4k, P4l, P4m, P4n**.
5. **Two edge functions** (`profiles`, `social`) wire the contract behind the
   Phase-2/3 ports pattern: a `tsc`-typechecked `types.ts` (ports) + `handlers.ts`
   (pure handler logic against ports + `@legible/*`) and `tsc`-excluded Deno glue
   `index.ts` (router, mount-strip) + `runtime.ts` (supabase-js). The automated
   gate for the functions is **typecheck only** (**P4u**); the live flows are
   `M-auth-e2e` / `M-block-mute-e2e`.
6. **Mobile UI** (the tail, Steps 9–13): add `@supabase/supabase-js` +
   `expo-apple-authentication` + a session-storage adapter; a `SessionProvider` +
   `useSession` over `onAuthStateChange`; TanStack-Query API hooks calling the
   edge functions; a mobile no-op captor that emits the three activation events.
   Then the `(auth)` screens (email sign-in/up, native SIWA, username setup), the
   real Profile tab + edit-profile, the friends/suggestions screen, and block/mute
   management with a destructive confirmation — each covered by RNTL — **P4a,
   P4b, P4d, P4o, P4p, P4q, P4r**.

**Design choices that keep the automated gate green and network/Apple-free:** the
race-collapse, block-cleanup, and friend-aware visibility invariants live in the
DB (SQL-testable without serving a function); supabase-js sits behind ports in
`tsc`-excluded files (same pattern as Phase 2/3); the analytics emits are pure
functions spy-tested in their package; the mobile screens are tested with a
mocked Supabase client + session so RNTL never touches a network or Apple.

## Resolved scope decisions

These close the SPEC §Open questions so `/goal` is bounded:

1. **Profile-row creation → server-side, NOT an `auth.users` trigger.** (SPEC
   OQ#1) A `handle_new_user` trigger would auto-insert a `profiles` row on every
   `auth.users` insert, which **collides with the existing `seed.sql` and the
   Phase 2/3 RLS test scripts** (`scripts/test-ratings-rls.sql`,
   `scripts/test-media-rls.sql`) — all of which `insert into profiles` directly
   and would then hit a duplicate-PK on `db:reset` / those tests (out of this
   phase's scope to edit). So the `profiles` row is created **server-side on
   profile completion**: the `profiles` edge function upserts by `id = auth.uid()`
   when the user sets a username (`PATCH /me/profile`). `account_created` fires
   client-side on signup; `profile_completed` fires when a valid username +
   profile is first persisted. Username uniqueness/format is enforced in the
   handler (`UsernameSchema`) + the existing `profiles.username unique` constraint.
2. **Friendship race-collapse → canonical-pair unique index.** (SPEC OQ#2) Add
   `friendships_pair_uidx on friendships (least(requester_id, addressee_id),
   greatest(requester_id, addressee_id))`. The existing `unique(requester_id,
   addressee_id)` stays; the new index forbids the crossed `A→B`+`B→A` duplicate.
   The request handler upserts and treats a unique-violation on the crossed pair
   as "edge already exists" (idempotent). Asserted by `db-assert-social`; the
   collapse behavior is proven in `test-social-rls`.
3. **Block edge-cleanup + block-prevents-edge → DB triggers.** (SPEC OQ#3) `after
   insert on blocks for each row` deletes friendship rows (either direction) and
   follow rows (either direction) between the pair; `before insert on friendships`
   and `before insert on follows` raise if a `blocks` row exists in either
   direction. DB-guaranteed, SQL-testable, no served function — the Phase-3
   trigger philosophy.
4. **Friend-aware RLS → land now for `ratings` AND `activity_events`; block
   exclusion inside `can_view`.** (SPEC OQ#4, scope decision 2) `are_friends(a
   uuid, b uuid) returns boolean` = an `accepted` friendship joins the unordered
   pair. `can_view(viewer uuid, owner_id uuid, vis text) returns boolean`: true if
   `owner_id = viewer`; else **false if a block exists either direction**; else
   `vis='public'` → true, `vis='friends'` → `are_friends(viewer, owner_id)`,
   `vis='private'` → false. Both are `stable security definer set search_path =
   public` (the `media_visible_to` pattern). The Phase-1 policies
   `ratings_select_public_or_owner` and `activity_events_select_public_or_owner`
   are **dropped and recreated** to use `can_view(auth.uid(), <owner>, visibility)`.
   Verified **backward-compatible** with Phase 3: P3n (a non-friend stranger sees
   public, not friends/private) still holds under `can_view`.
5. **Suggestions → a SQL `friend_suggestions(viewer uuid, max_n int default 25)`
   function; no new package.** (SPEC OQ#5) Returns `(id, mutual_count, reason)`
   for ≤ `max_n` candidates: friends-of-friends + followed-by-friends ranked by
   mutual-connection count, excluding self / already-connected (accepted **or**
   pending) / blocked / muted, with a fallback to popular (most-followed) /
   recently-active profiles when the 2nd-degree set is empty. `security definer`
   so it sees the graph regardless of caller RLS. The `social` edge function calls
   it and shapes `SuggestionResult[]`; the DTO/Zod live in types/validators.
   Asserted by `test-social-rls`. (Avoids a new workspace package — keeps the diff
   bounded against the 20-turn brake.)
6. **SIWA automatable depth.** (SPEC OQ#6) Automated: the SIWA button renders in
   the sign-in screen (RNTL) and a pure `signInWithApple(client, identityToken)`
   wrapper is unit-tested with a mocked supabase-js `signInWithIdToken` (asserts
   provider `'apple'` + the token are forwarded and the result is mapped). Manual:
   `M-siwa-device` (real device + TestFlight), gated on
   `B-apple-developer-account` + `B-supabase-auth-apple-config`.
7. **Edge-function grouping → two functions.** (SPEC OQ#7) `profiles` (`GET /me`,
   `PATCH /me/profile`, `GET /profiles/:username`) + `social` (`/friends/*`,
   `/follows/*`, `/social/*`, `/blocks/*`, `/mutes/*`). Mirrors Phase 3's
   `items`+`ratings` split.
8. **Friend-request notification row → deferred to Phase 10.** (SPEC OQ#8) Phase 4
   surfaces incoming requests by querying `friendships` (status `pending`,
   addressee = me) on the friends screen; no `notifications` write here.
9. **Mobile session/route-group structure.** (SPEC OQ#9) `app/_layout.tsx` wraps
   `<QueryClientProvider><SessionProvider>` and registers Stack screens for
   `(auth)`, `(tabs)`, and the detail routes (`edit-profile`, `friends`,
   `blocked`). `app/index.tsx` redirects by session state: no session →
   `/(auth)/sign-in`; session but no completed profile → `/(auth)/username`; else
   → `/home`. `SessionProvider` uses supabase-js `onAuthStateChange` + a
   session-storage adapter (`expo-secure-store` or async-storage — exact pick at
   `/goal` per SDK 54 compatibility). RNTL mocks `src/lib/supabase.ts` + the
   session hook.

## Allowed Files

`/goal` may edit only files listed here (RULES R5). Net-new directories are
scoped as globs because every file under them is owned by this phase; everything
else is explicit. Files marked *(optional)* may be left untouched.

| File | Why it may change | Acceptance link |
| --- | --- | --- |
| `packages/types/src/profile.ts` | Add `UpdateProfileRequest`, `PublicProfile` types | P4d, P4f, P4s |
| `packages/types/src/social.ts` | New: `FriendRequestInput`, `AcceptFriendInput`, `FollowInput`, `BlockInput`, `MuteInput`, `SuggestionResult`, `SuggestionReason`, `FriendshipStatus` | P4g–P4n, P4s |
| `packages/types/src/index.ts` | Re-export the new profile/social types | P4s |
| `packages/validators/src/profile.ts` | Add `UsernameSchema`, `UpdateProfileRequestSchema`, `PublicProfileSchema` | P4c, P4d, P4s |
| `packages/validators/src/social.ts` | New: Zod schemas for the social DTOs (self-target rejection) | P4s |
| `packages/validators/src/index.ts` | Re-export the new schemas | P4s |
| `packages/validators/src/__tests__/schemas.test.ts` | Accept/reject tests (username 3–20/`[a-z0-9_]`, bad visibility, self-targets) | P4c, P4s |
| `packages/validators/src/__tests__/fixtures.ts` | Reference + tampered fixtures for the new DTOs | P4s |
| `packages/validators/src/__tests__/equals.test.ts` | *(optional)* `z.infer` ⟷ types equivalence for `PublicProfile`/`SuggestionResult` entity-shaped DTOs (request DTOs excluded per the Phase-3 `exactOptionalPropertyTypes` rationale) | P4s |
| `packages/analytics/src/index.ts` | Extend `AnalyticsEvent` union + add `emitAccountCreated`/`emitProfileCompleted`/`emitFirstFriendAdded` | P4t |
| `packages/analytics/src/__tests__/captor.test.ts` | Spy tests for the three new activation events | P4t |
| `supabase/migrations/20260528000020_block_mute.sql` | `blocks` + `mutes` tables, reverse-lookup indexes, owner-only RLS | P4l, P4m |
| `supabase/migrations/20260528000021_friend_constraints.sql` | `friendships_pair_uidx` canonical-pair guard; block edge-cleanup trigger; block-prevents-edge `before insert` triggers on friendships/follows | P4h, P4l |
| `supabase/migrations/20260528000022_friend_visibility.sql` | `are_friends` + `can_view` functions; `friend_suggestions` function; rewrite `ratings`/`activity_events` SELECT policies to use `can_view` | P4j, P4n |
| `supabase/scripts/db-assert-social.sql` | Schema assertions for all new objects (tables, indexes, guard, triggers, functions, rewritten policies) | P4v |
| `supabase/scripts/test-social-rls.sql` | Behavior proofs: friend lifecycle + race-collapse, follow/unfollow, suggestions, block cleanup + hiding, mute filter, friend-aware visibility, username uniqueness, avatar attach, profile read | P4c, P4e, P4f, P4g, P4h, P4i, P4j, P4k, P4l, P4m, P4n |
| `supabase/package.json` | Add `db:assert-social` + `test:social-rls` scripts (docker/psql idiom) | P4v, P4w |
| `supabase/seed.sql` | *(optional)* ensure no seeded friendship pair violates the new canonical-pair index; optionally seed a couple of follows for local suggestion demos; keep `db:assert-seed` thresholds | P4v |
| `supabase/functions/profiles/**` | New `profiles` edge function: `types.ts`, `handlers.ts` (`GET /me`, `PATCH /me/profile` incl. username/avatar/`profile_completed`, `GET /profiles/:username`), `index.ts` (router, excluded), `runtime.ts` (supabase-js, excluded) | P4d, P4f, P4u |
| `supabase/functions/social/**` | New `social` edge function: `types.ts`, `handlers.ts` (friends/follows/suggestions/blocks/mutes + `first_friend_added`), `index.ts` (router, excluded), `runtime.ts` (supabase-js + `friend_suggestions` call, excluded) | P4g–P4m, P4u |
| `supabase/functions/tsconfig.json` | Add `profiles/index.ts`, `profiles/runtime.ts`, `social/index.ts`, `social/runtime.ts` to `exclude` | P4u |
| `supabase/functions/deno.json` | *(optional)* only if a new import-map entry is needed (none expected — validators/analytics/types already mapped) | P4u |
| `apps/mobile/package.json` | Add deps `@supabase/supabase-js`, `expo-apple-authentication`, a session-storage adapter, `@legible/analytics` | P4a, P4b, P4o, P4t |
| `apps/mobile/app.json` | Add the `expo-apple-authentication` plugin + `ios.usesAppleSignIn: true` (no EAS build this phase) | P4b |
| `apps/mobile/jest.config.js` | Map `@legible/analytics` to source; add the new native deps to `transformIgnorePatterns` | P4o–P4r |
| `apps/mobile/jest.setup.ts` | Extend the expo-router mock (`Redirect`, `useRouter`, `Link`, `useLocalSearchParams`, `Stack.Screen`); mock supabase-js / expo-apple-authentication / storage adapter | P4o–P4r |
| `apps/mobile/app/_layout.tsx` | Wrap `QueryClientProvider` + `SessionProvider`; register `(auth)` + detail Stack screens | P4o |
| `apps/mobile/app/index.tsx` | Session-based redirect (no session → auth; no profile → username; else → home) | P4o |
| `apps/mobile/app/(auth)/**` | New: `_layout.tsx`, `sign-in.tsx` (email + SIWA button), `sign-up.tsx`, `username.tsx` | P4a, P4b |
| `apps/mobile/app/(tabs)/profile.tsx` | Replace the Phase-1 placeholder with the real minimal profile + owner Edit/Friends affordances | P4p |
| `apps/mobile/app/edit-profile.tsx` | New: profile-edit screen (RHF + Zod; avatar pick → Phase 2 upload/attach) → `PATCH /me/profile` | P4d, P4e |
| `apps/mobile/app/friends.tsx` | New: friends + incoming requests (accept/reject) + following + suggestions (add/follow) | P4q |
| `apps/mobile/app/blocked.tsx` | New: block/mute management (unblock/unmute) + block confirmation entry | P4r |
| `apps/mobile/src/lib/supabase.ts` | New: the Supabase client (anon key + session-storage adapter) | P4o |
| `apps/mobile/src/routes.ts` | New (added turn 4): `ROUTES` map + `toHref()` bridge to Expo Router's `Href` (single controlled cast so navigation typechecks under the stale generated typed-routes) | P4o |
| `apps/mobile/src/auth/**` | New: `SessionProvider.tsx`, `useSession.ts`, `useAuth.ts` (sign-in/up/`signInWithApple` wrapper/sign-out) | P4a, P4b, P4o |
| `apps/mobile/src/api/**` | New: `client.ts` (authed fetch to `/functions/v1/*`) + `profile.ts` / `social.ts` TanStack-Query hooks | P4d, P4q, P4r |
| `apps/mobile/src/analytics/**` | New: mobile captor instance (noop until Phase 12) + the activation-event emit calls | P4t |
| `apps/mobile/src/components/**` | New components only: `ConfirmDialog.tsx`, `Avatar.tsx`, form fields (existing `Bell.tsx`/`PlaceholderScreen.tsx` unchanged) | P4p, P4q, P4r |
| `apps/mobile/src/__tests__/**` | New RNTL suites (`auth-routing`, `profile-edit`, `friends`, `block-mute`, `siwa`); existing `tab-shell.test.tsx` may need a tweak if the router mock changes | P4o–P4r, P4b |
| `.env.example` | Add a commented Apple-provider note (live SIWA config; no required new vars for the automated gate) | P4b (manual) |
| `pnpm-lock.yaml` | New mobile deps resolve into the lockfile | P4x |
| `package.json` | *(optional)* fold `db:assert-social` into the root `supabase:assert` convenience script | P4v |
| `CURRENT.md` | Track active stage, turn, timestamp, activity log (R2) | All |
| `features/phase-4-accounts-and-social-graph/PLAN.md` | Record approved scope updates if `/goal` finds a needed file outside this set (R5) | All |
| `features/phase-4-accounts-and-social-graph/VERIFY.md` | `/goal`/verifier fill in Last-result + Evidence Log | All |
| `features/phase-4-accounts-and-social-graph/NEXT_SESSION.md` | Turn status, evidence, blockers, next prompt (R3 exception) | All |

> **Not in scope (do not edit):** `supabase/config.toml` (enabling the Apple
> provider needs secrets and risks breaking `supabase start`; live SIWA config is
> the `B-supabase-auth-apple-config` manual step), and the existing Phase 2/3 SQL
> scripts (`test-ratings-rls.sql`, `test-media-rls.sql`, `db-assert-*`) — the RLS
> rewrite is designed to keep them green without edits.

## Reused Utilities

| Utility | Used by step | Notes |
| --- | --- | --- |
| `@legible/config/tsconfig.base.json` + root flat `eslint.config.mjs` | 1, 2, 8 | New DTO files + edge functions extend the shared strict base; ESLint resolves the root flat config by walking up. |
| `vitest` 1.6.0 + validators/analytics `vitest.config.ts` shape | 1, 2 | New schema + captor tests reuse the existing Vitest setup. |
| Existing `VisibilitySchema` / `ProfileSchema` (`@legible/validators`) + `Visibility`/`Profile` types | 1, 8 | Reuse for `UpdateProfileRequest`/`PublicProfile`; do not re-derive visibility. |
| `media_visible_to` SECURITY DEFINER pattern (`…0017`) | 5 | `are_friends`/`can_view` mirror it (`stable security definer set search_path = public`); `can_view` is the simpler owner/block/friends/public/private predicate. |
| Existing `friendships` (`status`, `requester_id`/`addressee_id`, `*_idx`) + `follows` (`follower_id`/`following_id`, `follows_following_idx`) (`…0003`) | 3, 5 | Phase 4 adds the canonical-pair index, the block triggers, and the suggestion/visibility functions on top; the base tables already exist. |
| Phase-1 baseline RLS policy names `ratings_select_public_or_owner` / `activity_events_select_public_or_owner` (`…0014`) | 5 | The rewrite `drop policy … ; create policy …` replaces exactly these two SELECT policies with `can_view`; owner-write policies untouched. |
| `ratings` / `activity_events` column shapes (`user_id`/`visibility`; `actor_id`/`visibility`) (`…0006`/`…0009`) | 5, 6 | `can_view(auth.uid(), user_id, visibility)` and `can_view(auth.uid(), actor_id, visibility)` respectively. |
| Phase-2 `media_attachments` insert policy + `avatar` role + `/media/attachments` pipeline (`…0017`) | 6, 11 | Avatar attaches as `target_type='profile'`, `role='avatar'`; ownership-403 is the existing Phase-2 policy. |
| Edge-function ports pattern (`types.ts`+`handlers.ts` typechecked; `index.ts`/`runtime.ts` `tsc`-excluded; `path.replace(/^\/(functions\/v1\/)?<name>/, '')` router; `getUserFromRequest` Bearer→`auth.getUser`) | 8 | `profiles`/`social` mirror `ratings`/`items` exactly. |
| Assertion-script idiom (`do $$ … raise exception/notice $$`, `begin; … rollback;`, `docker exec … psql … < scripts/X.sql`, `set_config('role','authenticated',true)` + `set_config('request.jwt.claims','{"sub":…}',true)`, trailing `\echo`) | 6, 7 | `db-assert-social`/`test-social-rls` mirror `db-assert-ratings`/`test-ratings-rls`. |
| Seed `auth.users` insert pattern + stable seed UUIDs | 7 | `test-social-rls` ephemeral fixtures mirror `test-ratings-rls` (owner/friend/stranger/blocked + FoF chains). |
| jest-expo + RNTL setup, the expo-router mock, `moduleNameMapper`, `transformIgnorePatterns` (`apps/mobile/jest.*`) | 9–13 | The new screen tests reuse + extend this; the existing `tab-shell.test.tsx` is the reference. |
| TanStack Query v5 + React Hook Form + Zod (already in `apps/mobile`) | 10–13 | Forms + data hooks reuse the installed libs; only supabase-js + apple-auth + storage are new deps. |
| `@legible/ui` `tokens` | 9–13 | All new screens/components use the Legible theme tokens (no ad-hoc colors). |

## Steps Ordered

### Step 1 — Profile/social DTO types, schemas, and tests

- Files: `packages/types/src/profile.ts`, `packages/types/src/social.ts`, `packages/types/src/index.ts`, `packages/validators/src/profile.ts`, `packages/validators/src/social.ts`, `packages/validators/src/index.ts`, `packages/validators/src/__tests__/schemas.test.ts`, `packages/validators/src/__tests__/fixtures.ts`, `packages/validators/src/__tests__/equals.test.ts` *(optional)*
- Change: Add `UsernameSchema` (`z.string().regex(/^[a-z0-9_]+$/).min(3).max(20)`),
  `UpdateProfileRequest`(Schema) (`displayName?`, `bio? nullable`,
  `avatarMediaAssetId? nullable`, `defaultVisibility?`, `username?`; `.refine`
  at-least-one-field), `PublicProfile`(Schema) (`id`/`username`/`displayName`/
  `avatarUrl?`/`isCreator`/`counts`), and the social DTOs
  (`FriendRequestInput`/`AcceptFriendInput`/`FollowInput`/`BlockInput`/`MuteInput`
  — each with a `userId`/`addresseeId`/`friendshipId` uuid; self-target rejection
  is a handler concern but the schema validates uuid shape), `SuggestionResult`
  (`id`/`username`/`displayName`/`avatarUrl?`/`mutualCount`/`reason`),
  `SuggestionReason` enum, `FriendshipStatus` enum. Accept valid fixtures; reject
  too-short/long/uppercase/`[^a-z0-9_]` usernames, bad `defaultVisibility`, empty
  `UpdateProfileRequest`. Request DTOs stay out of `equals.test.ts` per the Phase-3
  `exactOptionalPropertyTypes` rationale; add `PublicProfile`/`SuggestionResult`
  equivalence only if it types cleanly.
- Reuses: `VisibilitySchema`/`ProfileSchema`, validators test harness
- Acceptance link: P4c, P4d, P4f, P4s

### Step 2 — Extend `@legible/analytics` with the activation events

- Files: `packages/analytics/src/index.ts`, `packages/analytics/src/__tests__/captor.test.ts`
- Change: Extend `AnalyticsEvent` with `{ name: 'account_created'; properties: {
  method: 'email' | 'apple' } }`, `{ name: 'profile_completed'; properties: {
  hasAvatar: boolean } }`, `{ name: 'first_friend_added'; properties: { friendId:
  string } }`. Add `emitAccountCreated`/`emitProfileCompleted`/
  `emitFirstFriendAdded` mirroring `emitRatingCreated`. Spy test: each helper
  forwards exactly one event with the expected properties; `noopCaptor` stays
  safe.
- Reuses: existing `Captor`/`captureEvent`/`noopCaptor`
- Acceptance link: P4t

### Step 3 — Migration: `blocks` + `mutes` tables

- Files: `supabase/migrations/20260528000020_block_mute.sql`
- Change: Create directional `blocks (blocker_id, blocked_id, created_at, pk
  (blocker_id, blocked_id), check (blocker_id <> blocked_id))` and `mutes
  (muter_id, muted_id, created_at, pk (muter_id, muted_id), check (muter_id <>
  muted_id))`, both FK→`profiles(id) on delete cascade`. Add reverse-lookup
  indexes `blocks_blocked_idx on blocks(blocked_id)`, `mutes_muter_idx on
  mutes(muter_id)`. Enable RLS; owner-only policies (a user reads/writes only rows
  where they are the `blocker_id`/`muter_id`).
- Reuses: `profiles`, baseline-RLS owner-policy idiom
- Acceptance link: P4l, P4m

### Step 4 — Migration: friendship guard + block triggers

- Files: `supabase/migrations/20260528000021_friend_constraints.sql`
- Change: `create unique index friendships_pair_uidx on friendships
  (least(requester_id, addressee_id), greatest(requester_id, addressee_id));`.
  Add `enforce_block_cleanup()` (`after insert on blocks`): delete friendships
  where the unordered pair matches blocker/blocked; delete follows in both
  directions. Add `reject_edge_when_blocked()` (`before insert on friendships`
  and `before insert on follows`): raise if a `blocks` row exists in either
  direction between the two users. Functions `create or replace`; triggers
  `drop trigger if exists` then `create trigger`.
- Reuses: `friendships`/`follows`/`blocks`, trigger idiom from `…0019`
- Acceptance link: P4h, P4l

### Step 5 — Migration: `are_friends` / `can_view` / `friend_suggestions` + RLS rewrite

- Files: `supabase/migrations/20260528000022_friend_visibility.sql`
- Change: `are_friends(a uuid, b uuid)` (`stable security definer set search_path
  = public`) = exists an `accepted` friendship over the unordered pair.
  `can_view(viewer uuid, owner_id uuid, vis text)` (same modifiers): `owner_id =
  viewer` → true; else false if a `blocks` row exists either direction; else
  public→true / friends→`are_friends(viewer, owner_id)` / private→false.
  `friend_suggestions(viewer uuid, max_n int default 25)` (same modifiers) returns
  `table(id uuid, mutual_count int, reason text)`: FoF + followed-by-friends
  ranked by mutual count, excluding self/connected(accepted or pending)/blocked/
  muted, with a popular(most-followed)/recently-active fallback when 2nd-degree is
  empty, `limit max_n`. Then rewrite RLS: `drop policy
  ratings_select_public_or_owner on ratings; create policy
  ratings_select_visible on ratings for select using (can_view((select
  auth.uid()), user_id, visibility));` and the same for
  `activity_events_select_public_or_owner` → `can_view((select auth.uid()),
  actor_id, visibility)`.
- Reuses: `media_visible_to` pattern, `friendships`/`follows`/`blocks`/`mutes`,
  Phase-1 policy names
- Acceptance link: P4j, P4n

### Step 6 — `db-assert-social.sql` + `db:assert-social` script

- Files: `supabase/scripts/db-assert-social.sql`, `supabase/package.json`
- Change: `do $$ … $$` assertions: `blocks`/`mutes` tables + `blocks_blocked_idx`/
  `mutes_muter_idx` present; `friendships_pair_uidx` present in `pg_indexes`; the
  three trigger functions + their triggers present in `pg_proc`/`pg_trigger`;
  `are_friends`/`can_view`/`friend_suggestions` present in `pg_proc`; the rewritten
  `ratings`/`activity_events` SELECT policies present in `pg_policies` and
  referencing `can_view`. Add `db:assert-social` to `supabase/package.json`
  (docker/psql idiom).
- Reuses: `db-assert-ratings.sql` style
- Acceptance link: P4v

### Step 7 — `test-social-rls.sql` + `test:social-rls` script

- Files: `supabase/scripts/test-social-rls.sql`, `supabase/package.json`
- Change: `begin; … rollback;` with ephemeral `auth.users` + `profiles` fixtures
  (owner, friend, stranger, blocked, and an FoF chain A–B–C plus a creator) and a
  couple of items/ratings. Assertion blocks prove:
  - **friend lifecycle (P4g)**: request → pending; accept (addressee) → accepted;
    reject/cancel transitions; only the addressee can accept;
  - **race-collapse (P4h)**: an `A→B` then crossed `B→A` insert hits
    `friendships_pair_uidx` (unique_violation caught) → still one row; the pair
    resolves to one accepted row;
  - **follow/unfollow (P4i)**: insert/delete a follow; self-follow not asserted
    here (handler guard) but a duplicate follow is idempotent (PK);
  - **suggestions (P4j)**: `friend_suggestions(A)` ≤ 25, excludes self/connected/
    pending/blocked/muted, surfaces C (FoF via B); with an empty 2nd-degree, the
    fallback returns popular/recently-active rows;
  - **friends/following lists (P4k)**: counts match the seeded edges;
  - **block cleanup + hiding (P4l)**: inserting `blocks(A,B)` removes the A–B
    friendship and both follows; a subsequent `friendships`/`follows` insert
    between A,B raises; under `set role authenticated` as B, B cannot read A's
    `friends`/`public` rating/event via `can_view`;
  - **mute (P4m)**: `mutes(A,B)` leaves edges intact and removes B from
    `friend_suggestions(A)`;
  - **friend-aware visibility (P4n)**: under `set role authenticated`, an accepted
    friend reads a `friends` rating + event, a non-friend stranger does not, owner
    reads own private, a blocked viewer reads neither;
  - **username uniqueness (P4c)**: a second `profiles` insert with a taken username
    raises;
  - **avatar attach (P4e)**: an `avatar`-role `media_attachments` insert by the
    owner succeeds (Phase-2 policy) and `profiles.avatar_url` can be set;
  - **profile read scoping (P4f)**: a `public`/owner profile is readable.

  Add `test:social-rls` to `supabase/package.json`.
- Reuses: `test-ratings-rls.sql` fixtures + `set_config` role idiom, Phase-2
  attach policy
- Acceptance link: P4c, P4e, P4f, P4g, P4h, P4i, P4j, P4k, P4l, P4m, P4n

### Step 8 — `profiles` + `social` edge functions

- Files: `supabase/functions/profiles/types.ts`, `supabase/functions/profiles/handlers.ts`, `supabase/functions/profiles/index.ts`, `supabase/functions/profiles/runtime.ts`, `supabase/functions/social/types.ts`, `supabase/functions/social/handlers.ts`, `supabase/functions/social/index.ts`, `supabase/functions/social/runtime.ts`, `supabase/functions/tsconfig.json`, `supabase/functions/deno.json` *(optional)*
- Change: **`profiles`** — `types.ts` ports (`AuthedUser`, `ProfilesDbGateway`
  with `getProfile(id)`, `upsertProfile(id, fields)` (server-side username
  validation + uniqueness error), `attachAvatar(ownerId, assetId)`,
  `getPublicProfile(username)` with counts; `Captor`); `handlers.ts` —
  `handleGetMe`, `handlePatchProfile` (validate `UpdateProfileRequest`, enforce
  `UsernameSchema`, upsert by `auth.uid()`, attach avatar via Phase-2 ownership,
  emit `profile_completed` on first completion), `handleGetProfileByUsername`.
  **`social`** — `types.ts` ports (`SocialDbGateway` with friend
  request/accept/reject/cancel, follow/unfollow, `listFriends`/`listFollowing`,
  `suggestions(viewer)` → calls `friend_suggestions`, block/unblock,
  mute/unmute; self-target + blocked guards return 4xx); `handlers.ts` — one
  handler per route, `emitFirstFriendAdded` on the actor's first accepted
  friendship. `index.ts` are `Deno.serve` routers (mount-strip per the
  `ratings` pattern); `runtime.ts` wire supabase-js + the `friend_suggestions`
  RPC + the captor (noop). Add the four `index.ts`/`runtime.ts` to
  `functions/tsconfig.json` `exclude`. (Activity-event + stats writes are not
  here; the DB owns block-cleanup/visibility.)
- Reuses: `ratings`/`items` edge-function pattern, `@legible/validators`,
  `@legible/analytics`, Phase-2 attach policy, `friend_suggestions`
- Acceptance link: P4d, P4f, P4g, P4h, P4i, P4j, P4k, P4l, P4m, P4u

### Step 9 — Mobile foundation: Supabase client, session, API, captor

- Files: `apps/mobile/package.json`, `apps/mobile/jest.config.js`, `apps/mobile/jest.setup.ts`, `apps/mobile/src/lib/supabase.ts`, `apps/mobile/src/auth/SessionProvider.tsx`, `apps/mobile/src/auth/useSession.ts`, `apps/mobile/src/auth/useAuth.ts`, `apps/mobile/src/api/client.ts`, `apps/mobile/src/api/profile.ts`, `apps/mobile/src/api/social.ts`, `apps/mobile/src/analytics/captor.ts`, `pnpm-lock.yaml`
- Change: Add deps (`@supabase/supabase-js`, `expo-apple-authentication`, a
  storage adapter, `@legible/analytics`). `src/lib/supabase.ts` creates the client
  (anon key from `EXPO_PUBLIC_*` + storage adapter). `SessionProvider`/`useSession`
  expose `{ session, profile, loading }` via `onAuthStateChange`. `useAuth`
  exposes `signInWithEmail`/`signUpWithEmail`/`signInWithApple(client,
  identityToken)`/`signOut`. `src/api/client.ts` is an authed `fetch` to
  `/functions/v1/*`; `profile.ts`/`social.ts` are TanStack-Query hooks.
  `src/analytics/captor.ts` exports a mobile `noopCaptor` + the emit calls.
  Extend `jest.config.js` (`@legible/analytics` mapper + transformIgnore) and
  `jest.setup.ts` (router `Redirect`/`useRouter`/`Link`/`useLocalSearchParams`;
  mock supabase-js / apple-auth / storage). `pnpm install` (non-frozen) updates
  the lock.
- Reuses: TanStack Query, `@legible/validators`/`types`/`analytics`, `@legible/ui`
- Acceptance link: P4o, P4t, P4a, P4b

### Step 10 — `(auth)` screens + routing gate

- Files: `apps/mobile/app/_layout.tsx`, `apps/mobile/app/index.tsx`, `apps/mobile/app/(auth)/_layout.tsx`, `apps/mobile/app/(auth)/sign-in.tsx`, `apps/mobile/app/(auth)/sign-up.tsx`, `apps/mobile/app/(auth)/username.tsx`, `apps/mobile/src/__tests__/auth-routing.test.tsx`, `apps/mobile/src/__tests__/siwa.test.ts`
- Change: Wrap providers in `_layout.tsx` + register `(auth)` and detail Stack
  screens. `index.tsx` redirects by session/profile state. `(auth)` screens:
  email sign-in/up (RHF + Zod), the native SIWA button (`expo-apple-authentication`
  → `signInWithApple`), and username setup (`UsernameSchema` client-side; server
  authoritative). Tests: signed-out renders auth, signed-in-no-profile renders
  username, signed-in renders tabs (P4o); the `signInWithApple` wrapper forwards
  `provider:'apple'`+token to a mocked client (P4b automated half); fire
  `account_created` on signup.
- Reuses: RHF, Zod `UsernameSchema`, `useAuth`, `@legible/ui`
- Acceptance link: P4a, P4b, P4o

### Step 11 — Real Profile tab + edit-profile

- Files: `apps/mobile/app/(tabs)/profile.tsx`, `apps/mobile/app/edit-profile.tsx`, `apps/mobile/src/components/Avatar.tsx`, `apps/mobile/src/__tests__/profile-edit.test.tsx`
- Change: Replace the placeholder Profile with the real minimal profile (avatar /
  display / username + counts via `useMe`) + Edit/Friends/Sign-out affordances.
  `edit-profile.tsx`: RHF form for display_name/bio/default_visibility + avatar
  pick → Phase-2 upload → attach → `PATCH /me/profile`; fire `profile_completed`
  where appropriate. Test: edit persists + re-renders against a mocked mutation
  (P4d/P4p).
- Reuses: `@legible/ui`, `useMe`/`useUpdateProfile`, Phase-2 media pipeline
- Acceptance link: P4d, P4e, P4p

### Step 12 — Friends & Suggestions screen

- Files: `apps/mobile/app/friends.tsx`, `apps/mobile/src/__tests__/friends.test.tsx`
- Change: Sections for accepted friends, incoming requests (accept/reject),
  following, and suggestions (add-friend/follow); a follow button pattern reused
  on profiles. Test: accept/reject/follow/add fire the right mutations against
  mocked hooks (P4q); accepting fires `first_friend_added` on the first accept.
- Reuses: `useSocial` hooks, `@legible/ui`
- Acceptance link: P4q

### Step 13 — Block/mute management + confirmation

- Files: `apps/mobile/app/blocked.tsx`, `apps/mobile/src/components/ConfirmDialog.tsx`, `apps/mobile/src/__tests__/block-mute.test.tsx`
- Change: `ConfirmDialog` (reusable destructive-action confirm). `blocked.tsx`
  lists blocked + muted users with unblock/unmute; block/mute entry points
  (from friends/profile) route through `ConfirmDialog` for **block**. Test: the
  block action is gated by the confirmation and calls the block mutation;
  mute/unmute/unblock call their mutations (P4r).
- Reuses: `ConfirmDialog`, `useSocial` hooks, `@legible/ui`
- Acceptance link: P4r

### Step 14 — Env, bookkeeping, and final sweep

- Files: `.env.example`, `supabase/seed.sql` *(optional)*, `package.json` *(optional)*, `features/phase-4-accounts-and-social-graph/VERIFY.md`, `features/phase-4-accounts-and-social-graph/NEXT_SESSION.md`, `CURRENT.md`
- Change: Add a commented Apple-provider note to `.env.example` (no required new
  vars for the automated gate). Optionally ensure `seed.sql` friendships satisfy
  the canonical-pair index + seed a couple of follows for local suggestion demos.
  Optionally fold `db:assert-social` into the root `supabase:assert`. Each `/goal`
  turn, update `NEXT_SESSION.md` (turn/status/evidence/blockers) + `CURRENT.md`
  (R2) and record verifier evidence in `VERIFY.md`. Run the full verification
  sequence below.
- Reuses: n/a
- Acceptance link: All

## Test Plan

| Test file or command | Coverage | Acceptance link |
| --- | --- | --- |
| `packages/validators/src/__tests__/schemas.test.ts` | Username 3–20/`[a-z0-9_]`, profile/social DTO accept/reject, self-target shapes | P4c, P4s |
| `packages/analytics/src/__tests__/captor.test.ts` | `account_created`/`profile_completed`/`first_friend_added` build + exactly-one forward | P4t |
| `pnpm --filter supabase run db:assert-social` | All new tables/indexes/guards/triggers/functions/policies present | P4v |
| `pnpm --filter supabase run test:social-rls` | Friend lifecycle + race-collapse, follow, suggestions, block cleanup+hiding, mute, friend-aware visibility, username uniqueness, avatar, profile read | P4c, P4e, P4f, P4g, P4h, P4i, P4j, P4k, P4l, P4m, P4n |
| `pnpm --filter supabase run typecheck` | `profiles`/`social` handlers typecheck importing validators/analytics/types, no `any` | P4u |
| `pnpm --filter mobile run test` | RNTL: auth-gated routing, SIWA button + wrapper, profile tab+edit, friends accept/reject/follow/add, block/mute confirm | P4o, P4p, P4q, P4r, P4b (automated half) |
| `pnpm --filter @legible/types run typecheck` | Shared types (new DTOs) compile in isolation | P4s |
| `pnpm run lint` / `typecheck` / `test` / `prettier --check .` / `install --frozen-lockfile` / `-r list` | Repo-wide regression gates incl. mobile | P4x |
| Manual `M-siwa-device` | Live SIWA on device + TestFlight | B2 (full confidence) |
| Manual `M-auth-e2e` | Live sign-up → username → profile edit → friend accept + activation events | B1/B4/C1/O2 (full confidence) |
| Manual `M-block-mute-e2e` | Live block edge-cleanup + content-hiding; mute filter | C4 (full confidence) |

## Verification Sequence

Run in this order during `/goal` (mirrors the required commands in
[`VERIFY.md`](VERIFY.md); ensure the local Supabase stack is up before the
SQL-backed steps):

1. `pnpm install --frozen-lockfile`
2. `pnpm -r list --depth -1`
3. `pnpm run lint`
4. `pnpm run typecheck`
5. `pnpm exec prettier --check .`
6. `pnpm run test`
7. `pnpm --filter @legible/validators run test`
8. `pnpm --filter @legible/analytics run test`
9. `pnpm --filter @legible/types run typecheck`
10. `pnpm --filter mobile run test`
11. `pnpm --filter supabase run typecheck`
12. `pnpm --filter supabase run db:reset`
13. `pnpm --filter supabase run db:assert-social`
14. `pnpm --filter supabase run test:social-rls`

## Rollback Plan

- The DTO, analytics, edge-function, and mobile-UI tracks are net-new files (plus
  the rewritten `_layout.tsx`/`index.tsx`/`profile.tsx`); reverting is deleting
  the new files + lockfile entries and restoring the three modified mobile files.
- All three migrations are forward-only and idempotent: `0020` uses `create table
  if not exists` / `create index if not exists`; `0021`/`0022` use `create or
  replace function`, `drop trigger if exists` before `create trigger`, and
  `drop policy if exists` before `create policy`. Local rollback is `supabase db
  reset`. Nothing is in production.
- The RLS rewrite is designed to keep the Phase 2/3 SQL scripts green (P3n's
  stranger sees public-only under `can_view`). If `db:reset` reveals the new
  canonical-pair index conflicts with a seeded friendship pair, fix `seed.sql`
  (in Allowed Files) — do not weaken the index.
- If the `auth.users`-trigger temptation resurfaces, it stays rejected (decision
  1) unless `seed.sql` + the Phase 2/3 scripts are brought into scope first via a
  PLAN amendment (R5).
- If the full UI cannot close within the brake, stop after the backend vertical
  (Steps 1–8 + the backend RNTL-independent items) is green, record the remaining
  UI items as blockers in `NEXT_SESSION.md`, and re-plan the UI tail.

## Deferred Work

- Full profile-identity surface — Top 5s / taste tags / Top Genres / featured
  lists / full stats / locked profile tabs / graceful-empty other-profiles
  (Phase 8, B5/J).
- Feed, post detail, likes, comments, saves, reactions (Phase 5) — Phase 4 only
  lands the `can_view` predicate the feed consumes.
- Notifications bell / tabs / push (Phase 10); friend-request `notifications` row
  deferred there (decision 8).
- Report / delete-own-account / delete-own-content / admin moderation (Phase 11).
- Full five-tab Search incl. People tab (Phase 6).
- Mobile rate-and-post `+` UI (Phase 5+).
- Contact-based discovery / invite links / seeded-creator onboarding (Phase 12).
- Real PostHog/Sentry SDK install + sanity sweep (Phase 12); the three activation
  events emit through `noopCaptor` until then.
- Auth brute-force / rate-limiting hardening beyond Supabase defaults (RISK
  follow-up).
- Live SIWA provider config on Supabase + Apple Developer account
  (`B-supabase-auth-apple-config` / `B-apple-developer-account`) — gates
  `M-siwa-device` and B2's device/TestFlight tick.
