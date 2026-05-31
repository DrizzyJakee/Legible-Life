# VERIFY: phase-10-notifications

Every automated command in the table below is parsed by the `verifier` subagent.
A feature is verified only when every required automated command exits 0. The
three new psql scripts (`db-assert-notifications`, `test-notifications`,
`test-notifications-push`) and their `package.json` entries are authored in
`/goal` per the established `db:assert-*` / `test:*` pattern (see Phases 2–9); the
command strings below are final and concrete.

The SQL gates require the local Supabase stack up (`M-supabase-services-up`).

## Automated Commands

| Command | Purpose | Required | Last result |
| --- | --- | --- | --- |
| `pnpm install --frozen-lockfile` | Workspace installs from the committed lockfile (incl. the added `expo-notifications` / `expo-device`). | yes | PASS |
| `pnpm -r list` | All workspaces resolve. | yes | PASS |
| `pnpm run lint` | ESLint clean repo-wide over the new edge + mobile code. | yes | PASS |
| `pnpm run typecheck` | Strict TS passes repo-wide; notification DTOs/handlers have no `any` (P10a/P10e/P10j). | yes | PASS |
| `pnpm run format:check` | Prettier clean repo-wide. | yes | PASS |
| `pnpm run test` | Full workspace test run is green. | yes | PASS |
| `pnpm --filter @legible/validators run test` | Notification DTO + push-message-builder Zod accept/reject tests pass — tab union, prefs, push-token, `buildExpoPushMessages` per type + empty-token (P10d/P10j/P10l). | yes | PASS |
| `pnpm --filter @legible/types run typecheck` | Notification DTOs compile standalone with no `any` (P10a/P10j). | yes | PASS |
| `pnpm --filter mobile run test` | RNTL: bell unread badge + clear-on-open, six locked tabs + filter, Settings push toggles persist, launch token registration best-effort (P10c/P10g/P10m/P10n). | yes | PASS |
| `pnpm --filter supabase run typecheck` | The new `notifications` edge worker + the dispatch call sites in `engagement`/`social`/`ratings`/`rankings` typecheck with no `any` (P10e/P10k). | yes | PASS |
| `pnpm --filter supabase run check:vendor-sync` | `_shared` re-vendor of the updated packages is in sync (no drift) (P10e). | yes | PASS |
| `pnpm --filter supabase run db:reset` | All migrations apply cleanly incl. `0032` (RLS + category/list/unread/mark fns + producers + prefs/tokens + claim) and the additive seed (P10a). | yes | PASS |
| `pnpm --filter supabase run db:assert-notifications` | Schema/shape: notifications RLS enabled + recipient-only policy; `pushed_at` column; `notification_preferences` + `device_push_tokens` tables; the category/list/unread/mark/claim functions + the friendship/follow triggers + `make_my_version` v2 exist (P10a/P10f/P10i/P10l). | yes | PASS |
| `pnpm --filter supabase run db:assert-seed` | Seed invariants intact after the additive notification seed. | yes | PASS |
| `pnpm --filter supabase run test:notifications` | Tab filtering per type/target_type; unread count; mark-read + mark-all (+ no-op re-mark); recipient-only RLS (a non-recipient sees nothing); the four producers each insert exactly one row to the right recipient with no fan-out and self-skip (P10a/P10b/P10d/P10f). | yes | PASS |
| `pnpm --filter supabase run test:notifications-push` | `claim_notification_pushes` returns only comment/friend_request/accolade_earned with `pushed_at` null, stamps + is idempotent, never likes/saves; a disabled pref suppresses its category; token upsert is owner-scoped (P10h/P10i/P10l). | yes | PASS |
| `pnpm --filter supabase run test:functions-boot` | All deployable edge functions boot incl. the new `notifications` worker (no 503) (P10e/P10k). | yes | PASS |

Rules for this table:

- Each command is concrete and runnable once `/goal` lands the scripts/entries.
- No angle-bracket package names, placeholder test paths, or placeholder smoke
  checks (R8).

## Manual Checks

Not parsed by the verifier; `/handoff` must surface these.

- **M-push-device** — live Expo/APNs push on an EAS dev build: register the token,
  trigger a comment / friend request / accolade, confirm exactly those push and no
  like/save push arrives. Gated on `B-eas-dev-build` + `B-apns-credentials`.
- **M-notifications-e2e** — live inbox round-trip via `supabase functions serve` +
  the mobile app: bell badge counts unread → open inbox (badge clears for visible)
  → filter each of the six tabs → toggle a Settings push category and confirm it
  persists across reload.
- **M-supabase-services-up** — Docker + the local Supabase stack must be running
  for the `db:reset` / `db:assert-*` / `test:notifications*` / `functions-boot`
  gates (standard carry-forward).

## Evidence Log

Newest first. The verifier or `/goal` updates this with exact commands, exit
codes, and relevant output excerpts.

### 2026-05-30 — completion sweep (verifier subagent) → ALL PASS (17/17)

```text
 1 install --frozen-lockfile (11 projects)   2 -r list (90 pkgs)   3 lint clean
 4 typecheck clean            5 format:check clean   6 test (validators 150; mobile 69)
 7 validators test 150        8 types typecheck clean
 9 mobile test 69 (15 suites incl. notifications/settings/push)
10 supabase typecheck clean  11 check:vendor-sync (44 in sync)
12 db:reset (32 migrations + seed)  13 db:assert-notifications ALL PASS
14 db:assert-seed OK         15 test:notifications (producers + inbox + recipient RLS) PASS
16 test:notifications-push (eligibility/pref/idempotent/no-token + token RLS) PASS
17 test:functions-boot — all 11 edge functions boot incl. `notifications`
-> 17/17 exit 0. VERDICT: PASS
```

This completion-sweep verifier run is the handoff verification (R7); no code
changed between it and handoff.
