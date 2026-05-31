# PLAN: ui-ux-design-refresh

Plan for the cross-cutting, **presentation-only** UI/UX overhaul matching the four marketing mockups (landing/auth; two 5-screen sheets; the 5-main-pages sheet). Read-only research drove this inline from the scope context (no `codebase-explorer` spawn): `packages/ui/src/tokens.ts` (already the warm palette + spacing/radius/fontSize tokens), the screen inventory under `apps/mobile/app/**` (24 screens) and `apps/mobile/src/components/**` (17 components), `src/tabs.ts` (the locked five-tab source of truth) + `(tabs)/_layout.tsx`, `src/routes.ts`, `app/_layout.tsx` (Stack + providers; `expo-font`/`expo-splash-screen` **already** in `app.json` plugins), `app/index.tsx` (the auth gate), `Bell.tsx` (placeholder 🔔 emoji + a hardcoded `#fff`), `SegmentedControl.tsx`, the 15 RNTL suites under `src/__tests__/**`, `jest.setup.ts`, and the `vitest run` pattern from `packages/validators`.

## Strategy

Build the **design system first**, then re-skin every screen on top of it, cluster by cluster, so each `/goal` turn lands an independently reviewable slice. Only **tokens** change in `@legible/ui` (kept React-Native-free so it stays out of the `supabase/functions/_shared` vendor set); all new **visual primitives** live in a new `apps/mobile/src/ui/` dir (RN + `react-native-svg`). Every change is **presentation-only**: no edits to `packages/{types,validators,providers,media,analytics}`, `supabase/**`, `apps/mobile/src/api/**`, `src/analytics/**`, `src/lib/**`, or the auth-logic files (`SessionProvider`/`useSession`/`apple`). The single navigation change is re-pointing the signed-out auth gate (`src/auth/route-target.ts`) to the new welcome screen — chrome wiring for the landing screen the mockups introduce, not a data/auth-token change. Existing RNTL `testID`s and behavior are preserved; a suite is edited only when an affordance legitimately changes (a word-label → `IconButton`), keeping the same `testID`. Formal verifier + diff-reviewer run per-cluster and at the completion sweep (the Phase 3–8 posture), with inline gates each turn.

**R6 (20-turn brake):** this feature is intentionally larger than one `/goal` run. The 18 ordered steps below are grouped into 7 clusters; the loop will checkpoint progress in `NEXT_SESSION.md` and resume across multiple `/loop /goal` runs. If the brake fires mid-cluster, the trimmable tail is the **auxiliary** cluster (Step 17) — the mockup'd screens (Steps 4–16) take priority.

### Locked design decisions (resolve the SPEC open items)

