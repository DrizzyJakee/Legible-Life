# KNOWN_GOTCHAS

Pitfalls discovered during implementation that future sessions would otherwise rediscover the hard way. `/handoff` adds entries.

Format per entry:

```
### <short title>
- **Where:** `<file:line>` or `<area>`
- **What:** <the surprise>
- **Why:** <root cause if known>
- **Workaround:** <what to do instead>
```

---

### RN gesture `locationX` is relative to the touched child, not the responder row — use absolute `pageX` for drag-on-a-row UIs
- **Where:** `apps/mobile/src/ui/StarRating.tsx` (the drag input); discovered in `rating-precise-entry` (user: "a slow drag maxes in the 3s; needs a quick swipe to reach 5").
- **What:** A horizontal "drag across a row of N items to pick a value" widget computed `value = ratingFromX(evt.nativeEvent.locationX, rowWidth)`. `nativeEvent.locationX` on responder grant/move is reported **relative to the specific child glyph under the finger (the touch target)**, not the responder row — so as the finger crosses items, `localX` resets to a small per-glyph value and the mapped value undershoots / jitters; a quick flick happens to land right while a slow drag stalls low.
- **Why:** In RN's gesture-responder system, touch coordinates are relative to the event target node. With interactive/host children inside the responder, the target is a descendant, so `locationX` is in that descendant's coordinate space — not the row's.
- **Workaround:** Use **absolute** `evt.nativeEvent.pageX` minus the row's window-left: cache the left via `viewRef.current.measureInWindow((x)=>{leftRef.current=x})` on `onLayout` **and** re-measure on `onResponderGrant` (handles a bottom-sheet/scroll reposition), then `localX = pageX - leftRef.current`. `pageX` is absolute regardless of which child is the target, so the math is unambiguous. **Guard `measureInWindow` with `typeof node.measureInWindow === 'function'`** — it is a native method **absent under jest/RNTL** (not in the RN jest preset), so unit tests drive `pageX` with `leftRef` 0; keep the x→value mapping in a pure exported helper so it's testable without a native gesture. (Alternative partial fix — `pointerEvents="none"` on the inner rows to make the responder the target — is less robust than absolute coordinates.)

### `mobile` Jest suite is flaky on its own (`search.test.tsx`) but stable in the aggregate `pnpm run test`
- **Where:** `apps/mobile/src/__tests__/search.test.tsx:127` — `expect(mockedSearchTop).toHaveBeenCalledWith('tok','dune')` inside a `waitFor`.
- **What:** During the `signup-identity-onboarding` handoff, `pnpm --filter mobile run test` (VERIFY cmd 7) failed **once** ("Number of calls: 0") then passed clean on an immediate re-run (16 suites / 128). The same suite passed in `pnpm run test` (cmd 5) in the same handoff. Not a regression — and unrelated to signup-identity (this is search/feed territory).
- **Why:** A timing-sensitive `waitFor` assertion on a debounced search call; under load the mocked call hasn't landed before the first poll. Order/parallelism in the isolated `--filter mobile` run makes it more likely to lose the race than the aggregate run.
- **Workaround:** Treat a lone `search.test.tsx` `waitFor` failure as flaky — re-run `pnpm --filter mobile run test` once before concluding a real failure; trust the aggregate `pnpm run test` result. Durable fix (future): assert the call inside the same `waitFor` that already awaits the rendered results, or bump the debounce flush, rather than a bare `toHaveBeenCalledWith`.

### A concurrent session editing the same feature makes `/handoff` race itself (and commingles the no-commit worktree)
- **Where:** `features/ui-ux-design-refresh` handoff (2026-05-31) — driven from one session while a separate (Codex) session was actively developing the same feature.
- **What:** The handoff took **3 attempts**. Each `verifier`/`diff-reviewer` pass found *new* in-flight work: review #1 BLOCK (U24 ticked but not implemented), #2 BLOCK (`format:check` failing on a file the other session was mid-editing + a brand-new unplanned "Create Hub" flow), #3 PASS only after the churn settled. Because the repo has **no commits**, `git diff` shows ALL features' uncommitted work at once, so the diff-reviewer must be explicitly told which paths belong to other (already-handed-off) features or it flags them as scope creep.
- **Why:** Two agents editing one feature's files (+ its `NEXT_SESSION.md`/`PLAN.md`/`ACCEPTANCE.md`) means the handoff gates run against a moving target; and the single-pointer `CURRENT.md` + commit-less worktree can't isolate one feature's diff.
- **Workaround:** Do **not** run a `/handoff` (or a second `/goal` loop) on a feature another session is live-editing — wait for it to reach a **stable, quiesced checkpoint** (verify by re-running the failing gate and confirming the same/clean result + a static `NEXT_SESSION` turn). Brief the `diff-reviewer` with an explicit IN-SCOPE / OUT-OF-SCOPE file list when the worktree is commingled. Surface the collision to the human to coordinate rather than retrying into the race. Fix transient gate failures (e.g., a `format:check` print-width on a long line — `prettier --write` the file) only once edits have settled. Lesson reinforced: a **ticked acceptance item must match the implementation** — reconcile the doc or the code before handoff, and **document unplanned-but-kept scope** (here, the Create Hub → a new acceptance item U25 + a PLAN Allowed-Files/Step entry) rather than letting it ride as creep.

