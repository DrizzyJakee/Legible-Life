# VERIFY: phase-4-accounts-and-social-graph

Every automated command below is parsed by the `verifier` subagent. A feature
is verified only when every required automated command exits 0. Manual checks
are recorded separately and surfaced by `/handoff` but not run automatically.

The automated set is intentionally **deterministic without network, a live
storage server, or Apple credentials** (scope decisions 1–4): username / profile
/ social DTOs are unit-tested in `@legible/validators`, the three activation
events are spy-tested in `@legible/analytics`, the auth / profile / friends /
block-mute screens are tested in `apps/mobile` with React Native Testing Library
against a **mocked Supabase client**, and the friend lifecycle + race-collapse,
follow/unfollow, suggestions exclusions, block edge-cleanup + content-hiding,
mute filter, and friend-aware visibility are proven by a psql SQL test against
the local stack. Live Sign in with Apple on a real device / TestFlight and the
full authenticated end-to-end flow are the manual checks `M-siwa-device` and
`M-auth-e2e`.

> Prerequisite: the SQL-backed commands (`db:reset`, `db:assert-social`,
> `test:social-rls`) require the local Supabase stack to be up
> (`supabase start`), exactly as Phase 1/2/3 did (`M-supabase-services-up`).

## Automated Commands

| Command | Purpose | Required | Last result |
| --- | --- | --- | --- |
| `pnpm install --frozen-lockfile` | Workspace install resolves cleanly against the committed lockfile (new mobile deps: `@supabase/supabase-js`, `expo-apple-authentication`, secure-store; any new package). Backs P4x. | yes | Not run |
| `pnpm -r list --depth -1` | Every workspace registers, including any new package. Backs P4x. | yes | Not run |
| `pnpm run lint` | ESLint passes repo-wide (new edge functions + mobile screens + packages). Backs P4x. | yes | Not run |
| `pnpm run typecheck` | `tsc --noEmit` passes repo-wide; TS strict everywhere, no `any`. Backs P4x. | yes | Not run |
| `pnpm exec prettier --check .` | Prettier formatting check passes repo-wide. Backs P4x. | yes | Not run |
| `pnpm run test` | All workspace test scripts exit 0 (includes the new validators / analytics / mobile suites). Backs P4x. | yes | Not run |
| `pnpm --filter @legible/validators run test` | New DTO schemas (`UpdateProfileRequest`, `UsernameSchema`, `FriendRequestInput`, `AcceptFriendInput`, `FollowInput`, `BlockInput`, `MuteInput`, `PublicProfile`, `SuggestionResult`) accept valid fixtures and reject invalids (bad/taken-shape usernames, bad visibility, self-targets). Backs P4c, P4s. | yes | Not run |
| `pnpm --filter @legible/analytics run test` | The stub captor records `account_created` / `profile_completed` / `first_friend_added` with structured properties via an injected spy and defaults to a no-op sink (alongside the existing `rating_created`). Backs P4t. | yes | Not run |
| `pnpm --filter @legible/types run typecheck` | Shared types package (with the new profile/social DTOs) compiles in isolation. Backs P4s. | yes | Not run |
| `pnpm --filter mobile run test` | React Native Testing Library suite: auth-gated routing for signed-out vs. signed-in mocked sessions (P4o), real Profile tab + edit screen (P4p), Friends & Suggestions accept/reject/follow/add (P4q), block/mute management with the block confirmation gate (P4r), and the SIWA button + token-exchange handler with a mocked Apple credential (P4b). Backs P4o–P4r, P4b (automated half). | yes | Not run |
| `pnpm --filter supabase run typecheck` | Supabase edge-function workspace typechecks under its Deno tsconfig with the new `profiles`/`me` + `social` functions importing `@legible/validators` / `@legible/analytics`, no `any`. Backs P4u. | yes | Not run |
| `pnpm --filter supabase run db:reset` | Local stack applies every migration — incl. `blocks` / `mutes`, the friendship canonical-pair guard, the block edge-cleanup, `are_friends` / `can_view`, the friends-sensitive RLS rewrite, and any profile-creation trigger — cleanly and runs `seed.sql`. Backs P4v. | yes | Not run |
| `pnpm --filter supabase run db:assert-social` | SQL assertion: `blocks` / `mutes` tables + reverse-lookup indexes present; the friendship canonical-pair guard present; `follows` present; `are_friends` / `can_view` functions present; the rewritten friend-aware SELECT policies on `ratings` / `activity_events` present; the block edge-cleanup mechanism present. Backs P4v, and the schema side of P4h/P4l/P4n. | yes | Not run |
| `pnpm --filter supabase run test:social-rls` | psql SQL test across seeded users (`BEGIN…ROLLBACK`): friend request/accept/reject/cancel (P4g) + simultaneous-request collapse to one row (P4h); follow/unfollow idempotent + self-reject (P4i); `GET /social/suggestions` ≤ 25 excluding self/connected/pending/blocked with popular fallback (P4j); friends/following lists (P4k); block edge-cleanup both ways + blocker-content hidden from blocked viewer (P4l); mute one-way filter leaving edges intact (P4m); `can_view` friend / non-friend / owner / blocked visibility on `ratings` + `activity_events` (P4n); username uniqueness rejection (P4c); avatar attachment + `avatar_url` (P4e); minimal profile read scoping (P4f). | yes | Not run |

