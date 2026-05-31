# RISKS: edge-function-package-bundling

## Risks

- **Vendored `_shared` drifts from `packages/*/src`** so functions run stale
  logic — likelihood: med — impact: med — **mitigation:** `check:vendor-sync`
  in VERIFY; `vendor:shared` regenerates; PLAN considers a pre-`serve`/CI hook.
- **Vendoring breaks `functions/tsconfig.json` typecheck.** That tsconfig uses
  `include: ["**/*.ts"]`, so it will now pick up `_shared`; the vendored
  validators import `zod`, which is not a `@legible/supabase` workspace dep —
  likelihood: med — impact: med — **mitigation:** exclude `_shared` from the
  functions tsconfig (each package is already typechecked at its source) or add
  the dep/types; decided in PLAN. Open item below.
- **False-green boot smoke.** The platform `verify_jwt` gate returns 401
  **before** the worker boots, so an unauthenticated call cannot detect a boot
  failure — likelihood: high if scripted naively — impact: high — **mitigation:**
  `test:functions-boot` must mint a local token (admin/secret key) or serve with
  `--no-verify-jwt` (local only); acceptance EB4 requires asserting *worker
  boot*, not merely a non-503-on-401.
- **`npm:zod` version in the import map drifts from the workspace `zod@3.23.8`**
  — likelihood: low — impact: med — **mitigation:** pin the exact version in the
  import map; tie it to the workspace pin with a comment / sync check.
- **ESLint / Prettier sweep the vendored duplicates** and either fail or
  double-report — likelihood: med — impact: low — **mitigation:** add `_shared`
  to `.eslintignore` / `.prettierignore` (it is generated, not source of truth).
- **Phase 5's `feed`/`engagement` don't exist yet**, so `test:functions-boot`
  must distinguish "function absent" from "function failed to boot" —
  likelihood: med — impact: med — **mitigation:** iterate over functions
  actually present in `supabase/functions/`; Phase 5's two are covered
  automatically once added.

## Edge cases

- A function with no `@legible/*` import (e.g. the minimal `_smoke`) must still
  boot under the new import map.
- The `@legible/types/util` subpath import-map entry must also be re-pointed,
  not just the bare package entries.
- Inter-package imports inside vendored copies (analytics→types,
  validators→types) must resolve into `_shared`, never back to `../../packages`.

## Security concerns

- The boot smoke must **not commit a real long-lived token**: mint ephemerally
  from the local secret key, or use `--no-verify-jwt` only in the local smoke.
  `--no-verify-jwt` must never reach hosted config.

## Performance concerns

- The `oneshot` edge-runtime policy respawns a worker per request; the smoke is
  a handful of requests — negligible.

## Operational concerns

- Requires Docker + the local stack up (`M-supabase-services-up`).
- Separately discovered alongside this work: the edge-runtime container can exit
  137 (SIGKILL) when the host sleeps / under Docker memory pressure, and the
  rest of the stack restarts without it (→ 503 on all functions). Recovery is
  `supabase stop && supabase start`, **not** `docker start` (which revives a
  hollow container with no functions). Record in `KNOWN_GOTCHAS.md` at handoff.
