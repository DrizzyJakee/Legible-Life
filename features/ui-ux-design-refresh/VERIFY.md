# VERIFY: ui-ux-design-refresh

Every automated command in the table below is parsed by the `verifier` subagent. A feature is verified only when every required automated command exits 0.

This is a **presentation-only** feature, so the automated gates prove (a) the repo still compiles/lints/formats, (b) every existing RNTL behavioral suite stays green (no regression in `testID`s or interactions), (c) the new tokens/primitives/screens have render + behavior tests, and (d) the consistency guard holds (no emoji-glyph icons / hardcoded hex left behind). **Visual fidelity to the mockups is inherently a manual check** — see `M-visual-review`. No Supabase/Docker gates are needed: nothing under `supabase/**` changes and `@legible/ui` is **not** vendored into `supabase/functions/_shared`.

Two commands are **new, authored in `/goal`** following the established scope-names-it / goal-implements-it pattern (cf. `db:assert-*`, `test:*-rls`, `test:functions-boot`): `@legible/ui run test` (a vitest token-shape test) and `mobile run check:design-tokens` (a grep guard). Both are concrete named commands, not placeholders.

## Automated Commands

| Command | Purpose | Required | Last result |
| --- | --- | --- | --- |
| `pnpm install --frozen-lockfile` | Workspace installs from the committed lockfile after the one new font dep (`@expo-google-fonts/inter`) is added. Proves U2 dep resolves. | yes | PASS 2026-05-31 (`CI=true` rerun after sandbox DNS/TTY issue) |
| `pnpm -r list` | All workspaces resolve. | yes | PASS 2026-05-31 (92 packages / 11 projects) |
| `pnpm run lint` | ESLint clean repo-wide over the expanded tokens, new primitives, and re-skinned screens. | yes | PASS 2026-05-31 |
| `pnpm run typecheck` | Strict TS passes repo-wide; new primitives + `IconName` union + token additions are fully typed, no `any`. Proves U1–U5 type-soundness. | yes | PASS 2026-05-31 |
| `pnpm run format:check` | Prettier clean repo-wide. | yes | PASS 2026-05-31 |
| `pnpm run test` | Full workspace test run is green (aggregate). | yes | PASS 2026-05-31 (mobile 16 suites / 104 tests) |
| `pnpm --filter @legible/ui run test` | Token-shape unit test: new semantic groups present and every pre-existing token key unchanged (U1). | yes | PASS 2026-05-31 (6/6) |
| `pnpm --filter mobile run test` | RNTL: new primitive/`Icon`/`Logo`/`ScoreBadge`/`StarRating`/`TabBar`+FAB/`Button`/`TextField` tests + landing/auth + Google-inert (U3–U7, U17–U19) **and** every existing prior-phase suite still green — `tab-shell`, `feed`, `post-detail`, `search`, `profile`, `notifications`, `lists`, `accolades`, `auth-routing`, `siwa`, `friends`, `block-mute`, `compose`, `settings`, `push` (U8–U16, U20, U23). | yes | PASS 2026-05-31 (16 suites / 104 tests) |
| `pnpm --filter mobile run check:design-tokens` | Grep guard: no emoji icon glyphs and no hardcoded hex color literals remain in `apps/mobile/app` + `apps/mobile/src`; iconography goes through `Icon`, color/spacing/type through `@legible/ui` (U21). | yes | PASS 2026-05-31 |

Rules for this table:

- Each command is concrete and runnable once `/goal` lands the two new scripts/entries (`@legible/ui` test + `mobile` `check:design-tokens`).
- No angle-bracket package names, placeholder test paths, or placeholder smoke checks (R8).
- The `mobile run test` row's existing-suite list is the regression contract: a re-skin that drops or breaks any listed suite fails verification.

## Manual Checks

Not parsed by the verifier; `/handoff` must surface these. Visual fidelity is the part automation cannot assert.

- **M-visual-review** — on the iOS simulator (`pnpm --filter mobile run start`), walk every surface and compare against the three mockups: **Landing**, **Create account**, **Sign in** (mockup #3); **Home Feed**, **Post Detail**, **Search**, **Profile** (own + other + empty), **Notifications** (mockup #1); **Lists Hub**, **List Detail**, **Accolades Overview**, **Accolade Detail** (mockup #2); plus the auxiliary screens (Settings, Friends, Blocked, Edit Profile, Rate/Compose, Lists Create/Edit). Confirm palette, typography, logo, iconography, cards, score badges, star rows, tab bar + FAB, and chrome match.
- **M-font-load** — the Inter brand font actually loads and renders on the simulator/device (RNTL mocks `expo-font`, so this can only be confirmed live).
- **M-logo-illustration-render** — the SVG `Logo` (wordmark + mark) and the exported landing illustration render crisply at multiple sizes on device.
- **M-supabase-unaffected** (carry-forward) — no `supabase/**` or edge-function change; `check:vendor-sync` remains green because `@legible/ui` is not vendored. The standard `M-supabase-services-up` precondition is irrelevant to this feature's gates.

## Evidence Log

Newest first. The verifier or `/goal` updates this with exact commands, exit codes, and relevant output excerpts.

### 2026-05-31 completion sweep

```text
CI=true pnpm install --frozen-lockfile
  exit 0; lockfile up to date, node_modules restored

pnpm -r list
  exit 0; 92 packages in 11 projects

pnpm run lint
  exit 0; repo-wide lint clean

pnpm run typecheck
  exit 0; repo-wide typecheck clean

pnpm run format:check
  exit 0; All matched files use Prettier code style

pnpm run test
  exit 0; ui 6, analytics 20, media 26, providers 21, validators 174,
  mobile 16 suites / 104 tests, supabase placeholder

pnpm --filter @legible/ui run test
  exit 0; tokens.test.ts 6/6

pnpm --filter mobile run test
  exit 0; 16 suites / 104 tests

pnpm --filter mobile run check:design-tokens
  exit 0
```

Notes:

- The first plain `pnpm install --frozen-lockfile` stopped with `ERR_PNPM_ABORTED_REMOVE_MODULES_DIR_NO_TTY`; `CI=true` fixed the non-interactive prompt.
- The sandboxed `CI=true` install then failed on registry DNS while rebuilding `node_modules`; the required network-enabled rerun passed.
- Mobile Jest still logs existing async `act(...)` warnings and the force-exit worker warning, but all suites pass and the command exits 0.
