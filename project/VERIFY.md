# VERIFY: Legible Life

This is the **project-level** verification surface. The repo does not yet exist — there is no `package.json`, no `apps/mobile`, no `supabase/` directory at the time this doc lands.

Therefore the table below intentionally contains **no automated commands at the project level**. Every command in the table is the verifier's parse target, and per RULES.md R8 we may not leave placeholder commands. Project-level verification is delegated to phases.

## Automated Commands

| Command | Purpose | Required | Last result |
| --- | --- | --- | --- |

> Project-level VERIFY is deliberately empty. Each phase's `features/phase-N-slug/VERIFY.md` defines and runs its own automated checks. The phase-level VERIFY tables roll up into the acceptance items listed in [`ACCEPTANCE.md`](./ACCEPTANCE.md).

## Per-phase verification ownership

Each phase owns the automated commands that prove its acceptance items. Indicative commands per phase (the phase scope work fills them in concretely):

- **Phase 1 — Technical foundation:** `pnpm install`, `pnpm run typecheck`, `pnpm run lint`, `pnpm --filter mobile run typecheck`, `supabase db reset`, generated-types check.
- **Phase 2 — Rating vertical slice:** unit tests for rating validation and `items` normalization, integration test for `POST /ratings` → `activity_events` row, RLS tests for visibility on read.
- **Phase 3 — Feed + social:** integration tests for Friends/Following/FYP scoping, privacy regression tests, comment/like/save idempotency tests.
- **Phase 4 — Lists & rankings:** ranking reorder transactional test, `make-my-version` attribution test.
- **Phase 5 — Profile & accolades:** accolade rule unit tests, profile aggregation tests.
- **Phase 6 — Notifications, privacy, safety:** push registration smoke, block/report integration tests, admin route auth tests.
- **Phase 7 — Beta polish & TestFlight:** EAS build smoke (`eas build --profile preview --platform ios --non-interactive`), Sentry/PostHog event-emission tests, performance budget checks (k6 or autocannon scripts for the p95 SLOs in ACCEPTANCE §N).

## Manual Checks (project-level)

These cannot be automated and must be surfaced at every project handoff:

- Visual review against the Legible brand kit (cream `#F8F1E6`, terracotta `#C9583C`, charcoal `#171A1D`, soft cards, no generic UI kit drift).
- App Store readiness review: privacy nutrition labels accurate, age gating to 13+, Sign in with Apple parity verified on device, screenshots and metadata staged.
- Privacy walk-through on a real device: create a private rating, a friends-only rating, a public rating, and confirm each surface (feed, search, item detail, profile) respects visibility for non-friend, friend, and self viewers.
- Photo EXIF strip walk-through on a real device using a photo with GPS metadata: confirm metadata is absent in delivered renditions.
- Admin moderation walk-through: report content as user A, view + hide as admin, verify content is hidden for all viewers.

## Evidence Log

Newest first. The verifier or `/goal` updates this with exact commands, exit codes, and relevant output excerpts. Project-level evidence will mostly be roll-ups of per-phase verifier runs.

### Not run yet

- No verification evidence recorded yet.
