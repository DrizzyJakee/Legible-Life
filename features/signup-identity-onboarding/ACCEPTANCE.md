# ACCEPTANCE: signup-identity-onboarding

Every item is independently verifiable. Item → proof in parentheses; automated commands
live in `VERIFY.md`.

- [ ] SI1 — The profile-setup step shows **exactly once**: a signed-in user **without** a
  profile is routed to it; a user **with** a profile routes to Home and never sees it.
  (unit: `authGate`/`routeForGate`; mobile render of the gate)
- [ ] SI2 — The `@handle` field enforces `UsernameSchema` (lowercased, `[a-z0-9_]`, 3–20)
  and blocks invalid input with a clear message. (mobile test + validators)
- [ ] SI3 — Inline availability: a taken handle shows "taken" and a free handle shows
  "available" (debounced), via the availability read; submit is blocked while taken.
  (mobile test with mocked api)
- [ ] SI4 — The display-name field is **optional**: it auto-fills from the `@handle` as the
  user types and remains editable; accepting the auto-fill or clearing it is allowed.
  (mobile test)
- [ ] SI5 — Creating a profile with **only a handle** persists `display_name = username`;
  creating with a custom display name persists that value (whitespace-only → handle).
  (validators/handler unit test for the default; served path = M-onboarding-e2e)
- [ ] SI6 — A colliding `@handle` returns **409** server-side and the step surfaces "taken"
  (not a generic error). (handler/validators test + mobile error mapping)
- [ ] SI7 — Apple sign-in routes to the **same** one-time step; the display name prefills
  from Apple's full name when present. (siwa/route unit test)
- [ ] SI8 — Person rows render **display name (prominent) + `@handle` (nearby)** consistently
  on feed card, profile header, post detail, search People, friends, notifications, and
  comments (name-only on the most compact rows). (mobile render tests across surfaces)
- [ ] SI9 — edit-profile changes the `@handle` (re-checked for availability/409) and the
  display name; changes persist. (mobile test)
- [ ] SI10 — No DB migration and no `display_name` removal: `db:reset` still applies the
  existing migration set, `profiles` schema is unchanged, and existing/seeded profiles
  are unaffected. (`db:reset`; no new migration file)
- [ ] SI11 — Full repo suite green: `lint`, `typecheck`, `prettier --check`, and all
  workspace `test` scripts (incl. updated auth/profile/display suites), with `_shared`
  re-vendored and all edge functions still booting. (VERIFY automated set)
