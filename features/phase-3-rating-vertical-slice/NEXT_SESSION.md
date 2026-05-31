---
feature: phase-3-rating-vertical-slice
turn: 3
status: done
last_run_at: 2026-05-29T02:40:00Z
---

# NEXT_SESSION: phase-3-rating-vertical-slice

## What Was Done This Iteration

Turn 3 — PLAN Steps 13–14 (the edge functions + env), then the formal gate:

- **`items` edge function** (`supabase/functions/items/`): typechecked
  `types.ts` (ports) + `handlers.ts` (search / get / import-external /
  create-custom), tsc-excluded Deno glue `index.ts` (router) + `runtime.ts`
  (supabase-js + allowlisted provider fetch + Spotify client-credentials +
  Google Places per-invocation quota). → P3c, P3d.
- **`ratings` edge function** (`supabase/functions/ratings/`): typechecked
  `types.ts` + `handlers.ts` (create / patch / delete — owner-only 403 guards,
  ownership-checked 0–6 gallery attach, tag apply, `emitRatingCreated`), Deno
  glue `index.ts` + `runtime.ts`. Activity-event + stats writes are the DB
  trigger's job, not the handler's. → P3e, P3f, P3i, P3j.
- Wired `deno.json` import map (+ `@legible/providers`, `@legible/analytics`),
  `functions/tsconfig.json` excludes (the 4 new glue files), and the two new
  deps in `supabase/package.json`. → P3p.
- `.env.example`: added server-only `TMDB_API_KEY` / `GOOGLE_PLACES_API_KEY` /
  `SPOTIFY_CLIENT_ID` / `SPOTIFY_CLIENT_SECRET` (empty).
- **Post-review hardening** (from the diff-review findings): escaped + quoted the
  `searchItems` PostgREST `.or()` value (injection guard); added a
  provider/category compatibility check to `import-external` (400 on mismatch);
  documented in PLAN Step 8 why the new request DTOs are intentionally excluded
  from `equals.test.ts`.

All Phase 3 changes are within the PLAN Allowed Files table.

## Acceptance Progress

All 18 items verified. Mapping to project D1–D7 + partial O3.

- [x] P3a — Minimal local item search matches by title and subtitle (trigram). [D1]
- [x] P3b — `@legible/providers` normalizes TMDB/Books/Places/Spotify fixtures. [D2]
- [x] P3c — `import-external` upserts on `(source, source_id)`, providers allowlisted (SSRF guard). [D2]
- [x] P3d — `create-custom` makes a `user_created` item in any category. [D3]
- [x] P3e — `POST /ratings` creates a half-step rating with optional review/tags/visibility/experiencedAt. [D4]
- [x] P3f — 0–6 gallery photos attach via Phase 2 (ownership-403; > 6 rejected). [D4]
- [x] P3g — Re-rate upserts one row; `rating_count` unchanged, `rating_avg` recomputed. [D5]
- [x] P3h — Exactly one `activity_events` row per new rating (rated/reviewed); updated on re-rate; removed on delete. [D6]
- [x] P3i — `POST /ratings` rejects the D7 invalids with no side effects. [D7]
- [x] P3j — `PATCH`/`DELETE /ratings/:id` owner-only (403); re-runs event + stats. [D4, D5, D6]
- [x] P3k — Rating tags create `rating_tags`, de-dup, reuse `tags`. [D4]
- [x] P3l — `item_stats`/`user_stats` recompute across create → re-rate → delete. [D5]
- [x] P3m — Create handler emits `rating_created` once with structured props via injected captor. [O3 partial]
- [x] P3n — Baseline RLS: non-owner can read public, not private/friends ratings + events. [M2 baseline]
- [x] P3o — DTOs (`CreateRating`/`UpdateRating`/`ImportExternal`/`CreateCustom`/`ItemSearchResult`) accept valid, reject invalid. [D4, D7]
- [x] P3p — Supabase edge-function workspace typechecks with the new functions + packages, no `any`. [A4]
- [x] P3q — Repo-wide install/list/lint/typecheck/prettier/test all exit 0. [A1, A5]
- [x] P3r — `db:reset` clean + `db:assert-ratings` confirms search index, unique constraint, events, stats. [A3, D1, D5, D6]

**18 / 18 ticked.**

Manual (surfaced by `/handoff`, not auto-ticked): `M-provider-import` (live
provider import + dedupe + Places quota), `M-rate-e2e` (live authenticated
rate-with-photo round-trip), `M-supabase-services-up`.

