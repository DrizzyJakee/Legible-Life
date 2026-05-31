# PLAN: signup-identity-onboarding

## Strategy

Keep the `@handle` + display-name model the schema already has; change **flow +
rendering**, not the data model. Server: relax the `profiles` create guard to require
only `username`, default `display_name = username` when the display name is
omitted/blank, and add a dedicated availability route that reuses the existing
`usernameTaken` port (so the inline check never emits `profile_viewed`). Mobile: rework
the one existing onboarding gate (`username.tsx`) into a clean one-time setup step
(handle + optional auto-filling display name + debounced availability + 409→"taken"),
thread Apple's `fullName` through a tiny transient holder so the step can prefill it, and
centralize "**Display Name** `@handle`" into one `PersonName` component applied across the
person surfaces. **No migration, no `seed.sql` change, no `_shared` re-vendor, no
`packages/*` source change** (the DTOs already allow display name optional).

## Allowed Files

`/goal` may edit only files listed here.

| File | Why it may change | Acceptance link |
| --- | --- | --- |
| `supabase/functions/profiles/handlers.ts` | Relax create guard (require `username` only); `display_name = input.displayName?.trim() || input.username`; add `handleCheckUsername` (reuses `usernameTaken`, no `profile_viewed`) | SI5, SI6, SI3 |
| `supabase/functions/profiles/index.ts` | Route `GET /me/username-available?u=` (the handle in the `u` query param) to `handleCheckUsername` | SI3 |
| `supabase/functions/profiles/types.ts` | Only if `handleCheckUsername` needs a port/signature tweak (reuses existing `usernameTaken`; likely untouched) | SI3 |
| `apps/mobile/app/(auth)/username.tsx` | One-time setup step: handle (lowercased, `UsernameSchema`, debounced availability), optional display name auto-filled from handle, 409→"taken", submit → `refreshProfile` → Home | SI1–SI6 |
| `apps/mobile/src/api/profile.ts` | `checkUsernameAvailable(token, handle): Promise<{ available: boolean }>` | SI3 |
| `apps/mobile/src/auth/useAuth.ts` | On Apple sign-in, capture `credential.fullName` → `pendingDisplayName` | SI7 |
| `apps/mobile/src/auth/apple.ts` | Surface Apple `fullName` from the credential (extend `AppleCredentialLike`) | SI7 |
| `apps/mobile/src/auth/pendingDisplayName.ts` | **New** transient module holder (get/set/clear) for the Apple name the setup step reads | SI7 |
| `apps/mobile/src/components/PersonName.tsx` | **New** shared "Display Name + @handle" render (size/variant; name-only on compact rows) | SI8 |
| `apps/mobile/src/components/FeedCard.tsx` | Actor header uses `PersonName` (name + @handle) | SI8 |
| `apps/mobile/src/components/ProfileIdentity.tsx` | Header uses `PersonName` (consistent name + @handle) | SI8 |
| `apps/mobile/src/components/CommentThread.tsx` | Comment author uses `PersonName` | SI8 |
| `apps/mobile/src/components/SearchResults.tsx` | People rows use `PersonName` | SI8 |
| `apps/mobile/app/posts/[id].tsx` | Liked-by + friend-rating rows use `PersonName` | SI8 |
| `apps/mobile/app/friends.tsx` | Friend/suggestion rows use `PersonName` | SI8 |
| `apps/mobile/app/notifications.tsx` | Actor in notification rows uses `PersonName` | SI8 |
| `apps/mobile/app/edit-profile.tsx` | Handle field gets the same availability/409 check; display name editable | SI9 |
| `apps/mobile/src/__tests__/auth-routing.test.tsx` | Gate shows the step once (no-profile→step, has-profile→Home) | SI1 |
| `apps/mobile/src/__tests__/profile.test.tsx` | Setup step: validation, availability, autofill, submit, 409; edit-profile handle edit | SI2–SI6, SI9 |
| `apps/mobile/src/__tests__/siwa.test.ts` | Apple `fullName` → `pendingDisplayName` prefill | SI7 |
| `apps/mobile/src/__tests__/feed.test.tsx` | Feed actor shows name + @handle | SI8 |
| `apps/mobile/src/__tests__/post-detail.test.tsx` | Liked-by / friend rows show name + @handle | SI8 |
| `apps/mobile/src/__tests__/friends.test.tsx` | Friend rows show name + @handle | SI8 |
| `apps/mobile/src/__tests__/notifications.test.tsx` | Notification actor shows name + @handle | SI8 |
| `apps/mobile/src/__tests__/search.test.tsx` | People results show name + @handle | SI8 |
| `apps/mobile/src/__tests__/lists.test.tsx` | Repair if list person rows assert the old name-only render | SI8 |
| `apps/mobile/src/__tests__/block-mute.test.tsx` | Repair if block/mute person rows assert the old render | SI8 |
| `apps/mobile/src/__tests__/ui.test.tsx` | `PersonName` render unit test (name + @handle; name-only variant) | SI8 |
| `packages/validators/src/__tests__/profile.test.ts` | Confirm `UpdateProfileRequest` parses create-with-handle-only (display name omitted) | SI5, SI6 |
| `CURRENT.md` | Track active stage, turn, timestamp, activity log | All |
| `features/signup-identity-onboarding/PLAN.md` | Record approved scope updates if a needed file is outside this set | All |
| `features/signup-identity-onboarding/NEXT_SESSION.md` | Turn status, evidence, blockers, next prompt | All |
| `features/signup-identity-onboarding/VERIFY.md` | Update `Last result` + Evidence Log during `/goal` | All |

