# ACCEPTANCE: edge-function-package-bundling

Every item is independently verifiable and gets a checkbox the `/goal` loop
ticks. IDs are `EB*` (edge-bundling).

- [ ] EB1 — `supabase/functions/deno.json` import map points every `@legible/*`
      entry (including subpaths like `@legible/types/util`) at `./_shared/...`
      inside the mounted functions dir; **no `../../packages` path remains**;
      and a `zod` → `npm:zod@3.23.8` entry exists.
- [ ] EB2 — `supabase/functions/_shared/` contains vendored source for
      `analytics`, `validators`, `types`, `providers`, and `media`, regenerable
      via `pnpm --filter supabase run vendor:shared`.
- [ ] EB3 — With the local stack up, the original symptom is gone: an
      authenticated `PATCH /functions/v1/profiles/me/profile` returns a
      **non-503 application response** (200 or a handler 4xx — not a worker boot
      error). This is the onboarding unblock.
- [ ] EB4 — `test:functions-boot` proves **every** function present in
      `supabase/functions/` (profiles, social, ratings, items, media, _smoke,
      and feed/engagement once they exist) boots its worker with **no
      `Module not found` / `InvalidWorkerCreation`** error.
- [ ] EB5 — `check:vendor-sync` exits 0 when `_shared` matches `packages/*/src`
      and **non-zero when they diverge** (drift guard verified in both
      directions).
- [ ] EB6 — `pnpm --filter supabase run typecheck` still passes — vendored
      `_shared` does not break `supabase/functions/tsconfig.json`.
- [ ] EB7 — Repo-wide `pnpm run typecheck`, `pnpm run lint`, and
      `pnpm run format:check` all pass (vendored files handled via ignore/config;
      no regression).
- [ ] EB8 — No edge-function handler logic changed: the diff is limited to the
      import map, `supabase/functions/_shared/`, `supabase/package.json` scripts,
      the boot-smoke script, and tsconfig/lint/prettier ignore config.