Rules for this table:

- Put each executable command in backticks in the `Command` column.
- Replace blank rows before `/scope-feature` or `/plan-feature` finishes.
- Do not leave placeholder commands in this table.
- Keep optional or manual checks out of this table unless they are safe for the
  verifier to run.

> `db:assert-social` and `test:social-rls` are concrete scripts added to
> `supabase/package.json` during `/goal` — the same established pattern Phase 1
> used for `db:assert-schema` / `db:assert-seed`, Phase 2 for `db:assert-media` /
> `test:media-rls`, and Phase 3 for `db:assert-ratings` / `test:ratings-rls`
> (all listed at scope time and written during implementation). They are real
> commands, not placeholders. The `--filter` strings (`mobile`, `supabase`,
> `@legible/types`, `@legible/validators`, `@legible/analytics`) match the exact
> invocations that have already passed in Phases 1–3.

## Manual Checks

These cannot be automated deterministically and must be surfaced by `/handoff`.

- **M-siwa-device.** With an Apple Developer account + the Supabase Apple
  provider configured, run Sign in with Apple on a real iOS device and on a
  TestFlight build: confirm the account is created/linked, a `profiles` row
  exists, and the user lands on their own profile. Backs full-confidence **B2 /
  P4b** beyond the simulator + mocked-handler automated half. Gated on
  `B-apple-developer-account` + `B-supabase-auth-apple-config`.
- **M-auth-e2e.** With the local Supabase stack up (`supabase start`) and the
  `profiles` + `social` functions served (`supabase functions serve`), run the
  full live path with the real mobile build: email/password sign-up → username
  setup → profile edit with an avatar uploaded via the Phase 2 pipeline → send a
  friend request to a seeded user → accept from the other side → confirm the
  `accepted` friendship, the `avatar` attachment + `avatar_url`, and
  `account_created` / `profile_completed` / `first_friend_added` log lines.
  Backs full-confidence **B1 / B4 / C1 / O2**.
- **M-block-mute-e2e.** On the live build, block a user and confirm friendship +
  follow edges disappear both ways and the blocked user can no longer see the
  blocker's content; mute a user and confirm they vanish from suggestions
  without an edge change or notification. Backs full-confidence **C4**.
- **M-supabase-services-up.** Before running the SQL-backed verifier commands,
  start the local stack via `supabase start` and confirm services are healthy
  (carried over from Phase 1/2/3).

## Open / Blocked

Prose blockers — **not** placeholder commands in the table above.

- **B-apple-developer-account.** Required for the SIWA entitlement on a real
  device and TestFlight (`M-siwa-device`). The automated gate (mocked client +
  simulator render + token-exchange unit test) and the rest of the phase do not
  depend on it; B2's device/TestFlight tick stays open until it exists.
- **B-supabase-auth-apple-config.** The Supabase project's Apple provider
  (Service ID + key) must be configured for the **live** SIWA token exchange.
  Not needed for the automated gate or for email/password sign-up.
- **B-supabase-services-up.** The local stack must be up (`supabase start`)
  before the SQL-backed verifier commands run.

Open scope questions handed to `/plan-feature` (see `SPEC.md` §Open questions):
profile-creation mechanism, friendship race-collapse mechanism, block
edge-cleanup mechanism, `activity_events` RLS rewrite location, suggestions
implementation + ranking-helper home, SIWA automatable depth, edge-function
grouping, friend-request notification row timing, and mobile session/route-group
structure. `/plan-feature` resolves these and may normalize this table
accordingly.

## Evidence Log

Newest first. The verifier or `/goal` updates this with exact commands, exit
codes, and relevant output excerpts.

### Not run yet

- No verification evidence recorded yet. Scope stage only.