**Deliberately NOT in scope** (stop + update this table if one proves necessary, per
R5): any `supabase/migrations/**` (no schema change), `supabase/seed.sql`, the durable
seed auth-user fix, `supabase/functions/_shared/**` (no `packages/*` source change → no
re-vendor), `packages/{types,validators}/src/*.ts` source (DTOs already allow display
name optional; only a validators **test** is added), the auth-screen visual skin /
`welcome.tsx` (owned by `ui-ux-design-refresh`), `route-target.ts` / `SessionProvider.tsx`
(the gate already routes no-profile→setup; only fix if SI1 proves a real fetch bug — then
add here first).

## Reused Utilities

| Utility | Used by step | Notes |
| --- | --- | --- |
| `ctx.db.usernameTaken(handle, userId)` | Step 1 | Existing port — backs both the 409 and the availability route; excludes self |
| `UsernameSchema` (`@legible/validators`) | Steps 1, 3, 5 | Existing handle format rule (lowercase a–z0–9_, 3–20), client + server |
| `updateProfile` / `fetchMe` (`api/profile.ts`) | Steps 3, 5 | Existing create/read calls; `refreshProfile` (SessionProvider) reloads after submit |
| `authGate` / `routeForGate` (`route-target.ts`) | Step 3 | Existing one-time gate (no edit needed unless SI1 finds a fetch bug) |
| `apiFetch` (`api/client.ts`) | Step 2 | Existing fetch wrapper for `checkUsernameAvailable` |
| `TextField` / `Button` / `Chip` (`src/ui`) | Steps 3, 4, 5 | Existing primitives for the step + `PersonName` |

## Steps Ordered

### Step 1 - Server: relax create guard, default display name, availability route

- Files: `supabase/functions/profiles/handlers.ts`, `supabase/functions/profiles/index.ts`,
  `supabase/functions/profiles/types.ts`
- Change: in `handlePatchProfile`, change the create guard (line 57) to require only
  `username`; compute `displayName = (input.displayName?.trim() || input.username)` and
  pass it into the upsert so a created profile always has a non-empty `display_name`. Add
  `handleCheckUsername(ctx, url)` that validates `u` with `UsernameSchema`, calls
  `ctx.db.usernameTaken(u, ctx.user.id)`, returns `{ available: !taken }` (401 if no
  user; 400 on bad format) — it must NOT emit `profile_viewed`. Route
  `GET /me/username-available` in `index.ts` (before the `/:username` catch-all).
- Reuses: `usernameTaken`, `UsernameSchema`
- Acceptance link: SI3, SI5, SI6

### Step 2 - Mobile API + Apple name capture

- Files: `apps/mobile/src/api/profile.ts`, `apps/mobile/src/auth/apple.ts`,
  `apps/mobile/src/auth/useAuth.ts`, `apps/mobile/src/auth/pendingDisplayName.ts`
- Change: add `checkUsernameAvailable(token, handle)` (GET
  `profiles/me/username-available?u=`). Extend `AppleCredentialLike` with an optional
  `fullName` and surface it from the wrapper; in `useAuth.signInWithApple`, set
  `pendingDisplayName` from Apple's given/family name when present (new
  `pendingDisplayName.ts` = a module-level `get/set/clear`).
- Reuses: `apiFetch`
- Acceptance link: SI3, SI7

### Step 3 - Rework the one-time setup step

- Files: `apps/mobile/app/(auth)/username.tsx`,
  `apps/mobile/src/__tests__/auth-routing.test.tsx`,
  `apps/mobile/src/__tests__/profile.test.tsx`
- Change: handle field (lowercased, `UsernameSchema`, debounced `checkUsernameAvailable`
  → available/taken indicator, submit blocked while taken); display-name field
  **auto-fills from the handle** as the user types and stays editable, seeded from
  `pendingDisplayName` (Apple) if set; submit `updateProfile({ username, displayName })`
  (display name may be the auto-fill) → `refreshProfile` → Home; map a 409 to "taken".
  Tests: gate shows the step only when no profile (SI1); validation, availability,
  autofill, 409 mapping.
