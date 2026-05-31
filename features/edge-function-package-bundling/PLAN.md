# PLAN: edge-function-package-bundling

## Strategy

Make `@legible/*` resolvable inside the `supabase/functions` mount by
**vendoring** each shared package's `src` into `supabase/functions/_shared/<pkg>/`,
**rewriting extensionless relative imports to `.ts`** during the copy (Deno
cannot resolve `./category` without the extension — the gap
`supabase/functions/media/index.ts` flagged), and **re-pointing the `deno.json`
import map** at those in-mount copies (plus a single `zod` → `npm:` entry; `zod`
is the only external runtime dep). A drift-guard (`check:vendor-sync`) and a
live boot-smoke gate (`test:functions-boot`, served with `--no-verify-jwt`
because the platform JWT gate 401s before a worker boots) prove it. No function
handler/route/DTO logic changes — the diff is the import map, generated
`_shared`, two scripts, and tsconfig/prettier-ignore config.

## Allowed Files

`/goal` may edit only files listed in this table.

| File | Why it may change | Acceptance link |
| --- | --- | --- |
| `CURRENT.md` | Track active stage, turn, timestamp, activity log | All |
| `features/edge-function-package-bundling/PLAN.md` | Record approved scope updates if `/goal` finds a needed file outside this set | All |
| `features/edge-function-package-bundling/NEXT_SESSION.md` | Track turn status, evidence, blockers, next prompt | All |
| `features/edge-function-package-bundling/VERIFY.md` | Record `Last result` + evidence log | All |
| `supabase/functions/deno.json` | Re-point `@legible/*` import map to `./_shared/*`; add `zod` npm entry | EB1 |
| `supabase/functions/_shared/**` | Generated vendored package sources (committed; produced by `vendor:shared`) | EB2, EB4 |
| `supabase/functions/tsconfig.json` | Exclude `_shared` from `tsc` (already typechecked at source; uses `.ts`-extension imports) | EB6 |
| `supabase/functions/*/handlers.ts` | **Added turn 1:** add `.ts` to the extensionless `import type { … } from './types'` in each of the 7 function handlers (`profiles`, `social`, `ratings`, `items`, `media`, `feed`, `engagement`). Deno's boot graph can't resolve `./types` without the extension; the entrypoints already use `./types.ts`. Resolution fix only — no logic change (EB8 still holds). | EB4, EB8 |
| `supabase/package.json` | Add `vendor:shared`, `check:vendor-sync`, `test:functions-boot` scripts | EB2, EB4, EB5 |
| `supabase/scripts/vendor-shared.mjs` | New: vendor + `--check`, with the `.ts`-extension transform | EB2, EB5 |
| `supabase/scripts/functions-boot-smoke.sh` | New: `serve --no-verify-jwt` + per-function boot assertion | EB3, EB4 |
| `.prettierignore` | Ignore generated `_shared` | EB7 |

## Reused Utilities

| Utility | Used by step | Notes |
| --- | --- | --- |
| Existing `supabase/scripts/*` + `docker exec` / stack-up convention | Step 5 | Boot smoke follows the same "stack up + script" pattern as `db:assert-*` / `test:*-rls`. |
| `supabase functions serve --no-verify-jwt` (CLI bundles its own Deno; no host `deno`) | Step 5 | Bypasses the platform `verify_jwt` gate so a worker actually boots and a boot failure is observable. |
| Existing `supabase run typecheck`, repo `typecheck`/`lint`/`format:check` | Step 6 | Regression gates, unchanged. |

## Steps Ordered

### Step 1 - Write the vendor/sync script + register scripts

- Files: `supabase/scripts/vendor-shared.mjs`, `supabase/package.json`
- Change: Node ESM script. For each pkg in `types, validators, analytics, providers, media`: clear `supabase/functions/_shared/<pkg>/`, copy every non-`__tests__` `.ts` file from `packages/<pkg>/src`, and rewrite relative-import specifiers (`from './x'` / `from '../x'`, extensionless) to append `.ts`; leave bare `@legible/*` and `zod` untouched. `--check` mode regenerates expected content and diffs against the on-disk `_shared`, exiting non-zero (with the diff) on divergence. Register `"vendor:shared": "node scripts/vendor-shared.mjs"` and `"check:vendor-sync": "node scripts/vendor-shared.mjs --check"`.
- Reuses: n/a
- Acceptance link: EB2, EB5

### Step 2 - Generate the vendored sources

- Files: `supabase/functions/_shared/**`
- Change: Run `pnpm --filter supabase run vendor:shared` to produce the committed `_shared/{types,validators,analytics,providers,media}/` trees.
- Reuses: Step 1 script
- Acceptance link: EB2

### Step 3 - Re-point the import map

- Files: `supabase/functions/deno.json`
- Change: Map all six `@legible/*` entries (`@legible/types`, `@legible/types/util`, `@legible/validators`, `@legible/media`, `@legible/providers`, `@legible/analytics`) to `./_shared/...`; add `"zod": "npm:zod@<exact pin from packages/validators/package.json>"`. No `../../packages` path remains.
- Reuses: n/a
- Acceptance link: EB1

