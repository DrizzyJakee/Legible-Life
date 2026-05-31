# SPEC: signup-identity-onboarding

## Problem

Onboarding makes identity feel redundant and unclear. The post-signup
[`username.tsx`](../../apps/mobile/app/(auth)/username.tsx) step asks for a **username
AND a display name** as two required fields the user often types identically, and the
relationship between them isn't conveyed. Because the screen fires whenever a signed-in
user has no profile, repeated fresh states (new accounts, DB re-seeds) made it feel like
it happens "every time." Separately, the two values aren't rendered consistently across
the app — some surfaces show the display name, some the `@handle`. We want the
**Instagram/Letterboxd model done cleanly**: a **unique `@handle`** + a **freeform
display name**, captured **once** in a shared setup step (email *and* Apple), with the
display name optional (auto-filled from the handle), and shown consistently everywhere.

## Goals

- A **single one-time** "set up your profile" step, shown to a signed-in user **without
  a profile** and **never again** once they have one; editable later in edit-profile.
- **`@handle`**: unique, lowercase `[a-z0-9_]`, 3–20 (existing `UsernameSchema`), with
  **inline availability feedback** while typing and a server **409** safety net.
- **Display name**: **optional** — auto-fills from the `@handle` as you type and stays
  editable; if omitted/blank, the server stores `display_name = username`. **No
  migration** (column stays `NOT NULL`; the server fills it).
- The one step serves **both** the email sign-up path and the Apple sign-in path;
  on first Apple sign-in the display name **prefills from Apple's full name** when given.
- Person rows render **display name (prominent) + `@handle` (nearby)** consistently
  across feed, profile, post detail, search People, friends, notifications, and comments
  (name-only on the most compact rows).

## Non-goals

- **No change to the auth-screen visual skin / welcome screen** — those are owned by the
  paused `features/ui-ux-design-refresh` (U18/U19). This feature is **flow + identity +
  display consistency**, not a re-skin; it touches the profile-setup step's markup
  minimally.
- **Not the single-username model** (the rejected alternative): `display_name` is kept,
  not dropped; no column removal, no wide DTO/SQL teardown.
- **No DB migration**; **no reviving the `handle_new_user` trigger** (keep server-side
  profile creation; the seed auth-user defect is a separate follow-up).
- No new auth providers (Google stays inert; SIWA mechanics unchanged).
- No password / email-verification changes; no username change-cooldown, history, or
  reserved-word list (future).

## User stories

- As a new email user, I sign up (email + password), then a single "set up your profile"
  step lets me pick a `@handle` (I can see if it's free); the display name is pre-filled
  to my handle and I can tweak or accept it → Home. I never see this step again.
- As a new Apple user, after Sign in with Apple I hit the **same** one-time step (display
  name pre-filled from my Apple name if provided).
- As a returning user, I sign in and land on Home — no profile step.
- As any viewer, I see "**Display Name** `@handle`" consistently and can tap through to a
  profile.

## Data model

**No schema change.** `profiles.username` (unique, `NOT NULL`, `UsernameSchema` format)
and `profiles.display_name` (`NOT NULL`) both stay.

- **Behavioral change (server):** on profile **create**, require only `username`; set
  `display_name = (input.displayName ?? input.username)` after trimming (a
  whitespace-only display name is treated as omitted → handle).
- **Validation:** `UpdateProfileRequest.displayName` is optional (already is); the edge
  **create guard** is relaxed from "username AND displayName required"
  ([`handlers.ts:57`](../../supabase/functions/profiles/handlers.ts)) to "username
  required; display name defaulted." Uniqueness is the existing `usernameTaken` → 409.

## Interface

- **`profiles` edge fn** (`handlers.ts` / `runtime.ts`): relax the create guard + default
  `display_name` to `username` when omitted; keep the `usernameTaken` 409. Add a
  lightweight **handle-availability** read used by the inline check — a dedicated
  `GET /me/username-available?u=<handle>` returning `{ available: boolean }` (preferred
  over reusing `GET /profiles/:username`, which would emit `profile_viewed` on every
  keystroke). Exact route finalized in PLAN (see RISKS → Open).
- **Validators:** confirm `UpdateProfileRequest` allows create-with-handle-only; add/adjust
  tests. Re-vendor `_shared` so the edge fn picks up any validator change.
- **Mobile — profile-setup step** (`app/(auth)/username.tsx`, likely renamed in intent to
  "set up your profile"): `@handle` field (lowercased, `UsernameSchema`, debounced
  availability indicator) + an **optional** display-name field that auto-fills from the
  handle and stays editable; submit calls `updateProfile` then `refreshProfile` → Home.
  Reached via the existing gate for both email and Apple (`route-target.ts`,
  `SessionProvider`).
- **Mobile — SIWA** (`auth/apple.ts` / `useAuth`): on first Apple sign-in, pass through
  Apple's full name (when present) so the setup step can prefill the display name.
- **Mobile — display consistency:** a small shared rendering for "**Name** `@handle`"
  applied across `FeedCard`, `ProfileIdentity`, `posts/[id]`, `CommentThread`,
  `SearchResults`, `friends`, `notifications` (name-only on the most compact rows).
- **edit-profile:** `@handle` editable with the same availability/409 check; display name
  editable.

## Dependencies

- Libraries: none new.
- Services/env: none.

## Observability

- Existing `profile_completed` (first create) + `profile_viewed` unchanged. The
  availability check must **not** emit `profile_viewed` (hence the dedicated endpoint).

## Deployment

- Feature flag: none. Migration: **none**. Backward-compatible — existing/seeded profiles
  already carry both fields. Rollback: revert the commit + re-vendor `_shared`.

## Out of scope / future work

- The auth-screen brand skin + welcome screen (owned by `ui-ux-design-refresh`).
- The durable `seed.sql` auth-user fix (NULL token columns + real password) — separate.
- Username change cooldown / history / reserved words; Google OAuth; rate-limiting the
  availability endpoint.

## Coordination

`features/ui-ux-design-refresh` (paused, ~turn 9) **also** edits the auth screens and the
person-display components (`FeedCard`, `ProfileIdentity`, `posts/[id]`, `CommentThread`,
`SearchResults`). Same hazard as continuous-rating-scale vs. the refresh: **do not run
both `/goal` loops concurrently.** This feature lands the flow/identity + the "Name +
@handle" rendering; the design refresh layers the brand skin on top.