## Verification Evidence

**`/handoff` re-run (final gate, 2026-05-29):** `VERIFIER VERDICT: PASS` — 14/14.
The first handoff verifier run hit a transient environment failure (Docker daemon
was down → the 3 SQL-backed commands could not reach the stack, 11/14); the stack
was restarted (`open -a Docker` + `supabase start`) and the verifier re-ran clean
14/14. Then `DIFF-REVIEW VERDICT: PASS` (full review, no actionable findings).

`verifier` subagent, full VERIFY.md suite against the live local stack —
**14 / 14 PASS** (`VERIFIER VERDICT: PASS`):

```text
pnpm install --frozen-lockfile          PASS  Lockfile up to date
pnpm -r list --depth -1                 PASS  11 workspaces incl. @legible/analytics + @legible/providers
pnpm run lint                           PASS  eslint clean across workspaces
pnpm run typecheck                      PASS  tsc --noEmit clean incl. supabase functions
pnpm exec prettier --check .            PASS  All matched files use Prettier code style
pnpm run test                           PASS  analytics 3 / media 26 / providers 13 / validators 47 / mobile 3
pnpm --filter @legible/providers test   PASS  13 passed (4 files)
pnpm --filter @legible/analytics test   PASS  3 passed (1 file)
pnpm --filter @legible/validators test  PASS  47 passed (2 files)
pnpm --filter @legible/types typecheck  PASS
pnpm --filter supabase typecheck        PASS  tsc -p functions/tsconfig.json
pnpm --filter supabase db:reset         PASS  migrations 0001–0019 applied + seed.sql
pnpm --filter supabase db:assert-ratings PASS  db-assert-ratings OK (P3a + P3r)
pnpm --filter supabase test:ratings-rls  PASS  test-ratings-rls OK (P3a/P3f/P3g/P3h/P3k/P3l/P3n); ROLLBACK
```

Post-review edits (handlers.ts guard, runtime.ts escape, PLAN doc) were
re-verified inline after the verifier run: `pnpm --filter supabase run typecheck`
PASS and `pnpm exec prettier --check .` clean — no required command is affected.

## Diff Review Evidence

`diff-reviewer` subagent — full review `DIFF-REVIEW VERDICT: PASS` with three
non-blocking findings (1 MEDIUM, 2 LOW). All three were addressed and a focused
re-review of the changed files returned `DIFF-REVIEW VERDICT: PASS`:

```text
1. MEDIUM — PostgREST .or() injection in items/runtime.ts searchItems
   → FIXED: user query backslash-escaped (" and \) + double-quoted before
     interpolation; commas/parens/operators now treated as a literal pattern.
2. LOW — import-external didn't validate category matches provider
   → FIXED: PROVIDER_CATEGORIES map + providerSupportsCategory guard → 400 on mismatch.
3. LOW — equals.test.ts lacked request-DTO equivalence rows
   → DOCUMENTED in PLAN Step 8 (intentional: Zod .optional() infers `| undefined`
     vs exactOptionalPropertyTypes; P3o is met via schemas.test.ts).
Re-review: "All three prior findings are resolved … No scope creep. No new
correctness or security issues introduced." PASS.
```

## Decisions Made This Iteration

- Edge ports consume the **parsed** (`z.infer`) input shape, not the
  `exactOptionalPropertyTypes` hand DTO — `items/types.ts` declares
  `CreateCustomItemInput` with explicit `| undefined` optionals so
  `parsed.data` is assignable (the typecheck failure that surfaced this).
- The `ratings` handler uses `noopCaptor` (no real PostHog until Phase 12);
  `rating_created` properties are locked for the Phase 12 sanity sweep.
- Google Places live calls are guarded by a per-invocation cap in
  `items/runtime.ts`; the full daily cap + spend alert is an operational
  follow-up (RISKS).

## Blockers / Open Questions

- None. The vertical is complete and gated. Two manual checks remain for
  `/handoff` to surface (not blockers): `M-provider-import` (needs real provider
  keys) and `M-rate-e2e` (live served-function round-trip).

## Next Paste-Prompt

Phase 3 is handed off and done. Next roadmap phase is **Phase 4 — accounts &
social graph** (depends on 1 + 3):

```text
/scope-feature features/phase-4-accounts-and-social-graph
```
