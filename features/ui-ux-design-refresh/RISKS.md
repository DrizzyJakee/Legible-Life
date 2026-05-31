# RISKS: ui-ux-design-refresh

## Risks

- **Re-skin silently breaks the existing RNTL suite** (10+ prior-phase suites assert `testID`s + interactions) — likelihood: med — impact: high (regresses already-verified behavior across every phase) — **mitigation:** preserve every `testID` and every interaction; change a test only when an affordance legitimately changes (a word-label → `IconButton`) and then assert the new affordance while keeping the same `testID`; the full existing suite is a **required** gate (`mobile run test`); diff-reviewer gates each cluster.
- **The 20-turn brake fires before all screens are re-skinned** — likelihood: high — impact: low (by design, not a failure) — **mitigation:** PLAN sequences the work into reviewable clusters (foundation → chrome → mockup-#1 → mockup-#2 → mockup-#3/auth → auxiliary → consistency sweep); the feature is expected to span multiple `/loop /goal` runs with progress tracked in `NEXT_SESSION.md` (R6).
- **Scope creep across the presentation-only boundary** — especially the temptation to wire the Google button or touch an API/DTO — likelihood: med — impact: high (breaks the contract, drags in auth/secrets) — **mitigation:** Allowed Files excludes `packages/{types,validators,providers,media,analytics}`, `supabase/**`, and `apps/mobile/src/api/**` logic; the Google `SocialButton` is inert with a test asserting no auth call (U19); diff-reviewer flags any out-of-list file (R5).
- **Brand-font load causes a flash-of-unstyled-text, blocks render, or crashes when unavailable** — likelihood: med — impact: med — **mitigation:** load via `expo-font` at the app root, render immediately with the `System` fallback until the font resolves (optionally hold `expo-splash-screen` briefly); never gate UI on the font promise; RNTL renders with the font unloaded (U2).
- **Style drift** — one-off hardcoded hex / inline magic numbers creep back in instead of tokens — likelihood: med — impact: low — **mitigation:** the `check:design-tokens` grep guard is a required gate (U21).
- **Visual fidelity is subjective and unprovable by automation** — likelihood: high — impact: med — **mitigation:** `M-visual-review` is an explicit per-screen manual gate the user signs off; structural RNTL tests assert the presence of the key elements (logo, score badge, star row, tabs, FAB, social row) so the skeleton can't silently regress.
- **`react-native-svg` `Icon`s re-rendering in long `FlatList`s hurt scroll perf** — likelihood: low — impact: med — **mitigation:** memoize `Icon`/`StarRating`; keep glyph paths simple; avoid per-row SVG churn.
- **Accessibility regression from icon-only controls** (no visible text label) — likelihood: med — impact: med — **mitigation:** every `IconButton`/`FAB`/`SocialButton`/`TabBarButton` carries an `accessibilityLabel` + role; RNTL queries by accessible name where the old label is removed.

## Edge cases

- Empty states render the new design gracefully: empty feed, zero-rating/empty profile (B5 collapse), no notifications, no lists, no accolades earned.
- Missing media: no cover image → `CollageCover`/placeholder; no avatar → initial/placeholder `Avatar`.
- Long strings: titles, usernames, list notes, review snippets truncate (`numberOfLines`) without breaking layout.
- Score formatting: whole vs. half star, score = 0, score at max; `StarRating` rounds to the nearest half.
- Notification grouping when all items are Today (no empty "Earlier" header) or all Earlier (no empty "Today" header).
- Password `TextField` defaults to secure; eye-toggle reveals; helper text wraps on small screens.
- First frame before the font resolves (System fallback).
- Landing illustration scales on small (SE) and large (Pro Max) devices without clipping.

## Security concerns

- **None new** — presentation only; no new secrets, env vars, network calls, or data access. Font is bundled locally.
- The **inert Google button must not initiate any auth or network call** (asserted in U19); it must not leak a partial OAuth flow or expose a client id.
- No new logging of user data.

## Performance concerns

- SVG icon re-render cost inside feed/lists/search `FlatList`s (see Risks — memoize).
- Card render cost with cover images is unchanged from today (`expo-image` already used).
- Bundle size grows slightly from the Inter font files + SVG paths; acceptable, no lazy-load needed for MVP.

## Operational concerns

- No migration, no feature flag, no data change → rollback is a straight revert of the `apps/mobile/**` + `packages/ui/**` diff.
- `supabase/**` and the edge layer are untouched; `@legible/ui` is not in the `_shared` vendor set, so `check:vendor-sync` stays green and no re-vendor is required.
- No deploy coupling: the change ships with the next mobile build.
