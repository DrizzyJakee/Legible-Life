# VERIFY: edge-function-package-bundling

Every automated command in the table below is parsed by the `verifier`
subagent. A feature is verified only when every required automated command
exits 0.

## Automated Commands

| Command | Purpose | Required | Last result |
| --- | --- | --- | --- |
| `pnpm --filter supabase run test:functions-boot` | Boots every function present in `supabase/functions/` against the local runtime; asserts each worker boots with no `Module not found` / `InvalidWorkerCreation` (the 503 regression). Proves EB3 + EB4. | yes | PASS (turn 2, 2026-05-29) |
| `pnpm --filter supabase run check:vendor-sync` | Asserts vendored `supabase/functions/_shared/*` matches the canonical `packages/*/src` (drift guard). Proves EB5. | yes | PASS (turn 2, 2026-05-29) |
| `pnpm --filter supabase run typecheck` | `tsc -p functions/tsconfig.json` still passes with vendored `_shared` present. Proves EB6. | yes | PASS (turn 2, 2026-05-29) |
| `pnpm run typecheck` | Repo-wide typecheck unaffected by the vendored files. Proves EB7 (typecheck). | yes | PASS (turn 2, 2026-05-29) |
| `pnpm run lint` | Repo-wide ESLint clean, including the vendored `_shared` handling. Proves EB7 (lint). | yes | PASS (turn 2, 2026-05-29) |
| `pnpm run format:check` | Prettier formatting clean across the repo. Proves EB7 (format). | yes | PASS (turn 2, 2026-05-29) |

Notes on this table:

- `test:functions-boot`, `check:vendor-sync`, and `vendor:shared` are **new
  scripts authored during `/goal`** and registered in `supabase/package.json` —
  the same scope-names-it / goal-implements-it pattern used for every prior
  phase (`db:assert-feed`, `test:feed-rls`, `test:fyp`, `test:*-rls`). They are
  concrete named commands, not placeholders.
- `pnpm --filter supabase run typecheck`, `pnpm run typecheck`, `pnpm run lint`,
  and `pnpm run format:check` already exist.

## Manual Checks

Not parsed or run by the verifier, but `/handoff` must surface them.

- **M-supabase-services-up** — the local Supabase stack, including the edge
  runtime container, must be running (`supabase status`; `docker ps` shows
  `supabase_edge_runtime_legible-life` Up) before `test:functions-boot`. Same
  precondition as the prior phases' `db:assert-*` / `test:*-rls` gates.
- **M-auth-e2e-device** (optional) — onboarding completes end-to-end on a
  device/simulator (the original symptom). Functionally covered by EB4, but
  on-device confirmation is manual.

## Evidence Log

Newest first. The verifier or `/goal` updates this with exact commands, exit
codes, and relevant output excerpts.

### 2026-05-29 — turn 2 — verifier subagent — ALL 6 PASS

- `pnpm --filter supabase run test:functions-boot` → exit 0 — "PASS: all 7 edge functions booted with no module-resolution error." (engagement, feed, items, media, profiles, ratings, social; `_`-prefixed `_smoke`/`_shared` skipped; positive `serving the request` proof; HTTP 401/404 router responses, no 503).
- `pnpm --filter supabase run check:vendor-sync` → exit 0 — "OK (39 files in sync across 5 packages)." Drift guard also confirmed to exit 1 on a divergent/stale `_shared` file.
- `pnpm --filter supabase run typecheck` → exit 0 — `tsc -p functions/tsconfig.json` clean with `_shared` excluded.
- `pnpm run typecheck` → exit 0 — repo-wide, 10 projects clean.
- `pnpm run lint` → exit 0 — repo-wide ESLint, no errors.
- `pnpm run format:check` → exit 0 — "All matched files use Prettier code style!"
