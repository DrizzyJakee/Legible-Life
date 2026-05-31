# RISKS: phase-4-accounts-and-social-graph

## Risks

- **20-turn brake before all items close.** — likelihood: high — impact: med —
  This is the largest phase scoped so far: backend (auth/profile/social
  endpoints + RLS rewrite + block/mute + suggestions) **and** the project's first
  full mobile UI (auth screens, SIWA, profile + edit, friends/suggestions,
  block/mute management). RULES R6 stops `/goal` at 20 iterations. **Mitigation:**
  `/plan-feature` must sequence the work backend-first — DTOs + migrations +
  `db:assert-social` + `test:social-rls` + edge functions close P4c–P4n before
  any screen is built, so a brake mid-UI still leaves a verifiable backend
  vertical and a clean re-plan boundary; the mobile UI items (P4o–P4r) are the
  tail. Expect this phase may need more than one `/goal` run with a `/clear`
  between, and possibly a re-plan; that is acceptable and pre-agreed.
- **iOS SIWA compliance miss.** — likelihood: med — impact: high — Apple
  requires Sign in with Apple wherever a third-party/email login exists, with
  specific button styling and the name/email scopes handled once. A miss is an
  App Store rejection. **Mitigation:** use `expo-apple-authentication` with the
  canonical button; handle the first-call-only name/email on the server; verify
  parity on a real device in `M-siwa-device`; the token-exchange handler is
  unit-tested so the contract is pinned even before device verification.
- **Friend-acceptance race creates duplicate edges.** — likelihood: med —
  impact: med — Two users requesting each other simultaneously, or double-tapping
  accept, can create `A→B` + `B→A` rows or a double-accept. The existing
  `unique(requester_id, addressee_id)` does **not** prevent the crossed pair.
  **Mitigation:** a canonical-pair guard (`least/greatest` unique index or
  normalizing trigger) + idempotent upsert (PLAN open question 2);
  `test:social-rls` asserts a simultaneous/crossed request collapses to one row.
- **Empty social graph at launch / cold-start.** — likelihood: high — impact:
  med — A brand-new user has no friends-of-friends, so pure 2nd-degree
  suggestions return nothing and the app feels dead. **Mitigation:** the
  suggestions endpoint falls back to popular-creators / recently-active profiles
  when the 2nd-degree set is empty (scope decision 3); the fuller onboarding
  (seeded creators to follow, contact discovery, invite links) is Phase 12.
- **Block leaves a leak.** — likelihood: med — impact: high — If blocking does
  not clean up existing friendship/follow edges, or if `can_view` forgets the
  block branch, a blocked user keeps seeing the blocker's `friends`/`public`
  content through an edge or a read path. **Mitigation:** block auto-removes
  edges both ways (scope decision 4) via a DB-level mechanism, and `can_view`
  excludes blocked viewers in every non-owner branch; `test:social-rls` asserts
  both the edge-cleanup and the content-hiding.
- **Friend-aware RLS rewrite regresses the Phase 1 baseline.** — likelihood: med
  — impact: high — Rewriting the `ratings` / `activity_events` SELECT policies to
  use `can_view` could accidentally widen access (e.g., a missing block clause,
  or `friends` leaking to non-friends). **Mitigation:** `can_view` is a single
  SECURITY DEFINER predicate (the proven Phase 2 `media_visible_to` pattern) with
  a full friend / non-friend / owner / blocked matrix in `test:social-rls`; Phase
  11 adds the CI regression gate that runs on every future migration.

## Edge cases

- **Crossed / simultaneous friend requests** → collapse to one row (P4h).
- **Double-accept / accept-after-cancel / accept by the requester** → idempotent;
  only the addressee can accept; no second transition.
- **Username taken between client check and server write** → server is
  authoritative; the unique constraint + a clear 4xx wins the race (P4c).
- **Username case / whitespace / unicode confusables** → `^[a-z0-9_]+$` rejects
  uppercase, spaces, and non-ASCII; client lower-cases before submit but the
  server re-validates.
