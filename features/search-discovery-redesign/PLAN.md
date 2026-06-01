# PLAN: search-discovery-redesign

## Strategy

Make this a presentation-layer Search tab redesign. Preserve the existing API/query/routing logic and only replace the below-minimum-query state with the discovery landing from the mockup. Add the two small icon primitives needed by the category strip, then update focused RNTL coverage.

## Allowed Files

`/goal` may edit only files listed in this table. Include source, tests, configs, migrations, docs, generated files, and feature-local workflow docs that may change.

| File | Why it may change | Acceptance link |
| --- | --- | --- |
| features/search-discovery-redesign/SPEC.md | Feature scope | All |
| features/search-discovery-redesign/ACCEPTANCE.md | Track acceptance status | All |
| features/search-discovery-redesign/VERIFY.md | Track verification evidence | SD8 |
| features/search-discovery-redesign/RISKS.md | Track UI/backend-contract risks | All |
| features/search-discovery-redesign/PLAN.md | Allowed-file boundary and implementation plan | All |
| features/search-discovery-redesign/NEXT_SESSION.md | Handoff notes for continuation | All |
| apps/mobile/app/(tabs)/search.tsx | Main Search page redesign | SD1-SD6 |
| apps/mobile/app/(tabs)/_layout.tsx | Hide the shared header only on Search so the screen can match the mockup header | SD1 |
| apps/mobile/src/ui/Icon.tsx | Add pin/watch glyphs for the category strip | SD2 |
| apps/mobile/src/__tests__/search.test.tsx | Update Search behavior tests | SD1-SD7 |
| apps/mobile/src/__tests__/ui.test.tsx | Cover new icons | SD2 |

## Reused Utilities

| Utility | Used by step | Notes |
| --- | --- | --- |
| `isSearchQueryLongEnough` | Search rendering split | Keeps the same minimum-query contract |
| `searchTop`, `searchTab`, `searchExternal`, `importExternalItem` | Query result flow | Existing backend calls are unchanged |
| `profileHref`, `listHref`, `rateHref` | Tap routing | Existing navigation behavior is preserved |
| `Bell`, `Icon`, `Avatar`, `StarRating` | Presentation | Reuse existing design primitives |

## Steps Ordered

### Step 1 - Redesign Search landing

- Files: `apps/mobile/app/(tabs)/search.tsx`
- Change: Replace the old empty state with the mockup-style discovery landing, keep debounced query results for ready searches, and add local recent-search state.
- Reuses: Search API functions, routes, `Bell`, `Icon`, `Avatar`, `StarRating`.
- Acceptance link: SD1-SD6

### Step 2 - Match header and category icons

- Files: `apps/mobile/app/(tabs)/_layout.tsx`, `apps/mobile/src/ui/Icon.tsx`
- Change: Hide the shared header for Search only, render the in-screen header from the Search screen, and add `pin`/`watch` icons for the category strip.
- Reuses: existing tab shell and SVG icon primitive.
- Acceptance link: SD1, SD2

### Step 3 - Refresh tests

- Files: `apps/mobile/src/__tests__/search.test.tsx`, `apps/mobile/src/__tests__/ui.test.tsx`
- Change: Assert the discovery landing, six visual category tabs, existing search routing, sparse external append, and the Watches-to-Titles query mapping.
- Reuses: existing RNTL mocks.
- Acceptance link: SD1-SD8

## Test Plan

| Test file or command | Coverage | Acceptance link |
| --- | --- | --- |
| `pnpm --filter mobile run test -- search.test.tsx ui.test.tsx tab-shell.test.tsx` | Focused Search, icon, and tab-shell render behavior | SD1-SD8 |
| `pnpm --filter mobile run typecheck` | TS correctness | SD8 |
| `pnpm --filter mobile run lint` | Lint correctness | SD8 |

## Verification Sequence

1. `pnpm --filter mobile run test -- search.test.tsx ui.test.tsx tab-shell.test.tsx`
2. `pnpm --filter mobile run typecheck`
3. `pnpm --filter mobile run lint`

## Rollback Plan

- Revert the Search screen, Search-specific tab header option, icon additions, and focused test updates.

## Deferred Work

- Replace local discovery content with real recommendation data.
- Add backend Watches search when the item model supports that category.