### Seeded `auth.users` with NULL token columns → GoTrue 500 "Database error querying schema" on every email/password sign-in
- **Where:** `supabase/seed.sql` §1 (the `insert into auth.users (...)` rows); surfaces at `POST /auth/v1/token?grant_type=password`. Discovered during the `continuous-rating-scale` handoff (the verifier's `db:reset` re-seeded and exposed it).
- **What:** Email/password sign-in returns HTTP 500 `{"error_code":"unexpected_failure","msg":"Database error querying schema"}`. The real error (in the `supabase_auth_legible-life` container logs) is `error finding user: sql: Scan error on column index 3, name "confirmation_token": converting NULL to string is unsupported`. GoTrue v2.188's user model scans `confirmation_token` / `recovery_token` / `email_change*` / `phone_change*` / `reauthentication_token` as non-nullable Go strings; the seed omits them so they default to NULL. Separately, the seed `encrypted_password` is a literal placeholder (`$2a$10$placeholder...`), not a real bcrypt hash — so even past the scan, password auth fails.
- **Why:** Postgres defaults the unset token columns to NULL; GoTrue can't scan NULL into `string`. The masked "Database error querying schema" message hides the real scan error (get it from the auth container logs, not Postgres logs — the failing query never reaches PG with a logged statement).
- **✅ RESOLVED 2026-05-31 (durable fix landed):** `supabase/seed.sql` now ends with a backfill `update auth.users set confirmation_token=coalesce(...,''), … reauthentication_token=coalesce(...,''), encrypted_password = extensions.crypt('legible-dev', extensions.gen_salt('bf')) where email like '%@legiblelife.dev';`. Every `db:reset` now produces sign-in-able dev users — **all `@legiblelife.dev` users log in with password `legible-dev`**. Note `crypt`/`gen_salt` are schema-qualified to `extensions.` (pgcrypto lives in the `extensions` schema; unqualified only resolves when `extensions` is on the search_path). Proven: fresh `db:reset` → `POST /auth/v1/token?grant_type=password` for jake → **HTTP 200 with access_token**.
- **Workaround (live, immediate — only needed for a DB seeded by an OLD seed.sql):** `update auth.users set confirmation_token=coalesce(confirmation_token,''), recovery_token=coalesce(recovery_token,''), email_change=coalesce(email_change,''), email_change_token_new=coalesce(email_change_token_new,''), email_change_token_current=coalesce(email_change_token_current,''), phone_change=coalesce(phone_change,''), phone_change_token=coalesce(phone_change_token,''), reauthentication_token=coalesce(reauthentication_token,'');` then `update auth.users set encrypted_password = crypt('<pw>', gen_salt('bf')) where email='<email>';`.
- **Meta-lesson:** running `pnpm --filter supabase run db:reset` (via the verifier sweep or a `/goal` SQL gate) **wipes + re-seeds the live local stack and restarts its containers** — if someone is actively using the app against that stack, it logs them out and reverts any live DB patches. Heads-up before running the SQL-backed VERIFY commands while the app is in use.

### Float-precision: a tenth-step "multiple" check must be tolerance-based, not exact equality
- **Where:** `packages/validators/src/rating.ts` `RatingValueSchema` (continuous-rating-scale); `apps/mobile/src/ui/StarRating.tsx` (`ratingFromX`, `fillPct`).
- **What:** Validating "value is a multiple of 0.1" with `Math.round(n*10) === n*10` **wrongly rejects** 0.3, 2.9, 4.7, … because tenths aren't representable in IEEE-754 (`4.7*10 === 47.00000000000001`). The old half-step rule `Math.round(n*2) === n*2` worked only because halves (denominator a power of 2) are binary-exact.
- **Why:** Multiplying a non-binary-exact decimal reintroduces representation error; `===` against the rounded integer then fails.
- **Workaround:** Use an absolute tolerance: `Math.abs(n*10 - Math.round(n*10)) < 1e-9`. Same class of bug bit the fill-percentage string (`(4.7/5)*100 === 94.00000000000001`) — fixed by `Number(((clamped/max)*100).toFixed(2))` before interpolating into a `%` width. Round at the boundary whenever a 0.1-step value crosses into an `===`/string comparison.

### Cross-function Deno imports resolve in the edge container (Phase 10)
- **Where:** `supabase/functions/{engagement,social,ratings,rankings}/runtime.ts` import `dispatchPushes` from `../notifications/runtime.ts`
- **What:** A worker importing a sibling function's runtime file boots fine — the Supabase edge container bind-mounts the **whole** `supabase/functions` dir, so `../notifications/runtime.ts` is inside the mount and resolves. Proven by `test:functions-boot` (all 11 workers boot).
- **Why:** Unlike the `@legible/*` → `_shared` vendoring (those live outside the per-function tree), sibling functions ARE in the mount. The importing files are tsc-excluded runtime glue, so tsc never sees the cross-import either.
- **Workaround:** Fine to share Deno-runtime helpers across functions via relative import — just keep the shared file tsc-excluded and re-run `test:functions-boot`. (Pure helpers still belong in a package → `_shared`.)

### `Bell` importing `SessionContext` pulls the Supabase client into provider-less tests (Phase 10)
- **Where:** `apps/mobile/jest.setup.ts`; `src/components/Bell.tsx` → `src/auth/SessionProvider` → `src/lib/supabase.ts`
- **What:** Once `Bell` imported `SessionContext`, the provider-less `tab-shell` + `notifications` RNTL suites failed at module load — `src/lib/supabase.ts` builds a real client at import: empty `EXPO_PUBLIC_SUPABASE_URL` fails URL validation, and a valid URL then needs a WebSocket transport Node 20 lacks (`RealtimeClient`).
- **Why:** jest doesn't load `.env`, and the client is constructed at module top-level, so merely importing the module (even without mounting `SessionProvider`) runs `createClient`.
- **Workaround:** `jest.mock('./src/lib/supabase', …)` in `jest.setup.ts` stubs `supabase.auth` so `createClient` never runs; also `jest.mock('@react-native-async-storage/async-storage', …)` + the expo-notifications/expo-device mocks. `Bell` reads `useContext(SessionContext)` directly (null-safe) and only mounts the react-query badge child when a token exists, so the badge's hooks never run in the provider-less render.

### A `RETURNS TABLE (…)` output column shadows a same-named table column → "column reference is ambiguous"

- **Where:** `supabase/migrations/20260530000031_accolades_engine.sql` (`accolade_detail`).
- **What:** A `plpgsql` function declared `returns table (family text, level int, …)` failed at runtime with `column reference "family" is ambiguous` on `select * from accolades where family = p_family` — even though it parsed/created fine.
- **Why:** The `RETURNS TABLE` column names become OUT variables in scope inside the body. A bare `family` in a query then matches **both** the OUT variable and the `accolades.family` column → ambiguous. (Distinct from the `position` reserved-word case below — this is name shadowing, not a keyword.)
- **Workaround:** Qualify every table-column reference with a table alias (`from accolades a where a.family = p_family and a.level = 1`). A `db:reset` smoke of the function (not just migration apply) catches it.

### `exactOptionalPropertyTypes: true` rejects passing an explicit `undefined` to an optional JSX prop

- **Where:** `apps/mobile/src/components/ProfileIdentity.tsx` (the `AccoladesGrid onPressBadge` wiring).
- **What:** `<AccoladesGrid onPressBadge={isOwner ? fn : undefined} />` failed `tsc` (TS2375) because the prop is typed `onPressBadge?: (…) => void` and exactOptional means `?:` does **not** include `undefined`.
- **Why:** With `exactOptionalPropertyTypes`, an optional property may be **absent** but may not be present-and-`undefined`. RN's own props are typed `| undefined` so they tolerate it; a hand-typed `?:` prop does not.
- **Workaround:** Conditionally **spread** the prop instead of passing `undefined`: `{...(isOwner ? { onPressBadge: fn } : {})}`. (Same root cause as the Zod `.optional()` ↔ `Equals<>` gotcha below.)

### `consistent-type-imports` flags a schema imported as a value but used only in `z.infer<typeof X>`

- **Where:** `packages/validators/src/__tests__/accolade.test.ts`.
- **What:** ESLint `@typescript-eslint/consistent-type-imports` errored that `AccoladeMilestoneSchema` etc. "are only used as type" — they appeared solely inside `z.infer<typeof …>` parity markers, never in a runtime `.parse()`.
- **Why:** `typeof Schema` in a type position is a type-only use to the linter, but you **cannot** `import type` a schema you `typeof` (it's erased; `typeof` needs the value). The rule can't reconcile the two.
- **Workaround:** Give each such schema one runtime use (a `safeParse` assertion). Doubles as leaf-schema coverage. (The Phase-8 `profile.test.ts` avoided it because every schema there is also `.parse()`d at runtime.)

### `position` is reserved inside a `RETURNS TABLE (…)` column list

- **Where:** `supabase/migrations/20260530000030_profile_identity.sql` (`profile_top5`).
- **What:** `create function profile_top5(...) returns table (surface text, item_id uuid, position int, …)` failed with `syntax error at or near "position"` on `db:reset`, even though `position` works fine as a real table column (e.g. `ranking_items.position`).
- **Why:** In a `RETURNS TABLE` output-column list the parser treats `position` as the reserved `POSITION(... IN ...)` function token, not an identifier.
- **Workaround:** Rename the OUT column (used `slot`) — the runtime maps `slot` → the DTO's `position` — or double-quote it as `"position"`. Real table columns named `position` are unaffected.

### A Zod schema in a "leaf" validators module cannot embed a schema from an "upward" module (runtime import cycle)

- **Where:** `packages/validators/src/profile.ts` ↔ `ranking.ts`; resolved in `packages/validators/src/profile-view.ts`.
- **What:** Putting `ProfileViewSchema` (which needs `RankingSummarySchema` from `ranking.ts`) into `profile.ts` creates a cycle — `ranking.ts` already imports `PublicProfileSchema` from `profile.ts`. Because Zod `const` schemas are **evaluated at module load (not hoisted)**, whichever module evaluates first reads an undefined imported binding (TDZ) and throws at import time. It is NOT caught by `tsc` (types are fine) — only at runtime/test import.
- **Why:** `profile.ts` is deliberately a low-level leaf that `ranking.ts`/`search.ts`/`feed.ts` import *from*; importing back up inverts that.
- **Workaround:** Keep the leaf module leaf-only and put the composed schema in a new module that imports from both (`profile-view.ts`). The hand-written **type** can stay in the leaf (a type-only `import type` cycle is erased; `import/no-cycle` isn't configured).

### RNTL `getByText('Lists')` is ambiguous when a label is reused as both a stat and a tab

- **Where:** `apps/mobile/src/__tests__/profile.test.tsx` (the profile surface).
- **What:** "Lists" renders twice — once as a stats-row label (Ratings/Reviews/Lists/Followers) and once as a tab label (Top 5s/Lists/Activity/Accolades) — so `getByText('Lists')` throws "Found multiple elements."
- **Why:** Overlapping copy between two sections of the same screen.
- **Workaround:** Assert structural presence by `testID` (`profile-stat-Lists`, `profile-tab-lists`) and only `getByText` the unambiguous labels. General rule for RNTL on dense screens: prefer testIDs over text for elements whose copy may recur.

### A DB trigger that writes `created_list` collides with seed rows that insert them manually

- **Where:** `supabase/seed.sql` §7 + `supabase/migrations/20260530000028_rankings_rls_and_activity.sql` (`sync_ranking_activity`).
- **What:** Adding an `AFTER INSERT` trigger on `rankings` that creates a `created_list` `activity_events` row meant the seed's existing **manual** `created_list` inserts produced **two** events per seeded ranking (trigger + manual), breaking the one-event invariant.
- **Why:** The trigger fires on the seed's `insert into rankings`, before the later manual `activity_events` inserts run.
- **Workaround:** Remove the manual `created_list` inserts and let the trigger own them. Safe only because the manual rows' fixed ids were **unreferenced** (the seeded likes/comments/saves all join on *rating* events, not list events) — always grep for references before deleting fixed-id seed rows.

### Save-from-list attribution: a partial server-derive still trusts the client

- **Where:** `supabase/functions/engagement/runtime.ts` `createSave`.
- **What:** When deriving `source_user_id`/`source_activity_id` from a `sourceRankingId`, an early version only *overwrote* the client-supplied values inside the `if (canViewTarget...) { if (r && evt) {...} }` block. If the source ranking was **not viewable** (or missing), the inner block was skipped and the **client-forged** `source_user_id`/`source_activity_id` were written — and because the outer `if` matched, the `else if (sourceActivityId)` validation branch never ran. A caller could attach forged discovery-loop attribution pointing at a private event.
- **Why:** "Derive server-side" must mean *drop the client value first*, not *conditionally overwrite it*.
- **Workaround:** Reset `sourceUserId = null; sourceActivityId = null` unconditionally at the top of the branch, then assign only from a trusted server source. Here the derivation was moved into a SECURITY-DEFINER SQL function `list_save_source(viewer, ranking)` that returns `(NULL, NULL)` when `can_view_target` fails, with a psql proof of the negative path. (Caught by the completion-sweep diff-reviewer, not by any green gate — the runtime had no automated coverage until the SQL-function refactor.)

### `react-native-maps` is a native module — no JS impl in RNTL/jsdom

- **Where:** `apps/mobile/src/components/ListMap.tsx` + `apps/mobile/jest.setup.ts`.
- **What:** Importing `react-native-maps` in a screen makes any RNTL test that renders it fail (no native module under jest-expo); the Map surface also can't run in Expo Go (needs an EAS dev build).
- **Workaround:** Isolate the import to one component; mock `react-native-maps` in `jest.setup.ts` (MapView/Marker/Callout → Views that keep `testID` + `onPress`), so the List·Map gating + pin-tap routing are testable. Live render is the manual `M-map-device` check (blocker **B-eas-dev-build**).

### Expo Router: `lists/[id]/index.tsx` vs a `lists/[id].tsx` file

- **Where:** `apps/mobile/app/lists/[id]/index.tsx` + `lists/[id]/edit.tsx`, registered in `app/_layout.tsx`.
- **What:** You cannot have both a `lists/[id].tsx` file and a `lists/[id]/` folder (a segment is either a file or a directory). To put **detail** and **edit** under the same `[id]`, use `lists/[id]/index.tsx` (route `/lists/:id`) + `lists/[id]/edit.tsx`. The explicit `<Stack.Screen name="lists/[id]/index">` is only for options/title; Expo Router auto-discovers routes from the file tree (and the RNTL mock makes `Stack.Screen` a no-op, so screen-name typos don't fail tests).

### Expo Go iOS only supports the *current* SDK

- **Where:** `apps/mobile` dev workflow; encountered in Phase 1 `/handoff`.
- **What:** Running `pnpm --filter mobile run start` and scanning the QR with Expo Go on phone yielded "Either upgrade this project to SDK X.X.X, or launch it in an iOS simulator. It is not possible to install an older version of Expo Go for iOS devices, only the latest version is supported."
- **Why:** Apple's app review rules constrain Expo Go iOS to ship only the latest SDK; older SDKs work only in an iOS simulator (which can sideload an older Expo Go).
- **Workaround:** Keep `apps/mobile/package.json` `expo` on the latest stable SDK (~54 at Phase 1 cut). When Apple makes new SDKs available, bump promptly. Use `pnpm dlx expo@latest install --fix` to align every `expo-*` peer dep to the SDK-pinned version.

### Metro doesn't strip `.js` extensions like Jest's moduleNameMapper does

- **Where:** `apps/mobile/metro.config.js`; `packages/*/src/**` source.
- **What:** With `moduleResolution: "Bundler"` and source files like `import { tokens } from './tokens.js'`, tsc + Vitest + Jest (via `moduleNameMapper '^(\\.{1,2}/.*)\\.js$': '$1'`) all resolve correctly. Metro does NOT strip `.js`, so any workspace package imported into `apps/mobile` fails at bundle time with `Unable to resolve "./tokens.js"`.
- **Why:** Metro's default resolver treats `.js` literally. Jest's `moduleNameMapper` substitution doesn't apply to Metro.
- **Workaround:** Use **extensionless relative imports** in `packages/*/src/**` (e.g. `from './tokens'`). Bundler resolution makes the extension optional for tsc + Vitest; Metro auto-resolves to `.ts` / `.tsx`; Jest works either way. See DECISIONS.md "extensionless relative imports".

### Expo Router 6 doesn't auto-match `(group)/<route>` from `/`

- **Where:** `apps/mobile/app/index.tsx`.
- **What:** With `app/(tabs)/_layout.tsx` + `app/(tabs)/home.tsx` and no `app/index.tsx`, expo-router 6 lands the user on an "Unmatched Route — Page could not be found" screen for `exp://…/--/`.
- **Why:** expo-router 6 expects an explicit root route file even when a group has tab children.
- **Workaround:** Add `app/index.tsx` with `<Redirect href="/home" />` (or whichever tab is the default). Alternatively, name the default route file `app/(tabs)/index.tsx` directly. Keeping a named `home.tsx` for the test-stable label `'home'` requires the redirect approach.

### Expo CLI can leave `apps/mobile/.gitignore` with zero permissions

- **Where:** `apps/mobile/.gitignore` after a `pnpm --filter mobile run start` invocation.
- **What:** Subsequent `expo start` runs fail with `EACCES: permission denied, open '/Users/.../apps/mobile/.gitignore'`. The file exists but has `----------` permissions.
- **Why:** Expo's mergeGitIgnorePaths utility (in `@expo/cli`) opens the file for read-write and can leave it with broken perms if its first creation race-conditioned with something else (suspected umask interaction during first SDK install).
- **Workaround:** Commit a proper `apps/mobile/.gitignore` upfront so Expo CLI never needs to create it. See the committed file for the minimum content set.

### `supabase db psql` is not a real CLI subcommand

- **Where:** `supabase/package.json` scripts; encountered in Phase 1 turn 5.
- **What:** Tried `supabase db psql --local --file scripts/db-assert-schema.sql`; CLI returned `Unknown subcommand "psql" for "supabase db"`. The closest match (`supabase db query --local --file …`) works but changes the CLI's working directory to the parent of `supabase/`, making relative paths brittle.
- **Why:** The Supabase CLI restructured subcommands; what used to be `supabase db psql` is now `supabase db query`, and the working-directory behavior surprises script authors.
- **Workaround:** For SQL assertion scripts, use `docker exec -i supabase_db_<project_id> psql -U postgres -d postgres -v ON_ERROR_STOP=1 < scripts/<file>.sql`. Direct execution against the named Postgres container avoids the CLI's workdir quirks. The container name embeds the `project_id` from `supabase/config.toml` — if you rename `project_id`, update the scripts.

### pnpm 9 / pnpm 10 packageManager mismatch triggers interactive `node_modules` purge

- **Where:** Root `package.json` `packageManager` field; encountered in Phase 1 turn 1.
- **What:** Pinning `packageManager: "pnpm@9.x"` while the locally-installed pnpm is 10.x causes pnpm 10 to prompt `"The modules directories will be removed and reinstalled from scratch. Proceed?"` on every install, breaking non-interactive verifier runs.
- **Why:** pnpm 10 detects the declared-vs-installed mismatch and asks before purging.
- **Workaround:** Pin `packageManager` to match the actually-installed pnpm version (we chose `pnpm@10.33.0` for Phase 1). With Corepack enabled, the field forces the matching version; without Corepack, it's informational. Either way, matching prevents the prompt.

### tsx does not forward Node's `--env-file` flag

- **Where:** `apps/mobile` script wrappers that need `.env.local`.
- **What:** `tsx --env-file=../../.env.local scripts/foo.ts` does NOT load the env vars; tsx silently swallows the flag rather than passing it through to Node.
- **Why:** tsx wraps Node but doesn't proxy `--env-file` specifically.
- **Workaround:** Use `bash -c 'set -a; [ -f .env.local ] && . .env.local; set +a; tsx scripts/foo.ts'`. POSIX shell sourcing works on macOS bash 3.2 and modern bash. (Caveat: values with unquoted whitespace would break; quote them in `.env.local`.) (Phase 1 doesn't ship a script that needs this anymore — Sentry/PostHog smoke moved to Phase 12 — but the pattern is preserved for future use.)

### Testing RLS from psql requires switching off the superuser role

- **Where:** `supabase/scripts/test-media-rls.sql`; any future RLS regression test.
- **What:** Running `docker exec … psql -U postgres … < script.sql` connects as the `postgres` superuser, which **bypasses RLS** — so a naive `insert`/`update`/`delete` in the script tests nothing about policies. RLS policies only apply to non-`BYPASSRLS` roles with a JWT claim.
- **Why:** `auth.uid()` reads `current_setting('request.jwt.claims')::json->>'sub'`, and RLS is skipped for superusers.
- **Workaround:** Inside a `do $$` block, `perform set_config('role','authenticated', true); perform set_config('request.jwt.claims', '{"sub":"<uuid>"}', true);` then attempt the op, and `set_config('role','postgres', true)` to switch back (allowed because the *session* user is still the superuser). For an **expected-rejection** test, wrap the op in an inner `begin … exception when others then …` and assert via a flag (don't let the same handler swallow your own `raise`). For UPDATE/DELETE, RLS filters non-owner rows out silently → assert `GET DIAGNOSTICS row_count = 0`, not an exception. Pair every negative with an owner positive-control so a missing table GRANT can't masquerade as a passing RLS test.

### Edge-function imports: tsc (Bundler, extensionless) vs Deno `functions serve` (needs explicit resolution)

- **Where:** `supabase/functions/media/**`; `supabase/functions/tsconfig.json` + `deno.json`.
- **What:** The repo gates edge functions with `tsc -p functions/tsconfig.json` (moduleResolution `Bundler`, extensionless relative imports, workspace `@legible/*` resolved via node_modules). But the Deno runtime under `supabase functions serve` requires **explicit `.ts` extensions** on relative imports and resolves `@legible/*` only via the `deno.json` import map — and those package sources themselves use extensionless relative imports. So code that typechecks under tsc may not run under `functions serve` without a bundling/extension step.
- **Why:** tsc-Bundler and Deno have opposite relative-import rules; `allowImportingTsExtensions` is not enabled (so tsc-checked files can't use `.ts` either).
- **Workaround:** Split the function — keep pure logic + Web-API handlers in **tsc-checked** files (`handlers.ts`, `types.ts`) importing only `@legible/*` (import-map) + relative siblings; put Deno-only glue (`npm:@supabase/supabase-js`, image lib, `Deno.serve`) in files listed in the tsconfig `exclude` (`index.ts`, `runtime.ts`, `image.ts`). The automated gate covers the logic; the live path is the manual `M-media-e2e` check, which still needs the relative-import resolution sorted (bundle, or add per-file import-map entries) before `functions serve` works end-to-end. Tracked as B-storage-parity.

### Reordering rows under a `unique(…, position)` constraint needs two-phase or an RPC

- **Where:** `supabase/functions/media/runtime.ts` `reorderAttachments`; `media_attachments` has `unique(target_type, target_id, role, sort_order)`.
- **What:** A naive per-row loop that sets each attachment's `sort_order` to its new index collides with the unique constraint mid-reorder (you can't set A→2 while B still holds 2). It also isn't atomic across statements.
- **Why:** PostgREST/supabase-js issues one statement per row; the unique index is checked per statement.
- **Workaround:** Two-phase — first park all positions in a negative range (`-1-i`), then assign final `0..n-1`. This avoids the collision but is still multiple statements (not a single transaction). For true transactional atomicity, fold it into a Postgres function and call it via `.rpc(...)`. Phase 2 ships the two-phase version (runtime-only file, exercised by `M-media-e2e`); the RPC hardening is a documented follow-up.

### Request DTOs: Zod `.optional()` infers `| undefined`, which won't `Equals<>` an `exactOptionalPropertyTypes` hand type

- **Where:** `packages/validators/src/__tests__/equals.test.ts`; `supabase/functions/*/types.ts` (e.g. `items/types.ts` `CreateCustomItemInput`); encountered in Phase 3 (and silently in Phase 2's media request DTOs).
- **What:** A hand-authored DTO field `subtitle?: string` (under `exactOptionalPropertyTypes: true`) is **not** the same type as Zod's `z.string().optional()`, which infers `subtitle?: string | undefined`. So (1) adding request-DTO rows to `equals.test.ts` (`AssertTrue<Equals<HandType, z.infer<Schema>>>`) fails to compile, and (2) passing a `safeParse(...).data` value to a function/port typed with the hand DTO fails with `TS2379 … not assignable … Consider adding 'undefined'`.
- **Why:** `exactOptionalPropertyTypes` distinguishes "absent" from "present-but-undefined"; Zod optionals allow present-but-undefined.
- **Workaround:** Only **entity** types (DB row shapes, no Zod optionals) go in `equals.test.ts`; **request** DTOs are validated by accept/reject parsing in `schemas.test.ts` instead (documented in the relevant PLAN). For edge-function ports that receive `parsed.data`, declare the port's input type locally with explicit `| undefined` optionals (e.g. `CreateCustomItemInput` in `items/types.ts`) rather than reusing the `@legible/types` hand DTO.

### `array_agg(attname)` is `name[]`, not `text[]` — cast before comparing constraint column sets

- **Where:** `supabase/scripts/db-assert-ratings.sql` (asserting the `ratings` unique `(user_id, item_id)` constraint); any `pg_constraint`/`pg_attribute` introspection.
- **What:** `select array_agg(a.attname order by a.attname) … = array['item_id','user_id']` raises `operator does not exist: name[] = text[]` because `pg_attribute.attname` is type `name`.
- **Why:** `name` and `text` are distinct types with no implicit `=` operator for their array forms.
- **Workaround:** Cast in the aggregate: `array_agg(a.attname::text order by a.attname::text) = array['item_id','user_id']`.

### PostgREST `.or()` interpolates user input as filter syntax — quote + escape it

- **Where:** `supabase/functions/items/runtime.ts` `searchItems`; any supabase-js `.or()` built from user input. Phase 6's full `/search` will hit this again.
- **What:** Building `.or(\`title.ilike.%${q}%,subtitle.ilike.%${q}%\`)` lets a query containing `,`, `(`, `)`, or `.` break out of the intended `ilike` predicates into arbitrary PostgREST filter syntax (injection). Caught by the `/goal` diff-reviewer as MEDIUM.
- **Why:** `.or()` parses its argument as the PostgREST filter DSL; raw interpolation is unescaped.
- **Workaround:** Wrap the value in double quotes and backslash-escape embedded `"`/`\` so reserved chars are treated as a literal pattern: `const escaped = q.replace(/[\\"]/g, c => \`\\${c}\`); const pattern = \`"%${escaped}%"\`;` then interpolate `pattern`. (Better still: `.ilike()` per column, or a Postgres RPC.)

### The local Supabase stack can go down between sessions; SQL-backed verifier commands then fail

- **Where:** `/handoff` (and any) verifier run of `db:reset` / `db:assert-*` / `test:*-rls`; encountered in Phase 3 `/handoff`.
- **What:** These commands `docker exec`/`supabase` against `supabase_db_<project>`. If the Docker daemon was quit (or the machine slept) since the last `/goal` turn, they fail with `Cannot connect to the Docker daemon …` even though the code is unchanged and passed earlier — making a clean feature look like a verification failure.
- **Why:** Docker Desktop's daemon isn't persistent across logout/quit; the prerequisite is the manual `M-supabase-services-up`.
- **Workaround:** Before SQL-backed verification, ensure the stack is up: `open -a Docker` (macOS), wait for `docker info` to succeed (a background `until docker info; do sleep 2; done` loop — foreground `sleep` is blocked in the Bash tool), then `pnpm --filter @legible/supabase exec supabase start`. Re-run the verifier. This is environment setup, not a code change, so it's allowed during `/handoff`.

### Expo Router `typedRoutes: true` + bare `tsc` rejects new-route `href` literals (stale `.expo/types/router.d.ts`)

- **Where:** `apps/mobile/app.json` (`experiments.typedRoutes`), `apps/mobile/.expo/types/router.d.ts`; any `<Redirect href>` / `<Link href>` / `router.replace(...)` to a route added this phase. Encountered in Phase 4.
- **What:** With typed routes on, `href` is a strict union generated from the app/ tree into `.expo/types/router.d.ts`. That file is **gitignored and only regenerated by `expo start`/build**, so under a bare `pnpm --filter mobile run typecheck` it is stale — referencing a newly-added route (e.g. `/(auth)/sign-in`, `/edit-profile`) as a typed `href` fails `tsc` (`'/(auth)/sign-in'` not assignable to `Href`). There is no clean one-shot route-typegen CLI.
- **Why:** Route types are a Metro/CLI codegen artifact; `tsc` consumes whatever was last generated.
- **Workaround:** Route all navigation through one bridge — `src/routes.ts` exports a `ROUTES` map + `toHref(route): Href` whose body is a single `route as unknown as Href`. Code stays typed against the `AppRoute` union; only the bridge casts (a safe widening once the route map regenerates). Don't hand-edit the gitignored generated file; don't scatter `as` casts.

### jest-expo hangs after tests unless you `--forceExit` (React Query gc-timer / unresolved mock promises are open handles)

- **Where:** `apps/mobile/jest.config.js` + `package.json` `test` script; any RNTL test that mounts a `QueryClient` or mocks a fetch with a never-resolving promise. Encountered in Phase 4.
- **What:** Tests pass, print the summary, then jest does not exit — the command blocks (and a `| tail` pipe never gets EOF). Caused by (a) React Query's background gc-timer (default `gcTime` ~5 min) holding a live timer, and (b) a `jest.fn(() => new Promise(() => {}))` mock that never settles, keeping a query pending.
- **Why:** jest waits for the event loop to drain; both leave an open handle.
- **Workaround:** Add `--forceExit` to the mobile `test` script (`jest --passWithNoTests --forceExit`) — it fires only **after** all tests finish, so results are unaffected, and guarantees the VERIFY command terminates. Also resolve query mocks (`Promise.resolve(data)`, not `new Promise(()=>{})`), use `new QueryClient({ defaultOptions: { queries: { retry: false } } })`, and `await waitFor(...)` so post-resolve state updates are wrapped in `act()`.

### React Native `<Modal visible={false}>` still renders its children in the RNTL renderer

- **Where:** `apps/mobile/src/components/ConfirmDialog.tsx`; any controlled-Modal asserted on with `queryByTestId`.
- **What:** A `<Modal visible={visible}>` wrapper renders its children in the jest/RNTL renderer **even when `visible={false}`**, so `queryByTestId('confirm-dialog')` is truthy before the dialog is opened — breaking "not shown yet" assertions.
- **Why:** RN's Modal `visible` controls native presentation, not React subtree mounting; the test renderer mounts children regardless.
- **Workaround:** Early-return `null` when not visible (`if (!visible) return null;`) in addition to the `Modal` `visible` prop. Makes hidden-vs-shown deterministically testable and avoids mounting an invisible subtree.

### A `handle_new_user` trigger on `auth.users` collides with seed.sql + the RLS test scripts

- **Where:** considered for Phase-4 profile-creation; **rejected** in favor of server-side creation.
- **What:** The canonical Supabase pattern auto-inserts a `profiles` row via an `after insert on auth.users` trigger. But `seed.sql` and the Phase 2/3 RLS test scripts (`test-ratings-rls.sql`, `test-media-rls.sql`) do `insert into auth.users …; insert into profiles …` directly — with the trigger, the explicit profile insert hits a duplicate-PK and `db:reset` / those tests break.
- **Why:** The trigger fires first and creates the row the script then re-inserts; the scripts have no `on conflict` clause and are out of a later phase's scope to edit.
- **Workaround:** Create the `profiles` row **server-side** (Phase 4: `PATCH /me/profile` upserts by `auth.uid()` on first completion). A future phase wanting the trigger must also convert seed.sql + every direct-profile-insert test script to upserts in the same change. See DECISIONS "Friend-aware visibility … profile rows created server-side".

### A table created in an early migration can ship with RLS never enabled — check before relying on it

- **Where:** Phase 5 discovered `reactions` (created in migration `0010`) had **no RLS enabled and no policy** — baseline RLS (`0014`) covered `ratings`/`rankings`/`activity_events`/`comments`/`saves`/`media_*` but silently skipped `reactions`. `comments` was also left world-readable (`comments_select_all`).
- **What:** A table with RLS disabled is readable/writable by any role the GRANTs allow — an invisible privacy hole that no typecheck or app test catches.
- **Why:** "the table exists" ≠ "the table is access-controlled"; easy to assume baseline RLS covered everything.
- **Workaround:** Phase 5 `0023` enables RLS on `reactions` + a `can_view_target` SELECT and rewrites `comments` SELECT. When a phase first *reads across users* from a table, **assert RLS is enabled** in that phase's `db:assert-*` script (`select relrowsecurity from pg_class where relname=…`), as `db-assert-feed.sql` now does. New tables: enable RLS + add the policy in the same migration that creates them.

### A `(created_at, id)` keyset cannot paginate a score-ordered feed (FYP)

- **Where:** Phase 5 `feed_fyp` orders by `total desc` (the §11 score); the opaque feed cursor encodes `(created_at, id)`.
- **What:** A recency keyset filter (`(created_at,id) < cursor`) only delimits a result set that is itself ordered by `(created_at, id)`. Applied to a score-ordered set it produces duplicates/skips across pages.
- **Why:** the cursor's ordering must match the query's ORDER BY.
- **Workaround:** FYP is a **single scored window** in MVP — the `feed` handler returns `nextCursor: null` for `tab === 'fyp'` (Friends/Following keep the keyset). A future scored-pagination feature needs a score-inclusive cursor, not the recency keyset.

### RNTL mobile-testing pitfalls (safe-area provider, `mock`-prefixed factory vars, split text nodes)

- **Where:** Phase 5 feed/post-detail/compose RNTL suites (also retro-fixed Phase 4 suites).
- **What & workaround:**
  - `react-native-safe-area-context` v5 `useSafeAreaInsets()` **throws** "No safe area value available" with no provider — register the library's jest mock in `jest.setup.ts` (`jest.mock('react-native-safe-area-context', () => require('react-native-safe-area-context/jest/mock').default)`). This was silently failing every screen that uses `ScreenContainer` (incl. Phase 4's profile/friends/block-mute suites).
  - `jest.mock(...)` factories may only reference out-of-scope variables whose names start with `mock` (babel-plugin-jest-hoist) — name spies `mockPush`, not `pushSpy`.
  - `getByText('★ 4.5')` fails when JSX renders `★ {value}` (or emoji+count, or author+body in one `<Text>`) as **separate** text nodes — use a single template-literal string (`{`★ ${v}`}`) or split into distinct `<Text>` nodes so each node's text matches exactly.

### Save-attribution `source_user_id` must be derived server-side, not trusted from the client (open follow-up)

- **Where:** Phase 5 `supabase/functions/engagement/runtime.ts` `createSave` (`B-save-attribution-server-derive`).
- **What:** `createSave` validates that the saver `can_view` the `source_activity_id` but then persists the **client-supplied** `source_user_id` verbatim, so a client can write a forged attribution (and emit `save_from_friend_activity` with a forged source). RISKS.md commits to deriving `source_user_id` server-side.
- **Why:** the viewability half of the invariant was enforced; the derive-server-side half was missed (caught by the handoff diff-reviewer; non-blocking — integrity, not a leak).
- **Workaround / fix:** after the `can_view_target` check, set `source_user_id = target_owner('activity_event', sourceActivityId)` (ignore any client value); drop the source pair if the actor can't be resolved. Add a forged-attribution `test-feed-rls` case. Fast-follow / Phase 11 RLS-safety audit.

### Edge-function `@legible/*` imports — RESOLVED by vendoring into `_shared` (supersedes the "tsc vs Deno serve" gotcha above / B-storage-parity)

- **Where:** `supabase/functions/_shared/**`, `supabase/functions/deno.json`, `supabase/scripts/vendor-shared.mjs`. Resolves the earlier "Edge-function imports: tsc (Bundler, extensionless) vs Deno `functions serve`" entry.
- **What:** Served edge workers 503'd on boot (`Module not found` / `InvalidWorkerCreation`) because `deno.json` mapped `@legible/*` to `../../packages/*/src` — outside the only directory the edge-runtime container bind-mounts (`supabase/functions`). The functions' own `handlers.ts` also imported `./types` extensionless, which Deno's boot graph rejects.
- **Why:** the container mounts only `supabase/functions`; the import map (and the handlers' relative imports) escaped it / lacked `.ts`.
- **Workaround / fix:** vendor `packages/{types,validators,analytics,providers,media}/src` into `supabase/functions/_shared/` via `pnpm --filter supabase run vendor:shared` (it rewrites extensionless relative imports to `.ts`), point the import map at `./_shared/*` (+ `zod` → `npm:zod@<pin>`), add `.ts` to any intra-function relative import, and keep `_shared` in sync with `check:vendor-sync`. Exclude `_shared` from `functions/tsconfig.json` + `.prettierignore`. Re-run `vendor:shared` after changing any vendored package. See DECISIONS "Edge functions consume shared packages via vendored `_shared`".

### Supabase doesn't serve `_`/`.`-prefixed function dirs; prove boot *positively*, not by absence-of-error

- **Where:** `supabase/functions/_smoke`; `supabase/scripts/functions-boot-smoke.sh`.
- **What:** `supabase functions serve` does NOT serve directories whose names start with `_` or `.` (the same rule that hides `_shared`). The Phase-1 `_smoke` stub is underscore-prefixed, so it is never served — `GET /functions/v1/_smoke` returns 404 (function-not-found), not a booted worker. A boot check that only asserts "no 503 / no boot-error" **false-passes** it.
- **Why:** the CLI's function discovery skips `_`/`.`-prefixed entries (reserved for shared code/stubs).
- **Workaround:** skip `_`/`.`-prefixed dirs, and assert boot **positively** — require the runtime's per-function `serving the request with supabase/functions/<name>` log line (fail closed if absent). A function that must actually deploy cannot be `_`-prefixed (rename `_smoke` → `smoke` if it ever should serve).

### The local edge-runtime container can exit 137 when the host sleeps; the rest of the stack survives → 503 on every function

- **Where:** `supabase_edge_runtime_<project>` container; any `/functions/v1/*` call. This is the `M-supabase-services-up` precondition for `test:functions-boot`.
- **What:** After the Mac sleeps (or under Docker memory pressure) the edge-runtime container can exit **137** (SIGKILL) while db/kong/etc. stay up. Every served-function call then 503s ("upstream") even though code is unchanged — looks like a regression.
- **Why:** 137 = 128 + SIGKILL (OOM / forced kill); the CLI does not auto-restart just that one container.
- **Workaround:** `supabase stop && supabase start` (recreates the edge runtime correctly). Do **NOT** `docker start` the dead container alone — the CLI injects/mounts the functions when *it* boots the runtime, so a bare `docker start` revives a hollow container with no functions (every call 404s). Encountered first during the device-debugging that led to `edge-function-package-bundling`.

### `search_*` SQL functions scan the whole table — relevance psql tests must use unique tokens

- **Where:** `supabase/scripts/test-search-relevance.sql`; the Phase-6 `search_people` / `search_lists` / `search_titles` / `search_places` functions (`20260529000027_search_functions.sql`).
- **What:** A relevance test that asserted an **absolute count** (`= 1` local Titles hits for a 'severance' term) FAILED with `got 2` — a *seeded* item also matched the term. The search functions have no fixture scoping; they query the entire `items` / `rankings` / `profiles` tables (the 40 seeded rows **plus** the test's own `BEGIN…ROLLBACK` fixtures).
- **Why:** The test fixtures are inserted into the same transaction as the seed data, and `search_titles(q)` returns every row that matches — seed + fixtures.
- **Workaround:** Make relevance fixtures use **unique nonsense tokens** (`zbloopindorf` / `qrunktown` / `vsplorptacos`) that can't ts- or trigram-match any seeded row, and assert **specific fixture IDs** (`where id = …`) or a **sparse range** (`>= 1 and < 5`), never an absolute total over the table. (The visibility test `test-search-rls.sql` was already robust — it checks specific fixture IDs, not totals.) Separately: a generated `tsvector` column needs the **IMMUTABLE explicit-config** form `to_tsvector('simple', …)` (the 1-arg `to_tsvector(text)` is only STABLE and is rejected in a `GENERATED` column).
