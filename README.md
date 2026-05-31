# Legible Life

A social taste ledger — mobile-first Expo + React Native + TypeScript app with a Supabase backend.

## Repo layout (Phase 1)

```
.
├── apps/
│   ├── mobile/        # Expo + React Native + Expo Router (Phase 1 shell)
│   └── web/           # placeholder workspace; full Next.js scaffold lands in Phase 11
├── packages/
│   ├── config/        # shared ESLint / Prettier / tsconfig base
│   ├── types/         # hand-authored TS types for Phase-1 DTOs
│   ├── validators/    # Zod schemas + Equals<A,B> compile-time equivalence tests
│   └── ui/            # theme tokens (cream / terracotta / charcoal palette)
├── supabase/          # migrations + seed + edge functions (Phase 1 onward)
├── project/           # project-level SPEC / ACCEPTANCE / VERIFY / RISKS
├── features/          # per-phase workflow docs (scope → plan → goal → handoff)
└── ROADMAP.md         # 12-phase plan
```

## Prerequisites

- Node 20 LTS (see `.nvmrc`)
- pnpm 10.x (see `packageManager` in `package.json`)
- Docker Desktop (for the local Supabase stack)
- `supabase` CLI (`brew install supabase/tap/supabase` on macOS)

## Phase 1 scripts

```bash
pnpm install --frozen-lockfile           # install workspace dependencies
pnpm run lint                            # ESLint repo-wide
pnpm run typecheck                       # tsc --noEmit repo-wide
pnpm run test                            # Vitest + Jest repo-wide
pnpm run format:check                    # Prettier check
pnpm --filter mobile run ios             # boot iOS simulator (macOS only)
pnpm --filter supabase run db:reset      # apply migrations + seed against local stack
pnpm --filter supabase run db:assert-schema   # SQL assertions: tables, indexes, RLS, forward-compat columns
pnpm --filter supabase run db:assert-seed     # SQL assertions: seed thresholds
```

Sentry + PostHog SDK install lands in Phase 12 (rescoped 2026-05-28).

See `features/phase-1-technical-foundation/VERIFY.md` for the full verification table.