- Reuses: `updateProfile`, `refreshProfile`, `UsernameSchema`, `authGate`
- Acceptance link: SI1–SI6

### Step 4 - PersonName component + display consistency pass

- Files: `apps/mobile/src/components/PersonName.tsx` (new),
  `apps/mobile/src/components/{FeedCard,ProfileIdentity,CommentThread,SearchResults}.tsx`,
  `apps/mobile/app/{posts/[id],friends,notifications}.tsx`,
  `apps/mobile/src/__tests__/{ui,feed,post-detail,friends,notifications,search,lists,block-mute}.test.tsx`
- Change: add `PersonName` (display name prominent + `@handle` nearby; a `compact`/name-only
  variant for dense rows); apply it across the listed surfaces; repair test assertions to
  the new render (name + `@handle`).
- Reuses: `src/ui` primitives, `routes.ts` for profile taps
- Acceptance link: SI8

### Step 5 - edit-profile handle availability

- Files: `apps/mobile/app/edit-profile.tsx`,
  `apps/mobile/src/__tests__/profile.test.tsx`
- Change: the `@handle` field reuses `checkUsernameAvailable` (availability + 409 on
  save); display name editable. Self-handle is not flagged taken (`usernameTaken` excludes
  self).
- Reuses: `checkUsernameAvailable`, `updateProfile`
- Acceptance link: SI9

### Step 6 - DTO test + verification sweep

- Files: `packages/validators/src/__tests__/profile.test.ts`,
  `features/signup-identity-onboarding/VERIFY.md`,
  `features/signup-identity-onboarding/NEXT_SESSION.md`, `CURRENT.md`
- Change: add a validators case asserting `UpdateProfileRequest` parses with `username`
  and **no** `displayName` (SI5/SI6 at the DTO level). Run the full VERIFY set, record
  evidence, tick SI1–SI11, run `diff-reviewer` to PASS (R9).
- Reuses: n/a
- Acceptance link: SI5, SI6, SI11

## Test Plan

| Test file or command | Coverage | Acceptance link |
| --- | --- | --- |
| `apps/mobile/src/__tests__/auth-routing.test.tsx` | no-profile → setup step; has-profile → Home (gate once) | SI1 |
| `apps/mobile/src/__tests__/profile.test.tsx` | handle validation, availability (mocked), autofill, submit, 409→taken; edit-profile handle edit | SI2–SI6, SI9 |
| `apps/mobile/src/__tests__/siwa.test.ts` | Apple `fullName` → `pendingDisplayName` | SI7 |
| `apps/mobile/src/__tests__/ui.test.tsx` | `PersonName` renders name + @handle (and compact variant) | SI8 |
| `apps/mobile/src/__tests__/{feed,post-detail,friends,notifications,search}.test.tsx` | each surface shows name + @handle | SI8 |
| `packages/validators/src/__tests__/profile.test.ts` | `UpdateProfileRequest` accepts handle-only create | SI5, SI6 |
| `pnpm --filter supabase run test:functions-boot` | modified `profiles` fn (new route) still boots | SI11 |
| `pnpm --filter supabase run db:reset` | existing migrations apply; no new migration; `profiles` schema unchanged | SI10 |
| `pnpm run lint && typecheck && prettier --check . && test` | repo-wide green | SI11 |

## Verification Sequence

Run during `/goal` in this order (mirrors `VERIFY.md`; the `supabase`-filtered commands
need the local stack — `M-supabase-services-up`):

1. `pnpm install --frozen-lockfile`
2. `pnpm run lint`
3. `pnpm run typecheck`
4. `pnpm exec prettier --check .`
5. `pnpm run test`
6. `pnpm --filter @legible/validators run test`
7. `pnpm --filter mobile run test`
8. `pnpm --filter @legible/types run typecheck`
9. `pnpm --filter supabase run check:vendor-sync`
10. `pnpm --filter supabase run typecheck`
11. `pnpm --filter supabase run test:functions-boot`
12. `pnpm --filter supabase run db:reset`

## Rollback Plan

- Revert the commit. No migration, no `seed.sql`, no `_shared` change, no `packages/*`
  source change → nothing to undo at the data layer; the relaxed create guard + the new
  route are additive and backward-compatible (existing clients sending both fields still
  work). `db:reset` is unaffected.

## Deferred Work

- The durable `seed.sql` auth-user fix (NULL token columns + real password) — separate.
- The auth-screen brand skin + `welcome.tsx` (owned by `ui-ux-design-refresh`).
- Username change cooldown / history / reserved words; Google OAuth; rate-limiting the
  availability endpoint.
- Folding `PersonName` into `src/ui/` (the design refresh can absorb it when it resumes).
