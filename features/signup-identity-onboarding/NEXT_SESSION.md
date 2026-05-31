---
feature: signup-identity-onboarding
turn: 6
status: done
last_run_at: 2026-05-31T17:55:00Z
---

# NEXT_SESSION: signup-identity-onboarding

## What Was Done This Iteration

**Turn 6 — PLAN Step 6 (validators DTO test + completion sweep). FEATURE DONE — 11/11.**
Added a `@legible/validators` `profile.test.ts` block: `UsernameSchema` accept/reject
(SI2) + `UpdateProfileRequest` accepts create-with-handle-only / handle+name / rejects a
bad handle (SI5). Then ran the full sweep — **verifier 12/12 PASS** and **diff-reviewer →
PASS** (no actionable findings). Ticked the remaining **SI1, SI2, SI5, SI10, SI11**.
3 LOW non-blocking follow-ups (logic is otherwise tested): (a) an explicit mobile
invalid-handle test for SI2; (b) `@handle` assertions in the feed/post surface tests for
SI8; (c) `/handoff` should re-run the stack-dependent commands (which it does, R7). Carried
manual checks: **M-onboarding-e2e** (served default + the full flow), **M-supabase-services-up**.

**Turn 5 — PLAN Step 5 (edit-profile @handle availability, SI9).** The re-skinned
`edit-profile.tsx` had **no** username field, so added one: an `@handle` `TextField`
(lowercased, leading-`@` stripped) seeded from the current handle, with the same debounced
availability indicator (Checking/Available/Taken, fires **only when the handle changed**),
`UsernameSchema` validation, and a server **409 → "That username is taken."** mapping; Save
is disabled on taken/invalid. The body sends `username` **only when changed** (so the
existing edit-profile test — which doesn't touch the handle — stays valid). Added 2 SI9
tests to `profile.test.tsx`. **Inline gate green:** profile suite **19/19**; mobile
typecheck clean; eslint clean; prettier clean; `check:design-tokens` clean. Ticked **SI9**.

Remaining: **Step 6** — add a `@legible/validators` DTO test (UpdateProfileRequest accepts
create-with-handle-only → SI2/SI5) and run the full verifier + diff-reviewer sweep
(SI1/SI10/SI11 + completion). (Minor: the availability logic is duplicated between the
setup step and edit-profile — a `useUsernameAvailability` hook is a possible future DRY-up,
noted, not extracted to keep the diff bounded.)

**Turn 4 — PLAN Step 4 (`PersonName` consistency pass, SI8).** Created
`src/components/PersonName.tsx` (display name prominent + an `@handle` line + optional
trailing meta; omit `handle` for compact rows) and applied it to the two
structurally-identical actor headers — `FeedCard` and `posts/[id]` — de-duping their inline
name+@handle markup (same rendered text). The design refresh already renders name+@handle
on the Profile header and Search People rows (left as-is, different layouts), and the
who-liked / friend-rating / comment rows are compact name-only (SI8 permits). Added 3
`PersonName` unit tests in `ui.test.tsx`. **Inline gate green:** ui + feed + post-detail
**3 suites / 47 tests**; mobile typecheck clean; eslint clean; prettier clean;
`check:design-tokens` clean. Ticked **SI8**.

Remaining: Step 5 (edit-profile handle availability → SI9), Step 6 (validators DTO test →
SI2/SI5; full verifier + diff-reviewer sweep → SI1/SI10/SI11).

**Turn 3 — PLAN Step 3 (one-time profile-setup step).** Reworked `app/(auth)/username.tsx`
(the design-refresh-skinned screen, kept its branded styling, token-only, no emoji/hex):
- `@handle` field lowercases + strips a leading `@`; a **debounced (350ms) availability**
  check (`checkUsernameAvailable`) shows "Checking…/Available/Taken"; format is gated by
  `UsernameSchema` ("invalid" state). Continue is disabled on taken/invalid.
- **Display name optional + auto-fills from the @handle** until the user edits it directly;
  seeded once from `takePendingDisplayName()` (Apple name, SI7).
- Submit sends `{ username, displayName? }` (omits a blank display name → server default),
  `refreshProfile()` → Home; a server **409 maps to "That username is taken."** (SI6).
- `profile.test.tsx` gained 6 setup-step tests (SI3 taken+available, SI4 autofill, SI5
  submit-routes-home, SI6 409, SI7 Apple prefill). **Inline gate green:** profile suite
  **17/17**, mobile typecheck clean, eslint clean (import-order fix), prettier clean,
  `check:design-tokens` clean. Concurrent design-refresh session confirmed quiesced
  (worktree settled) before touching the shared screen.

Ticked **SI3, SI4, SI6, SI7**. Remaining: Step 4 (`PersonName` + the consistency pass on
FeedCard/ProfileIdentity/posts[id]/CommentThread/SearchResults → SI8), Step 5 (edit-profile
handle availability → SI9), Step 6 (validators DTO test → SI2/SI5; full verifier +
diff-reviewer sweep → SI1/SI10/SI11).

**Turn 2 — PLAN Step 2 (mobile API + Apple-name threading).** Added
`checkUsernameAvailable(token, handle)` to `src/api/profile.ts` (GET
`/me/username-available?u=` → `{ available, valid }`); new
`src/auth/pendingDisplayName.ts` transient holder (`set` / `take`-once, trims, blank →
null); `useAuth.signInWithApple` now captures Apple's `fullName` → `setPendingDisplayName`
(the `apple.ts` wrapper is unchanged — the name is grabbed in the existing credential
closure). `siwa.test.ts` gained the `pendingDisplayName` unit tests. Backs SI3 (client
availability call) + SI7 (Apple-name carry; the full prefill proof comes with the Step-3
setup step + `M-onboarding-e2e`). **Inline gate green:** mobile typecheck clean, siwa
suite 5/5, eslint + prettier clean.

⚠️ **Paused after Step 2 pending coordination:** Steps 3 (`username.tsx` setup step) and 4
(`PersonName` + `FeedCard`/`ProfileIdentity`/`posts/[id]`/`CommentThread`/`SearchResults`)
edit files the **concurrent design-refresh session is still actively re-skinning**
(post-handoff brand-board corrections to `packages/ui/src/tokens.ts` + components). Running
those steps now would collide. Resume Steps 3–6 once that session is confirmed quiesced.

**Turn 1 — PLAN Step 1 (server).** Edited the `profiles` edge function:
- `handlers.ts`: relaxed the create guard so only `username` is required to create a
  profile (was "username AND displayName"); on create, `display_name` defaults to the
  `@handle` when omitted/blank (whitespace-only → handle; updates only change it when
  provided). Added **`handleCheckUsername`** (`GET /me/username-available?u=`) — validates
  with `UsernameSchema`, reuses `usernameTaken` (excludes self), returns
  `{ available, valid }`, and does **not** emit `profile_viewed`.
- `index.ts`: routed `GET /me/username-available` before the `/:username` catch-all.
- No `packages/*` source change (UsernameSchema already exported) → **no `_shared`
  re-vendor needed**; `check:vendor-sync` stayed green.

Backs SI3 (availability), SI5 (display-name default), SI6 (409) at the server layer; their
acceptance ticks come with the mobile/validator tests (Steps 3–6) + `M-onboarding-e2e`.

Remaining: Step 2 (mobile `checkUsernameAvailable` + thread Apple `fullName` →
`pendingDisplayName`), Step 3 (setup-step rework), Step 4 (`PersonName` + consistency
pass), Step 5 (edit-profile handle availability), Step 6 (validators DTO test + sweep).

(Scope recap: `@handle` + display name; one shared one-time setup step for email + Apple;
display name optional/auto-fills from handle; name-prominent + @handle rendering. The
single-username teardown was rejected.)

## Acceptance Progress

Mirror `features/signup-identity-onboarding/ACCEPTANCE.md`. Tick items only when verified.

- [x] SI1 — profile-setup step shows exactly once (no-profile → step; has-profile → Home). *(authGate/route-target unchanged → no-profile routes to the setup step, has-profile to Home; auth-routing.test, confirmed by diff-reviewer t6)*
- [x] SI2 — `@handle` enforces `UsernameSchema` (lowercase a–z0–9_, 3–20). *(validators UsernameSchema test t6 + the setup/edit fields lowercase + gate on it; LOW follow-up: an explicit mobile invalid-handle test)*
- [x] SI3 — inline debounced availability (taken/available); submit blocked while taken. *(profile.test, t3)*
- [x] SI4 — display name optional; auto-fills from `@handle`, editable. *(profile.test, t3)*
- [x] SI5 — create with only a handle → `display_name = username`; custom name persists. *(validators DTO test t6 [UpdateProfileRequest accepts handle-only] + handler default `display_name = username`; client also sends the value; served default proof = M-onboarding-e2e)*
- [x] SI6 — colliding handle → 409, surfaced as "taken". *(profile.test, t3)*
- [x] SI7 — Apple sign-in hits the same step; display name prefills from Apple name. *(profile.test + siwa.test pendingDisplayName, t2–t3)*
- [x] SI8 — Name + `@handle` rendered consistently. *(new `PersonName` applied to FeedCard + post-detail actor headers; profile header + search People already render name+@handle from the design refresh; comments/who-liked/friend rows are compact name-only per the SI8 "compact rows" clause. PersonName unit-tested in ui.test, t4.)*
- [x] SI9 — edit-profile changes handle (409-checked) + display name; persists. *(profile.test 2 edit-profile tests, t5: added an @handle field with debounced availability + 409→"taken"; sends `username` only when changed)*
- [x] SI10 — no migration / no `display_name` removal; `db:reset` schema unchanged. *(verifier db:reset applied all 33 existing migrations + seed; no migration added by this feature; check:vendor-sync 44 in sync, t6)*
- [x] SI11 — full repo suite green (lint/typecheck/prettier/test) + `_shared` synced + fns boot. *(verifier 12/12 PASS, t6)*

## Verification Evidence

**HANDOFF re-run (2026-05-31, R7) — `verifier` re-ran all 12 VERIFY commands → 12/12 PASS.**
Same shape as the Step-6 sweep (validators **179**, mobile **16 suites / 128**, check:vendor-sync
44 in sync, all 11 fns boot, db:reset **33** migrations + seed). One caveat: `pnpm --filter
mobile run test` (cmd 7) failed **once** on a flaky `search.test.tsx:127` `waitFor` (`mockedSearchTop`
0 calls), then passed clean on re-run and in the aggregate `pnpm run test` (cmd 5) — not a
regression and unrelated to this feature (recorded in `KNOWN_GOTCHAS.md`).

**Step 6 sweep — `verifier` ran all 12 VERIFY commands → 12/12 PASS** (2026-05-31):
install/lint/typecheck/`prettier --check`/test (validators **179**, mobile **16 suites /
128**, ui 7, analytics 20, media 26, providers 21); `@legible/validators` test; `mobile`
test; `@legible/types` typecheck; supabase **check:vendor-sync** (44 in sync) + typecheck +
**test:functions-boot** (all 11 fns boot incl. `profiles` with the new route) + **db:reset**
(33 migrations + seed). Stack confirmed healthy before the SQL commands.

Turn 5 inline gates: `jest profile.test.tsx` **19/19** (incl. 2 new SI9 edit-profile tests);
mobile typecheck clean; eslint clean; prettier clean; `check:design-tokens` clean.

Turn 4 inline gates: `jest ui + feed + post-detail` **3 suites / 47 tests** (incl. 3 new
`PersonName` tests); mobile typecheck clean; eslint clean; prettier clean;
`check:design-tokens` clean.

Turn 3 inline gates: `jest profile.test.tsx` **17/17** (incl. 6 setup-step tests); mobile
typecheck clean; eslint clean; prettier clean; `check:design-tokens` clean.

Turn 2 inline gates: `mobile typecheck` clean (whole app — concurrent `tokens.ts` churn
not breaking compilation); `jest siwa.test.ts` 5/5 (incl. 2 new `pendingDisplayName`
tests); eslint + prettier clean.

Turn 1 inline gates:

```text
pnpm --filter supabase run typecheck          → clean (profiles handlers/index compile; UsernameSchema resolves in _shared)
pnpm --filter supabase run check:vendor-sync  → OK (44 in sync; no re-vendor needed)
pnpm exec prettier --check (changed edge files) → clean
pnpm --filter supabase run test:functions-boot → all 11 fns boot incl. profiles (new /me/username-available route)
```

## Diff Review Evidence

`diff-reviewer` (whole-diff, **HANDOFF re-run**, 2026-05-31) → **PASS** — no actionable findings;
re-confirmed all in-scope files within PLAN Allowed Files, SI1–SI11 satisfied, additive server
change with no `profile_viewed` emit, no migration / no `_shared` re-vendor, and the 3 prior LOW
notes still LOW/non-blocking (commingled design-refresh + continuous-rating-scale changes correctly
excluded as already-handed-off).

`diff-reviewer` (whole-diff, Step 6 sweep, 2026-05-31) → **PASS** — no actionable findings.
Scoped to signup-identity within the commingled (no-commit) worktree; confirmed every
in-scope file is in PLAN Allowed Files, the server change is additive (relaxed create guard
+ `display_name` default + the new `GET /me/username-available` route, **no `profile_viewed`
emit**), and SI1–SI11 are satisfied. **3 LOW non-blocking notes:** (a) no explicit mobile
invalid-handle test for SI2 (covered by the validators `UsernameSchema` test + the field
logic); (b) no `@handle` assertion in the feed/post surface tests for SI8 (covered by the
`PersonName` unit test + wiring); (c) the stack-dependent VERIFY commands should be re-run
at `/handoff` (R7 does this). No design-refresh / continuous-rating-scale changes flagged
(correctly out of scope).

## Decisions Made This Iteration

- **Model:** `@handle` (unique, existing `UsernameSchema` + 409) + freeform display name —
  kept, **not** collapsed. No migration.
- **Capture:** one shared one-time setup step for email + Apple (the existing
  `username.tsx` gate, reworked), editable later.
- **Display name:** optional; auto-fills from the handle; server defaults to `username`
  when omitted (trim; whitespace-only → handle).
- **Rendering:** display name prominent + `@handle` nearby everywhere (name-only on the
  most compact rows).
- **Scope split:** flow/identity + the "Name + @handle" rendering here; auth-screen skin
  stays with the paused `ui-ux-design-refresh`.

## Blockers / Open Questions

- **B-availability-endpoint** — dedicated `GET /me/username-available?u=` (preferred, no
  `profile_viewed` emit) vs. reuse; resolve in `/plan-feature`.
- **B-design-refresh-overlap** — shared auth + person-display files with the paused
  refresh; sequence, don't run both `/goal` loops concurrently.
- **Possible profile-fetch bug** behind the "every time" perception — confirm/fix under
  SI1 (a user with a profile must skip the step).
- The durable `seed.sql` auth-user fix and the auth-screen skin are **separate** efforts.

## Next Paste-Prompt

✅ **HANDED OFF (2026-05-31).** Feature done — 11/11 (SI1–SI11); handoff verifier 12/12 PASS +
diff-reviewer PASS; appended to `PROJECT_STATE.md` / `DECISIONS.md` / `KNOWN_GOTCHAS.md`; `active`
cleared in `CURRENT.md`. No next feature is auto-selected.

Candidates for the next session (pick one):

```text
# Durable sign-in fix (separately offered, not yet greenlit) — make the dev seed self-sufficient:
/scope-feature seed-auth-user-fix
# (seed.sql: coalesce auth.users NULL token columns → '' + real crypt(pw, gen_salt('bf')),
#  so `db:reset` produces a working email/password dev login without a manual SQL patch.)

# Or resume the paused roadmap:
/autopilot 11   # Phase 11 — privacy / safety / moderation
```

Manual checks still owed for THIS feature (no code owed): **M-onboarding-e2e** (email sign-up →
setup step → @handle availability + display-name autofill → submit confirming `display_name =
username` on the handle-only path; Apple path on a dev build; returning-user skips the step) and
**M-supabase-services-up**.