- **Self-target** friend request / follow / block / mute → rejected (`check
  (a <> b)` + handler guard).
- **Block then unblock** → edges are **not** auto-restored; the users must
  re-friend/re-follow.
- **Mute is invisible** → muted user is not notified and their edges are intact;
  only the muter's feed/suggestions change.
- **Avatar attach of a non-owned media asset** → Phase 2 ownership-403 still
  applies (the avatar uses the same `/media/attachments` path).
- **Profile edit with no fields / empty display_name** → rejected by
  `UpdateProfileRequest` (at least one field; non-empty display name).
- **`first_friend_added` fires once** → only on the actor's first transition to
  an `accepted` friendship, not on every accept.
- **Session expiry / refresh** → the Supabase SDK refreshes; the route gate
  must not flash the `(tabs)` shell to a signed-out user during hydration.

## Security concerns

- **Server-side username validation (B3).** Never trust the client; `UsernameSchema`
  is enforced in the edge function + the DB unique constraint. Reserved-name
  handling (if any) is a PLAN note.
- **Privacy via `can_view` (not the client).** All friends-only reads are gated
  at the DB by RLS using `can_view`, which also excludes blocked viewers — the
  server is authoritative, matching project SPEC §Security "Privacy enforcement
  is server-side."
- **SIWA token exchange.** Validate the Apple identity token server-side (via
  Supabase Auth's Apple provider); never trust a client-asserted identity. Apple
  returns name/email only on the first authorization — persist them then.
- **Auth brute-force / credential stuffing.** — MVP relies on Supabase Auth's
  built-in rate-limiting/lockout; custom hardening (per-IP throttle, captcha) is
  **out of scope** here and recorded as a pre-TestFlight follow-up (ROADMAP
  "Brute-force protection on auth").
- **Secrets.** No service-role key or Apple key in `EXPO_PUBLIC_*`; the Apple
  provider config lives on the Supabase project, never bundled. The mobile client
  uses only the anon key.
- **Enumeration.** `GET /profiles/:username` and the username-availability check
  reveal which usernames exist (inherent to a social app); no email/phone
  enumeration is exposed.

## Performance concerns

- **Suggestions query.** Friends-of-friends + followed-by-friends is a
  2nd-degree traversal that can fan out; cap candidate generation and the result
  at 25, lean on `friendships_*_idx` / `follows_following_idx`, and add an index
  if `EXPLAIN` shows a seq scan. The popular/recently-active fallback must also
  be bounded.
- **`can_view` in RLS hot paths.** `can_view` is called per row on `ratings` /
  `activity_events` reads (and will be on the Phase 5 feed). Keep it a cheap
  `exists` over indexed `friendships` + `blocks`; STABLE + SECURITY DEFINER so
  the planner can optimize. Profile with `EXPLAIN ANALYZE` before handing off to
  Phase 5.
- **Block edge-cleanup.** A trigger-driven delete of friendship/follow rows is
  O(1)–O(few) per block; no fan-out risk at MVP scale.

## Operational concerns

- **Migration ordering.** The RLS rewrite must drop + recreate the named Phase 1
  SELECT policies (`ratings_select_public_or_owner`,
  `activity_events_select_public_or_owner`) in a forward-only migration; getting
  the drop/recreate order wrong fails `db:reset`. `db:assert-social` guards
  against a half-applied rewrite.
- **Mobile auth is the first client surface.** Adding `@supabase/supabase-js` +
  `expo-apple-authentication` + a session provider touches app bootstrap; an
  RNTL setup that does not mock the Supabase client/session will make the whole
  mobile suite flaky. PLAN must specify the mock boundary.
- **Apple Developer account gating.** `M-siwa-device` and the B2 device/TestFlight
  tick cannot close until `B-apple-developer-account` is resolved; this is a
  known external dependency, not an implementation gap, and must be reported as
  an open manual check at `/handoff`.
- **Observability blind spot.** The three activation events go to `noopCaptor`
  until Phase 12, so there is no live funnel yet; the spy test is the only proof
  they fire correctly until the Phase 12 sanity sweep.