- **Primitives live in `apps/mobile/src/ui/`** (not `@legible/ui`), so the shared package gains no RN dependency and the `_shared` vendor set is untouched.
- **Final brand board values replace the earlier placeholder palette** while preserving token keys: cream `#F7F2EB`, terracotta `#E07A5F`, charcoal `#1F1F1F`, warm gray `#A9A39A`, and muted neutral `#D9D4CC`.
- **`SegmentedControl` is replaced by the new `SegmentedTabs`** (pill + underline variants); the old file is deleted and its one import site (`home.tsx`) rewired. (Listed in Allowed Files so the deletion is in-scope.)
- **Brand font = Inter via `@expo-google-fonts/inter`**, loaded with `useFonts` in `app/_layout.tsx`, holding `expo-splash-screen` until loaded, with a `System` fallback so render never blocks.
- **Profile keeps the locked 4-tab order** (`Top 5s / Lists / Activity / Accolades`) per the user's decision — mockup #4's "Top 5s as a section" layout is **not** adopted.
- **Google `SocialButton` is inert** (disabled, no auth/network call); a test asserts the auth client is not invoked.
- **No hardcoded hex in `apps/mobile`** after the sweep — every color flows through `@legible/ui` tokens (incl. a new `onAccent` white token replacing `Bell`'s `#fff`). Enforced by the new `check:design-tokens` guard.

## Allowed Files

`/goal` may edit only the files/globs in this table. Globs are used where the feature genuinely re-skins an entire directory; the data layer is deliberately excluded.

| File | Why it may change | Acceptance link |
| --- | --- | --- |
| CURRENT.md | Track active stage, turn, timestamp, activity log | All |
| features/ui-ux-design-refresh/PLAN.md | Record approved scope updates if `/goal` finds a needed file outside this set | All |
| features/ui-ux-design-refresh/NEXT_SESSION.md | Track turn status, evidence, blockers, next prompt | All |
| features/ui-ux-design-refresh/VERIFY.md | Update Last-result column + Evidence Log | All |
| features/ui-ux-design-refresh/ACCEPTANCE.md | Reconcile U24 wording per the handoff diff-reviewer (category derived from the item-search pre-fill + functional Edit affordance, not a manual selector) | U24 |
| packages/ui/src/tokens.ts | Additive token expansion (score/accolade-tier/notif-dot/button/link/input/fab/divider/elevation/onAccent); repoint `fontFamily` | U1, U2 |
| packages/ui/src/index.ts | Re-export any new token surface | U1 |
| packages/ui/package.json | Swap `test` → `vitest run`; add `vitest` devDep | U1, U23 |
| packages/ui/src/tokens.test.ts | New: assert new keys exist + old keys unchanged | U1 |
| apps/mobile/src/ui/** | New design-system primitives dir: `Logo`, `Icon`(+`IconName`), `ScoreBadge`, `StarRating`, `Card`, `Chip`, `Avatar`, `IconButton`, `SegmentedTabs`, `SectionHeader`, `FAB`, `TabBarButton`, `Button`, `TextField`, `SocialButton`, `Toggle`, `BrandIllustration`, `index.ts` barrel | U3, U4, U5 |
| apps/mobile/app/** | Re-skin every screen (tabs, auth incl. new `(auth)/index.tsx` welcome, accolades, lists, posts, profiles, rate, notifications, settings, friends, blocked, edit-profile) + font-load in `_layout.tsx` + gate target in `index.tsx` | U6–U20, U24 |
| apps/mobile/src/components/** | Re-skin all 17 components onto tokens/primitives; delete `SegmentedControl.tsx` | U7–U16, U20, U24 |
| apps/mobile/src/tabs.ts | Add an `icon` (IconName) per tab for the iconed tab bar | U6 |
| apps/mobile/src/routes.ts | Add `welcomeHref` (U17) + the `+` Create-Hub flow hrefs/types (`createPickerHref`, `CreatePickerMode`, expanded `rateHref` with `itemCategory`/`itemSubtitle`/`startPhoto`); keep existing hrefs | U17, U25 |
| apps/mobile/src/auth/route-target.ts | Re-point signed-out gate → welcome landing | U17 |
| apps/mobile/src/__tests__/** | New primitive/Logo/Icon/landing/Google-inert tests + minimal updates to keep every existing suite green | U3–U24 |
| apps/mobile/jest.setup.ts | Mock `react-native-svg` + `expo-font`/`@expo-google-fonts/inter` for RNTL | U23 |
| apps/mobile/scripts/check-design-tokens.mjs | New guard: no emoji-icon glyphs / no hardcoded hex in `app/`+`src/` | U21 |
| apps/mobile/package.json | Add `@expo-google-fonts/inter` dep + `check:design-tokens` script | U2, U21 |
| apps/mobile/app.json | Only if a font/splash-color config tweak is needed (plugins already present) | U2 |
| pnpm-lock.yaml | Reflect the new font + vitest deps | U2, U23 |

**Explicitly NOT allowed** (presentation-only boundary, U22): `packages/types/**`, `packages/validators/**`, `packages/providers/**`, `packages/media/**`, `packages/analytics/**`, `supabase/**`, `apps/mobile/src/api/**`, `apps/mobile/src/analytics/**`, `apps/mobile/src/lib/**`, `apps/mobile/src/auth/{SessionProvider,useSession,apple}.*`.

## Reused Utilities

| Utility | Used by step | Notes |
| --- | --- | --- |
| `@legible/ui` `tokens` | All | Single styling source; stable keys mapped to the final brand board in Step 1 |
| `react-native-svg` (installed) | 3 | Backs `Logo`/`Icon`/`StarRating`/hex badges/`BrandIllustration` |
| `expo-font` + `expo-splash-screen` (installed, in `app.json`) | 2 | `useFonts` at root; hold splash until loaded |
| `expo-image` (installed) | 5,8,10,11 | Existing cover/avatar image rendering, unchanged |
| `src/tabs.ts` `TABS` | 4 | Locked five-tab source of truth; add `icon` field |
| `src/routes.ts` hrefs | 4,14,15 | Existing typed-route bridge; add `welcomeHref` |
| `vitest` (validators pattern) | 1 | `@legible/ui` token test mirrors the package convention |

## Steps Ordered

### Cluster A — Foundation

#### Step 1 — Expand tokens + add `@legible/ui` test
- Files: `packages/ui/src/tokens.ts`, `packages/ui/src/index.ts`, `packages/ui/package.json`, `packages/ui/src/tokens.test.ts`, `pnpm-lock.yaml`
- Change: map the stable base token keys to the final brand-board colors, add the new semantic token groups (score badge, `accoladeTier` per family, `notifDot` per category, button primary/secondary, `link`, input bg/border/placeholder, `fab`, `divider`, `onAccent`, `elevation`) without removing any existing key; add a vitest token-shape test; swap the `test` script to `vitest run` + add the devDep.
- Reuses: validators' vitest setup. Acceptance link: U1

#### Step 2 — Load brand font + jest mocks
- Files: `apps/mobile/package.json`, `apps/mobile/app/_layout.tsx`, `apps/mobile/app.json`, `apps/mobile/jest.setup.ts`, `packages/ui/src/tokens.ts`, `pnpm-lock.yaml`
- Change: add `@expo-google-fonts/inter`; `useFonts` in `_layout.tsx` holding the splash until loaded (System fallback on error/pending); repoint `tokens.fontFamily` to the Inter families; mock `expo-font`/`@expo-google-fonts/inter` (loaded=true) + `react-native-svg` in `jest.setup.ts`.
- Reuses: existing `app.json` plugins. Acceptance link: U2, U23

#### Step 3 — Build the `src/ui/` primitives + tests
- Files: `apps/mobile/src/ui/**`, `apps/mobile/src/__tests__/**`
- Change: implement `Logo`, `Icon` (+closed `IconName` union), `ScoreBadge`, `StarRating`, `Card`, `Chip`, `Avatar`, `IconButton`, `SegmentedTabs`, `SectionHeader`, `FAB`, `TabBarButton`, `Button`, `TextField`, `SocialButton`, `Toggle`, `BrandIllustration`, and an `index.ts` barrel — each token-driven, accessible, and SVG-backed where relevant; add focused RNTL render/behavior tests. (May span 2–3 turns.)
- Reuses: `react-native-svg`, tokens. Acceptance link: U3, U4, U5

### Cluster B — Nav chrome

#### Step 4 — Tab bar + FAB + top chrome
- Files: `apps/mobile/app/(tabs)/_layout.tsx`, `apps/mobile/src/tabs.ts`, `apps/mobile/src/components/Bell.tsx`, `apps/mobile/src/__tests__/tab-shell.test.tsx`
- Change: render the five locked tabs as `TabBarButton` line icons + a center orange `FAB` (routes to compose); add an `icon` per tab in `tabs.ts`; rebuild `Bell` on `Icon` + the `onAccent`/accent tokens (drops the 🔔 emoji and `#fff`); Home header shows the `Logo` wordmark. Keep the tab-shell test green (same labels/order).
- Reuses: `TABS`, `FAB`, `Icon`, `Logo`. Acceptance link: U6, U7

### Cluster C — Mockup #1 screens

#### Step 5 — Home Feed + FeedCard
- Files: `apps/mobile/app/(tabs)/home.tsx`, `apps/mobile/src/components/FeedCard.tsx`, `apps/mobile/src/components/PhotoGrid.tsx`, `apps/mobile/src/components/FypExplainer.tsx`, `apps/mobile/src/__tests__/feed.test.tsx`
- Change: underline `SegmentedTabs`; photo-forward `FeedCard` with cover, `ScoreBadge`, `StarRating`, an iconed action row (heart/comment/bookmark/share + counts), `···` overflow, relative timestamp. Preserve optimistic like/save + every `testID`.
- Reuses: primitives. Acceptance link: U8

#### Step 6 — Post Detail
- Files: `apps/mobile/app/posts/[id].tsx`, `apps/mobile/src/components/CommentThread.tsx`, `apps/mobile/src/__tests__/post-detail.test.tsx`
- Change: hero + full review + `ScoreBadge` + who-liked avatars + friend-ratings + iconed actions + styled comment thread. Behavior preserved.
- Reuses: primitives. Acceptance link: U9

#### Step 7 — Search / Discover
- Files: `apps/mobile/app/(tabs)/search.tsx`, `apps/mobile/src/components/SearchResults.tsx`, `apps/mobile/src/__tests__/search.test.tsx`
- Change: search `TextField` + filter icon; Top/People/Lists/Titles/Places sections with Follow `Button`s, list cards, and `ScoreBadge` on title rows. Tab routing preserved.
- Reuses: primitives. Acceptance link: U10

#### Step 8 — Profile (own + other)
- Files: `apps/mobile/app/(tabs)/profile.tsx`, `apps/mobile/app/profiles/[username].tsx`, `apps/mobile/src/components/ProfileIdentity.tsx`, `apps/mobile/src/components/Top5Cards.tsx`, `apps/mobile/src/components/AccoladesGrid.tsx`, `apps/mobile/src/__tests__/profile.test.tsx`
- Change: header + stats row + horizontal `Top5Cards` + taste `Chip`s + Top Genres % chips + featured-list cards + the locked **4-tab** underline bar. B5 empty collapse preserved.
- Reuses: primitives. Acceptance link: U11

#### Step 9 — Notifications
- Files: `apps/mobile/app/notifications.tsx`, `apps/mobile/src/components/Bell.tsx`, `apps/mobile/src/__tests__/notifications.test.tsx`
- Change: grouped Today/Earlier + per-category colored event-dot `Icon`s + filter `Chip` row + styled bell badge. Mark-on-open preserved.
- Reuses: primitives, `notifDot` tokens. Acceptance link: U12

### Cluster D — Mockup #2 screens

#### Step 10 — Lists Hub
- Files: `apps/mobile/app/(tabs)/lists.tsx`, `apps/mobile/src/components/ListCard.tsx`, `apps/mobile/src/components/CollageCover.tsx`, `apps/mobile/src/__tests__/lists.test.tsx`
- Change: search field + Featured/Friends/Following/Trending `SegmentedTabs` + the "Featured by Legible" cover-card rail + friend/creator sections with re-skinned `ListCard`. Routing preserved.
- Reuses: primitives. Acceptance link: U13

#### Step 11 — List Detail
- Files: `apps/mobile/app/lists/[id]/index.tsx`, `apps/mobile/src/components/ListMap.tsx`, `apps/mobile/src/__tests__/lists.test.tsx`
- Change: hero cover + title overlay + by-author row + Saves/Comments/Shares stats + primary "Make My Version" `Button` + List/Map `SegmentedTabs` + ranked items (rank #, thumbnail, note, `StarRating`). Behavior + map gating preserved.
- Reuses: primitives. Acceptance link: U14

#### Step 12 — Accolades Overview
- Files: `apps/mobile/app/accolades/index.tsx`, `apps/mobile/src/__tests__/accolades.test.tsx`
- Change: hex-tier badge grid (per-family/level color) + total Earned + Top X%/Y% percentile cards (floor hide preserved) + Recent Milestones. Navigation preserved.
- Reuses: `accoladeTier` tokens, `Icon`. Acceptance link: U15

#### Step 13 — Accolade Detail
- Files: `apps/mobile/app/accolades/[family].tsx`, `apps/mobile/src/__tests__/accolades.test.tsx`
- Change: large hex badge + level title + XP progress bar + Level Progress checklist (x/y + check) + Next Level Reward. Data wiring preserved.
- Reuses: primitives. Acceptance link: U16

### Cluster E — Mockup #3 landing/auth

#### Step 14 — Landing/welcome screen + gate
- Files: `apps/mobile/app/(auth)/index.tsx` (new), `apps/mobile/app/(auth)/_layout.tsx`, `apps/mobile/src/auth/route-target.ts`, `apps/mobile/src/routes.ts`, `apps/mobile/src/ui/**` (BrandIllustration), `apps/mobile/src/__tests__/auth-routing.test.tsx`
- Change: new welcome screen (`Logo` without splash dot + serif "Your living ledger of taste." hero + support copy + landing `BrandIllustration` backed by the exported cafe asset + terracotta "Get started" primary `Button` + Sign-in secondary `Button`); set it as the `(auth)` initial route and re-point the signed-out gate to it; add `welcomeHref`; update the routing test.
- Reuses: primitives. Acceptance link: U17

#### Step 15 — Auth screens re-skin + Google inert
- Files: `apps/mobile/app/(auth)/sign-in.tsx`, `apps/mobile/app/(auth)/sign-up.tsx`, `apps/mobile/app/(auth)/username.tsx`, `apps/mobile/src/components/forms.tsx`, `apps/mobile/src/__tests__/auth-routing.test.tsx`, `apps/mobile/src/__tests__/siwa.test.ts`
- Change: branded headers (back chevron + dot accent + heading + subcopy) + iconed `TextField`s w/ eye-toggle + password helper text + dark primary `Button` + Apple/Google/Email social row; Google `SocialButton` **inert** (no auth call) with a test assertion; SIWA + email/password behavior preserved.
- Reuses: primitives. Acceptance link: U18, U19

### Cluster F — Mockup #4 Create/Rate + auxiliary

#### Step 16 — Create / Rate screen
- Files: `apps/mobile/app/rate.tsx`, `apps/mobile/src/components/PhotoGrid.tsx`, `apps/mobile/src/__tests__/compose.test.tsx`
- Change: `X` close + title; the selected-item card (category icon + title + the **derived category label** + an **"Edit"** affordance that routes back to the item picker — the experience category is **derived from the item chosen in search**, not re-picked via a manual category selector); big orange `StarRating` **input**; review `TextField` + char counter; photo add-row; "Post to Friends" `Toggle`; "Add to a List" row; dark "Share rating" `Button`. Compose behavior preserved. (Reconciled at the 2026-05-31 handoff: the original "horizontal category selector" wording was dropped in favor of the item-derived category, which the item-first compose flow makes redundant.)
- Reuses: primitives. Acceptance link: U24

#### Step 16b — `+` Create Hub + item picker (added at 2026-05-31 handoff)
- Files: `apps/mobile/app/(tabs)/plus.tsx`, `apps/mobile/app/create-picker.tsx` (new), `apps/mobile/src/routes.ts`, `apps/mobile/src/__tests__/compose.test.tsx`
- Change: the `+` tab presents the three create options (Rate Something / Create a List / Add a Photo Memory) routing through a shared item picker (`create-picker`, `mode=rate|photo`) that forwards the selection to the Rate screen; the photo path pre-opens the photo picker. `routes.ts` gains `createPickerHref`/`CreatePickerMode` + the expanded `rateHref`. This create-flow surface was built alongside the re-skin; documented here (and as U25) so it is planned + acceptance-gated rather than incidental. `compose` suite covers the hub, picker (rate + photo), and Rate pre-fill.
- Reuses: primitives, `src/routes.ts`. Acceptance link: U25

#### Step 17 — Auxiliary screens
- Files: `apps/mobile/app/settings.tsx`, `apps/mobile/app/friends.tsx`, `apps/mobile/app/blocked.tsx`, `apps/mobile/app/edit-profile.tsx`, `apps/mobile/app/lists/new.tsx`, `apps/mobile/app/lists/[id]/edit.tsx`, `apps/mobile/src/components/{ConfirmDialog,PlaceholderScreen,RankingItemsEditor}.tsx`, `apps/mobile/src/__tests__/{friends,block-mute,settings}.test.tsx`
- Change: re-skin onto tokens/primitives (buttons, inputs, icons, cards). Existing suites stay green.
- Reuses: primitives. Acceptance link: U20

### Cluster G — Consistency sweep

#### Step 18 — Design-token guard + completion sweep
- Files: `apps/mobile/scripts/check-design-tokens.mjs` (new), `apps/mobile/package.json`, plus any residual files above
- Change: author the `check:design-tokens` script (flags emoji-icon glyphs + `#hex` literals in `app/`+`src/`) and the `check:design-tokens` package script; purge any residue; run the full verifier + whole-diff diff-reviewer.
- Reuses: n/a. Acceptance link: U21, U22, U23

## Test Plan

| Test file or command | Coverage | Acceptance link |
| --- | --- | --- |
| `packages/ui/src/tokens.test.ts` (`vitest run`) | New keys present + old keys unchanged | U1 |
| `apps/mobile/src/__tests__/*` (new primitive/Logo/Icon/landing/Google-inert tests) | Primitives render + behave; Google inert; landing renders | U3–U5, U17, U19 |
| `apps/mobile/src/__tests__/{tab-shell,feed,post-detail,search,profile,notifications,lists,accolades,auth-routing,siwa,friends,block-mute,compose,settings,push}.{tsx,ts}` | Every existing suite stays green after re-skin | U6–U16, U18, U20, U24, U23 |
| `pnpm --filter mobile run check:design-tokens` | No emoji-icon glyphs / no hardcoded hex remain | U21 |
| diff inspection (diff-reviewer) | No data-layer file modified | U22 |

## Verification Sequence

Run in this order during `/goal` (mirrors VERIFY.md):

1. `pnpm install --frozen-lockfile`
2. `pnpm -r list`
3. `pnpm run lint`
4. `pnpm run typecheck`
5. `pnpm run format:check`
6. `pnpm run test`
7. `pnpm --filter @legible/ui run test`
8. `pnpm --filter mobile run test`
9. `pnpm --filter mobile run check:design-tokens`

## Rollback Plan

- No DB/flag/data change. Revert the `apps/mobile/**` + `packages/ui/**` diff (+ the two new deps in `pnpm-lock.yaml`). `supabase/**` and `_shared` are untouched, so nothing server-side rolls back.

## Deferred Work

- Additional final marketing artwork beyond the supplied landing illustration pack, licensed fonts/final logo artwork, app icon + bespoke splash, dark mode, full a11y/Dynamic-Type audit, animation polish, and `apps/web` primitive reuse — all per SPEC §Out of scope.
- Real Google OAuth (the inert button) — a separate backend feature.
- If the 20-turn brake fires, Step 17 (auxiliary) is the trimmable tail for a follow-up run.