### Step 4 - Keep tsc and prettier green

- Files: `supabase/functions/tsconfig.json`, `.prettierignore`
- Change: Add `_shared` (and/or `_shared/**`) to the functions tsconfig `exclude` so its `.ts`-extension imports don't trip `tsc` (the source packages already typecheck themselves). Add `supabase/functions/_shared/` to `.prettierignore`.
- Reuses: n/a
- Acceptance link: EB6, EB7

### Step 5 - Write the boot-smoke gate

- Files: `supabase/scripts/functions-boot-smoke.sh`, `supabase/package.json`
- Change: Bash script (requires the local stack up). Start `supabase functions serve --no-verify-jwt` in the background with output to a temp log; poll until ready; for each function directory under `supabase/functions/` (excluding `_shared` and non-dir entries), curl `/functions/v1/<name>` and assert the serve log shows no `InvalidWorkerCreation` / `Module not found` / `worker boot error` for it (a 200/401/404 from the function's own router = booted). Trap-kill the serve process; exit non-zero if any function failed to boot; print a per-function summary. Register `"test:functions-boot": "bash scripts/functions-boot-smoke.sh"`. If `serve` conflicts with the running `supabase start` edge container, fall back to hitting the running container with a JWT minted from the local secret (see Open Items).
- Reuses: stack-up convention
- Acceptance link: EB3, EB4

### Step 5b - Fix extensionless intra-function relative imports (added turn 1)

- Files: `supabase/functions/{profiles,social,ratings,items,media,feed,engagement}/handlers.ts`
- Change: Each handler does `import type { …Context } from './types'` (extensionless). Deno's boot graph can't resolve it ("Maybe add a '.ts' extension"), so every worker still 503s after the import-map fix. Add `.ts` → `from './types.ts'`, matching the entrypoints/runtime which already use `.ts`. Type-only imports; no behavior change (EB8 holds). Surfaced by `test:functions-boot` in turn 1; entrypoints used `.ts` so the PLAN missed these.
- Reuses: n/a
- Acceptance link: EB4, EB8

### Step 6 - Verification sweep

- Files: `features/edge-function-package-bundling/VERIFY.md`, `features/edge-function-package-bundling/NEXT_SESSION.md`, `CURRENT.md`
- Change: Run the full VERIFY set, confirm EB1–EB8, record evidence (`Last result` + evidence log), tick acceptance, update NEXT_SESSION + CURRENT.
- Reuses: n/a
- Acceptance link: All

## Test Plan

| Test file or command | Coverage | Acceptance link |
| --- | --- | --- |
| `pnpm --filter supabase run test:functions-boot` | Every present function boots its worker (no module-resolution error) — the regression itself | EB3, EB4 |
| `pnpm --filter supabase run check:vendor-sync` | `_shared` matches `packages/*/src` (drift, both directions) | EB5 |
| `pnpm --filter supabase run typecheck` | Functions tsc still passes with `_shared` excluded | EB6 |
| `pnpm run typecheck` / `pnpm run lint` / `pnpm run format:check` | No repo-wide regression from vendored files / config | EB7 |

No new unit tests: this is build/resolution infra. The boot smoke + drift guard are the feature-specific tests; correctness of the vendored logic is already covered by each source package's own vitest suite.

## Verification Sequence

Mirror of `VERIFY.md` (run in this order during `/goal`):

1. `pnpm --filter supabase run check:vendor-sync`
2. `pnpm --filter supabase run typecheck`
3. `pnpm run typecheck`
4. `pnpm run lint`
5. `pnpm run format:check`
6. `pnpm --filter supabase run test:functions-boot` (requires `M-supabase-services-up`; run last)

## Rollback Plan

- Revert `supabase/functions/deno.json` to the `../../packages/*` import map.
- Delete `supabase/functions/_shared/`.
- Remove the three scripts from `supabase/package.json` and delete `vendor-shared.mjs` + `functions-boot-smoke.sh`.
- Revert the `supabase/functions/tsconfig.json` exclude and the `.prettierignore` entry.
- Net effect: returns to the prior (runtime-broken) state with no other impact.

## Deferred Work

- Hosted-deploy bundling parity (cloud Supabase) — reuse the same mechanism later.
- Auto-running `vendor:shared` as a pre-`serve` / git hook (relying on `check:vendor-sync` for now).
- Converting `M-auth-e2e` / `M-media-e2e` / `M-block-mute-e2e` to fully automated end-to-end flows.

## Open Items for `/goal`

- Confirm `supabase functions serve --no-verify-jwt` coexists with the running `supabase start` edge container; if not, mint a local JWT (local GoTrue secret) and hit the running container instead. Either way, the gate must assert *worker boot*, not merely a non-503-on-401.
- Pin `zod` in the import map to the exact version in `packages/validators/package.json`.
