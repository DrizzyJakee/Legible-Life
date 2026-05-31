# RISKS: phase-1-technical-foundation

Cross-references [`../../project/RISKS.md`](../../project/RISKS.md) where
applicable. Phase 1 risks are mostly operational / scope-discipline; the heavy
product risks land in later phases.

## Risks

- **Migrations apply non-reversibly in a hosted dev project before they
  stabilize.** likelihood: med · impact: med · **mitigation:** Phase 1
  defaults to a *local* Supabase stack for daily work; `supabase db reset` is
  destructive but only against the local database. Never run destructive
  migrations against a hosted dev/staging/prod project; cross-references the
  project RISKS "Migrations" operational concern. PLAN.md must explicitly call
  out: "verifier runs against local stack only".
- **Landing every §10 index in the initial migration costs Phase 1 dev time
  but pays off in Phase 12 SLO testing.** likelihood: low · impact: low ·
  **mitigation:** bake them in now anyway — ROADMAP Phase 1 detail explicitly
  requires it, and project RISKS "Performance regression as data grows" lists
  "all defined indexes from §10 land with the initial migrations" as the
  mitigation. Skipping any of them here means a later migration churn.
- **Phase 1 scope silently grows into Phase 2/3 work.** likelihood: med ·
  impact: med · **mitigation:** ACCEPTANCE has only A1-A5 items (post-rescope;
  was A1-A5 + O1). SPEC Non-goals enumerate every later-phase surface.
  Diff-reviewer enforces PLAN.md Allowed Files — any file touched outside
  the table is a blocker. Cross-references project RISKS "Agentic build
  drifts from product decisions".
- **Locked navigation drifts during placeholder build.** likelihood: low ·
  impact: high · **mitigation:** ACCEPTANCE P1f asserts exact tab order and
  exact labels via a render test; project RISKS lists locked nav as a
  non-negotiable.
- **`packages/types` and `packages/validators` drift apart.** likelihood: med
  · impact: med · **mitigation:** ACCEPTANCE P1r requires a compile-time
  `Equals<A, B>` assertion that the Zod `z.infer<T>` and the hand-authored
  type for each entity are identical. This catches divergence at typecheck
  time.
- **Baseline RLS policies introduced in Phase 1 are too permissive and a
  later phase forgets to tighten them.** likelihood: med · impact: med ·
  **mitigation:** ACCEPTANCE P1k only asserts that RLS is *enabled*; the
  starter policies are conservative (owner-only or public-only) and Phase 4
  + Phase 11 own friend-aware policies. Phase 11 also adds the CI RLS
  regression suite that re-runs on every migration. Cross-references project
  RISKS "Supabase RLS regression on a future migration".
- **Expo SDK version drifts during `/plan-feature`.** likelihood: low ·
  impact: low · **mitigation:** PLAN.md pins the exact Expo SDK
  major.minor.patch; the lockfile then freezes it. Verifier asserts via
  `pnpm install --frozen-lockfile`.
- _(Removed 2026-05-28: "Observability blocker: Sentry / PostHog projects do not exist" — Sentry/PostHog moved to Phase 12; see project SPEC §Observability "Wiring schedule".)_
- **`pnpm install` produces peer-dependency warnings classified by CI as
  errors on a fresh clone.** likelihood: med · impact: low · **mitigation:**
  the verifier runs `pnpm install --frozen-lockfile`, which fails on lockfile
  drift but not on benign peer-dep warnings; PLAN.md decides whether to
  configure `.npmrc` `strict-peer-dependencies=false` or fix the underlying
  warning.

## Edge cases

- _(Removed 2026-05-28: "Missing `.env.local` on a fresh clone" edge case for `smoke:observability` — script removed; observability moved to Phase 12.)_
- **Local Supabase stack not started.** `pnpm --filter supabase run db:reset`
  must surface a clear "is supabase running?" message instead of a connection
  refused trace.
- **Seed file run twice in a row.** `seed.sql` must be idempotent — use `on
  conflict do nothing` for fixture rows so a re-run does not crash. (`db:reset`
  drops and recreates the database, so this is only relevant when developers
  re-run seed manually.)
- **Workspace name collision.** A package named `@legible/ui` and a workspace
  named `ui` must not collide. PLAN.md pins the package name explicitly.
- **macOS-only iOS simulator boot.** Linux / Windows developers cannot run
  `pnpm --filter mobile run ios`; the manual check is gated on the
  macOS-with-Xcode prerequisite. Documented in VERIFY.md Manual Checks.
- **Trailing newlines / formatting drift in committed SQL migrations.**
  Prettier is configured to ignore `*.sql`; SQL formatting is enforced by
  `supabase migration lint` (in `db:lint`) rather than Prettier.
- **Strict TS rejecting third-party type imports.** `@legible/types` builds
  with `skipLibCheck: false` to surface third-party type errors early; if a
  vendor type breaks, PLAN.md documents the override.

## Security concerns

- **Service role key handling.** `SUPABASE_SERVICE_ROLE_KEY` must never be
  prefixed `EXPO_PUBLIC_*` and must never be referenced from `apps/mobile/`.
  ESLint rule (or PLAN.md guardrail) blocks accidental import.
- **`.env.local` gitignored.** `.gitignore` excludes `.env*` except
  `.env.example`. Verifier could optionally `git check-ignore .env.local` as a
  guardrail; this is left as a PLAN.md decision.
- **Predictable storage object keys.** Not exercised in Phase 1 (no upload
  yet) but the `media_assets` migration enforces UUID-based PKs so Phase 2
  cannot accidentally use filename-as-key.
- **EXIF strip flag.** `media_assets.exif_stripped` defaults to `false`;
  Phase 2 flips it after stripping. Phase 1 only lands the column.
- **Auth coupling.** Phase 1 does not implement auth UI but the Supabase
  Auth tables exist (platform default). Any code that reads `auth.uid()`
  before Phase 4 is a smell and should be flagged by the diff-reviewer.

## Performance concerns

- **Initial migration set is large.** Applying every §10 table + index
  against an empty database takes a few seconds; this is acceptable for
  `supabase db reset` in dev. No production performance impact yet (no
  prod data).
- **`pg_trgm` and `gin` index creation on empty tables is cheap.** Indexes
  remain valid as data grows; Phase 12 measures their effect against seeded
  data.
- **`pnpm install` on a cold cache.** Expo SDK + RN is a
  large dependency tree; PLAN.md documents expected install time and CI
  cache strategy.

## Operational concerns

- **Local-only verification.** Phase 1 verifier runs against the developer's
  local Supabase stack. CI (when set up in a later phase) must also spin up
  a local Supabase stack rather than reach a hosted dev project. Phase 12
  defines the CI strategy; Phase 1 only documents the assumption.
- **Lockfile drift.** Every PR must keep `pnpm-lock.yaml` in sync with
  `package.json`s. Verifier's `pnpm install --frozen-lockfile` catches drift.
- **Migration ordering.** Migrations are timestamp-prefixed; PLAN.md must
  pick a consistent naming convention (`YYYYMMDDHHMMSS_description.sql`)
  and document it.
- **Idempotency of seed data.** See edge case above.
- **Backups in dev.** Not required for local stack; `supabase db reset` is
  the recovery primitive in Phase 1.
- **CI is not configured in Phase 1.** Verifier expects a developer to run
  the commands locally. CI configuration is a Phase 12 concern.
