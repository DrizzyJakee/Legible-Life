# PLAN: phase-7-lists-and-rankings

## Strategy

Build the rankings vertical **backend-first** on the existing Phase-1 schema
(`rankings` / `ranking_items`) and Phase-5 engagement plumbing, mirroring the
established edge-function ports pattern (`supabase/functions/search/*`) and the
Phase-4 `can_view` RLS-rewrite precedent (`20260528000022_friend_visibility.sql`).
Schema changes are all **additive**: a friends-visibility RLS rewrite on
`rankings`/`ranking_items`, a `sync_ranking_activity` trigger (parallel to
`sync_rating_activity` in `0019`) that keeps exactly one `created_list` activity
event per ranking, a `source_ranking_title` snapshot column for tombstone
attribution, a transactional `reorder_ranking()` function (ownership + permutation
check then a two-statement position offset — no constraint change), and
`can_view`-scoped `rankings_hub()` + `featured_legible_lists()` functions. The new
`rankings` edge function owns create/edit/reorder/detail/make-my-version/hub and
emits the analytics events; the existing DB trigger produces the feed activity.
Save-each-item attribution is closed **server-side** by extending the `engagement`
save path with a `sourceRankingId` it resolves to `source_user_id` + the list's
`created_list` activity id (the `saves` table has no `source_ranking_id` column —
reuse the existing `source_user_id`/`source_activity_id`). Mobile lands the Hub,
List Detail, Create/Edit, and an isolated `react-native-maps` component (mocked in
RNTL; live render is the manual `M-map-device` on a dev build). Per the Phase 3–6
precedent, formal verifier + diff-reviewer runs are deferred to a completion-sweep
turn; inline gates run each turn.

## Allowed Files

`/goal` may edit only files listed in this table. Every other modified file is a
diff-reviewer blocker (R5).

| File | Why it may change | Acceptance link |
| --- | --- | --- |
| CURRENT.md | Track active stage, turn, timestamp, activity log | All |
| features/phase-7-lists-and-rankings/PLAN.md | Record approved scope updates if a new file is needed mid-build | All |
| features/phase-7-lists-and-rankings/NEXT_SESSION.md | Track turn status, evidence, blockers, next prompt | All |
| features/phase-7-lists-and-rankings/VERIFY.md | Record verifier evidence + last-result updates | P7x |
| packages/types/src/ranking.ts | Add ranking DTOs (Create/Update/AddItems/Reorder, RankingSummary/RankingItemView/RankingDetail/ListsHubResponse/MakeMyVersionResponse) | P7a |
| packages/types/src/interaction.ts | Add `sourceRankingId?` to `SaveRequest` | P7m |
| packages/types/src/index.ts | Export the new ranking DTO types | P7a |
| packages/validators/src/ranking.ts | Zod schemas for the ranking DTOs | P7a |
| packages/validators/src/interaction.ts | Add `sourceRankingId` to `SaveRequestSchema` | P7m |
| packages/validators/src/index.ts | Export the new ranking schemas | P7a |
| packages/validators/src/__tests__/ranking.test.ts | Accept/reject tests for the ranking DTOs | P7a |
| packages/validators/src/__tests__/equals.test.ts | `Equals<A,B>` parity markers for the new DTOs | P7a |
| packages/validators/src/__tests__/fixtures.ts | Shared valid fixtures for the ranking tests | P7a |
| packages/analytics/src/index.ts | Add `first_list_created`/`list_created`/`save_from_list`/`list_view_to_make_my_version` to the union + emit helpers | P7n |
| packages/analytics/src/__tests__/captor.test.ts | Spy tests for the four new emit helpers | P7n |
| supabase/migrations/20260530000028_rankings_rls_and_activity.sql | `can_view` RLS rewrite + `sync_ranking_activity` trigger + `source_ranking_title` column | P7b, P7h, P7j |
| supabase/migrations/20260530000029_rankings_functions.sql | `reorder_ranking()` + `rankings_hub()` + `featured_legible_lists()` + `make_my_version()` + `list_save_source()` (server-derived save attribution) | P7d, P7i, P7k, P7l, P7m |
| supabase/scripts/db-assert-lists.sql | Schema/RLS-policy-shape assertions | P7h, P7l, P7w |
| supabase/scripts/test-lists-rls.sql | Visibility matrix, make-my-version attribution + tombstone, hub scoping, save attribution, idempotent add, owner-only edit/delete | P7b/c/e/f/g/h/i/j/k/l/m/w |
| supabase/scripts/test-lists-reorder.sql | Transactional reorder: unique + contiguous `1..n`; ownership + permutation rejects | P7d, P7w |
| supabase/package.json | Add `db:assert-lists`/`test:lists-rls`/`test:lists-reorder` script entries | P7w |
| supabase/seed.sql | §9: a `featured_by_legible` row, a ≥2-geo place ranking, a make-my-version clone | P7l |
| supabase/functions/rankings/types.ts | tsc-checked ports (context + gateway + arg/result types) | P7a, P7g |
| supabase/functions/rankings/handlers.ts | tsc-checked handler logic (create/edit/delete/detail/add-items/reorder/make-my-version/hub/rail; emits analytics) | P7b/c/e/f/g/i/j/k/l/n |
| supabase/functions/rankings/index.ts | Deno-glue router + context (tsc-excluded) | P7b–P7l |
| supabase/functions/rankings/runtime.ts | Deno-glue Supabase gateway (cover attach, rpc reorder/hub, hydrate, clone) (tsc-excluded) | P7b–P7l |
| supabase/functions/engagement/types.ts | Add `sourceRankingId` to `CreateSaveArgs` + result attribution flag | P7m |
| supabase/functions/engagement/handlers.ts | Emit `save_from_list` when a ranking source was applied | P7m |
| supabase/functions/engagement/runtime.ts | Server-derive `source_user_id`/`source_activity_id` from `sourceRankingId` | P7m |
| supabase/functions/tsconfig.json | Add `rankings/index.ts` + `rankings/runtime.ts` to excludes | P7g |
| supabase/functions/_shared/** | Re-vendored package sources (`vendor:shared`; generated) | P7g, P7m |
| apps/mobile/app/(tabs)/lists.tsx | Replace placeholder with the Lists Hub (4 tabs + editorial rail) | P7p |
| apps/mobile/app/lists/[id]/index.tsx | List Detail screen | P7r, P7s, P7t |
| apps/mobile/app/lists/[id]/edit.tsx | Edit-ranking screen | P7q |
| apps/mobile/app/lists/new.tsx | Create-ranking screen | P7q |
| apps/mobile/app/_layout.tsx | Register `lists/new`, `lists/[id]`, `lists/[id]/edit` stack screens | P7p, P7q, P7r |
| apps/mobile/src/components/ListCard.tsx | Hub/feed list card (cover-or-collage) | P7o, P7p |
| apps/mobile/src/components/CollageCover.tsx | Deterministic grid collage from top item thumbnails | P7o |
| apps/mobile/src/components/ListMap.tsx | `react-native-maps` wrapper (isolated; pins + bottom sheet) | P7t |
| apps/mobile/src/components/RankingItemsEditor.tsx | Up/down reorder + add-item editor (shared by create/edit) | P7q |
| apps/mobile/src/components/SearchResults.tsx | Point the Lists result tap at `listHref(id)` | P7u |
| apps/mobile/src/components/FeedCard.tsx | Point the list-card tap at `listHref(id)` | P7u |
| apps/mobile/app/(tabs)/search.tsx | Rewire the Lists-search `onList` tap to `listHref(r.id)` → real List Detail (added turn 6; edited in Step 11) | P7u |
| apps/mobile/src/__tests__/search.test.tsx | Update the Phase-6 Lists-tap assertion from the `/lists` stub to `/lists/[id]` (mirrors the allowed search.tsx rewiring) | P7u |
| apps/mobile/src/api/rankings.ts | Ranking API client (create/update/delete/get/add-items/reorder/make-my-version/hub/rail) | P7p–P7r |
| apps/mobile/src/api/engagement.ts | Save-item call passes `sourceRankingId` | P7m |
| apps/mobile/src/routes.ts | `listHref(id)` → real detail; add new/edit hrefs | P7u |
| apps/mobile/src/analytics/captor.ts | Re-export the new emit helpers | P7n |
| apps/mobile/src/__tests__/lists.test.tsx | RNTL: hub+rail, collage, create/reorder, detail+make-my-version+save-each, map gating | P7o, P7p, P7q, P7r, P7s, P7t, P7u, P7v |
| apps/mobile/jest.setup.ts | Mock `react-native-maps` | P7t, P7v |
| apps/mobile/package.json | Add `react-native-maps` dependency | P7t |
| apps/mobile/app.json | `react-native-maps` config (iOS Apple Maps / permissions) | P7t |
| pnpm-lock.yaml | Reflect the `react-native-maps` install | P7t |

## Reused Utilities

| Utility | Used by step | Notes |
| --- | --- | --- |
| `can_view(viewer, owner, vis)` (`0022`) | 3, 4 | Single visibility predicate for the RLS rewrite + hub functions |
| `can_view_target` / `target_owner` (`0023`) | 7, 8 | Authorize ranking reads + save-source viewability |
| `sync_rating_activity` (`0019`) | 3 | Template for `sync_ranking_activity` (one activity row, visibility mirror) |
| `supabase/functions/search/{types,handlers,index,runtime}.ts` | 7 | Ports pattern for the new `rankings` edge fn |
| `engagement` createSave + `saves` source columns (`0010`) | 8 | Reuse `source_user_id`/`source_activity_id` for `save_from_list` |
| `vendor-shared.mjs` (`vendor:shared`) | 7, 8 | Re-vendor `_shared`; `check:vendor-sync` guards drift |
| `@legible/analytics` emit pattern | 2 | Add union members + emit helpers (handler-level emit) |
| `ItemPreview` (`packages/types/src/search.ts`) | 1 | Embedded in `RankingItemView`/`RankingSummary` |
| `SegmentedControl` / `CommentThread` / `PhotoGrid` (`apps/mobile/src/components`) | 11, 12 | Hub tabs / list comment thread / cover display |
| Phase-2 media upload (`src/api/media.ts`) + Phase-3 item search (`src/api/items.ts`) | 13 | Cover upload + add-items in create/edit |
| `jest.setup.ts` mock convention (`expo-router`, safe-area) | 10 | Add the `react-native-maps` mock the same way |

## Steps Ordered

### Step 1 - Shared ranking DTOs + validators

- Files: `packages/types/src/ranking.ts`, `packages/types/src/interaction.ts`, `packages/types/src/index.ts`, `packages/validators/src/ranking.ts`, `packages/validators/src/interaction.ts`, `packages/validators/src/index.ts`, `packages/validators/src/__tests__/ranking.test.ts`, `packages/validators/src/__tests__/equals.test.ts`, `packages/validators/src/__tests__/fixtures.ts`
- Change: Add `CreateRankingRequest`, `UpdateRankingRequest`, `AddRankingItemsRequest`, `ReorderRankingRequest { itemIds: string[] }`, `RankingItemInput`, `RankingSummary`, `RankingItemView`, `RankingDetail` (+ `sourceRanking?` / `sourceDeleted`), `ListsHubResponse`, `ListsHubTab`, `MakeMyVersionResponse`; embed the existing `ItemPreview`. Add `sourceRankingId?` to `SaveRequest`/`SaveRequestSchema`. Zod schemas with `Equals` parity + accept/reject tests (incl. empty `itemIds`, bad visibility, non-array).
- Reuses: `ItemPreview`, `Visibility`, `Category`
- Acceptance link: P7a

### Step 2 - Analytics events

- Files: `packages/analytics/src/index.ts`, `packages/analytics/src/__tests__/captor.test.ts`
- Change: Add `first_list_created` (`{ rankingId }`), `list_created` (`{ category?, itemCount, visibility }`), `save_from_list` (`{ sourceRankingId, itemId }`), `list_view_to_make_my_version` (`{ sourceRankingId }`) to the `AnalyticsEvent` union with `emit*` helpers; spy-test each. (Mobile captor re-export is Step 9.)
- Reuses: existing `Captor` + `captureEvent`
- Acceptance link: P7n

### Step 3 - Migration: RLS rewrite + activity trigger + tombstone column

- Files: `supabase/migrations/20260530000028_rankings_rls_and_activity.sql`
- Change: Drop `rankings_select_public_or_owner` → `rankings_select_visible` using `can_view`; rewrite `ranking_items_select_via_parent` to gate on the parent's `can_view`. Add `sync_ranking_activity` (AFTER INSERT/UPDATE/DELETE on `rankings`): one `created_list` event per ranking, visibility mirrored on update (delete is FK-cascade). Add `rankings.source_ranking_title text` (clone-time snapshot for the tombstone). Owner-write policies unchanged.
- Reuses: `can_view`, `sync_rating_activity` template
- Acceptance link: P7b, P7h, P7j

### Step 4 - Migration: reorder + hub functions

- Files: `supabase/migrations/20260530000029_rankings_functions.sql`
- Change: `reorder_ranking(p_viewer uuid, p_ranking_id uuid, p_item_ids uuid[])` SECURITY DEFINER — raise on non-owner / non-permutation, then `position += 1000000` then renumber `1..n` via `array_position`. `rankings_hub(viewer, p_tab text, lim int)` returning scoped ids+score per tab (Featured = all-time engagement, Following = followed public, Trending = 14-day engagement counts, Friends = friends/public), all `can_view`-scoped, Featured/Trending exclude the viewer's own. `featured_legible_lists(viewer, lim)` = `featured_by_legible = true` + `can_view`.
- Reuses: `can_view`, `saves`/`reactions`/`comments` counts
- Acceptance link: P7d, P7k, P7l

### Step 5 - psql proof scripts + package scripts

- Files: `supabase/scripts/db-assert-lists.sql`, `supabase/scripts/test-lists-rls.sql`, `supabase/scripts/test-lists-reorder.sql`, `supabase/package.json`
- Change: `db-assert-lists` asserts policy bodies reference `can_view`, the new functions/trigger/column exist, `featured_by_legible` readable. `test-lists-rls` (BEGIN…ROLLBACK fixtures): visibility matrix incl. non-friend reject; make-my-version clone + attribution + independence + tombstone after source delete; hub four-tab scoping; featured rail; `save_from_list` server-derived attribution + idempotency; idempotent item add; owner-only edit/delete. `test-lists-reorder`: permutation → unique+contiguous; non-owner + invalid-permutation rejects; failed reorder leaves order intact. Register the three `pnpm` scripts mirroring the existing `docker exec … psql …` pattern.
- Reuses: existing `test-*-rls.sql` fixture pattern (`set role authenticated` + JWT claims)
- Acceptance link: P7w

### Step 6 - Seed §9

- Files: `supabase/seed.sql`
- Change: Additive section 9 — set `featured_by_legible = true` on 1–2 public rankings (rail/H7), add a places ranking with ≥ 2 lat/lng items (Map/H8), and a make-my-version clone with `source_ranking_id` set. On-conflict-safe; keeps existing `db:assert-seed` thresholds.
- Reuses: existing seeded rankings/items/profiles
- Acceptance link: P7l (supports M-lists-e2e / M-map-device demo)

### Step 7 - `rankings` edge function

- Files: `supabase/functions/rankings/types.ts`, `supabase/functions/rankings/handlers.ts`, `supabase/functions/rankings/index.ts`, `supabase/functions/rankings/runtime.ts`, `supabase/functions/tsconfig.json`, `supabase/functions/_shared/**`
- Change: Ports pattern. `handlers.ts` (tsc-checked): create (cover attach via media ownership, insert items in order, emit `list_created` + first-ever `first_list_created`), edit (owner-only 403), delete (owner-only), detail (counts + items + viewerState + sourceRanking/tombstone), add-items (idempotent), reorder (rpc `reorder_ranking` → 403 on non-owner), make-my-version (viewable-source clone w/ `source_ranking_id` + `source_ranking_title`, emit `list_view_to_make_my_version`), hub + featured rail. `runtime.ts`/`index.ts` Deno glue (rpc the new SQL functions, hydrate). Add the two excludes to `tsconfig.json`; re-vendor `_shared`.
- Reuses: `search` ports, `can_view_target`, media attach path, `vendor:shared`
- Acceptance link: P7b, P7c, P7e, P7f, P7g, P7i, P7j, P7k, P7l, P7n

### Step 8 - Engagement save extension (server-derived list attribution)

- Files: `supabase/functions/engagement/types.ts`, `supabase/functions/engagement/handlers.ts`, `supabase/functions/engagement/runtime.ts`, `supabase/functions/_shared/**`
- Change: `CreateSaveArgs` gains `sourceRankingId`; runtime, when `targetType='item'` + `sourceRankingId` present, derives `source_user_id = ranking.user_id` and `source_activity_id =` the ranking's `created_list` event id (server lookup; gated by `can_view_target('ranking')`), ignoring client source fields. Result reports the attributed ranking id; handler emits `save_from_list` on success. Re-vendor `_shared`.
- Reuses: `can_view_target`, existing `createSave` + `saves` columns
- Acceptance link: P7m

### Step 9 - Mobile API client + routes + captor

- Files: `apps/mobile/src/api/rankings.ts`, `apps/mobile/src/api/engagement.ts`, `apps/mobile/src/routes.ts`, `apps/mobile/src/analytics/captor.ts`
- Change: `rankings.ts` wraps the new endpoints (typed via `@legible/types`). `engagement.ts` save passes `sourceRankingId`. `routes.ts`: `listHref(id)` → `{ pathname: '/lists/[id]', params: { id } }`, add `listNewHref()` / `listEditHref(id)`. Re-export the new emit helpers from the mobile captor.
- Reuses: `src/api/client.ts`, existing route bridge
- Acceptance link: P7m, P7u

### Step 10 - Mobile primitives + maps dependency

- Files: `apps/mobile/src/components/CollageCover.tsx`, `apps/mobile/src/components/ListCard.tsx`, `apps/mobile/src/components/RankingItemsEditor.tsx`, `apps/mobile/src/components/ListMap.tsx`, `apps/mobile/package.json`, `apps/mobile/jest.setup.ts`, `apps/mobile/app.json`, `pnpm-lock.yaml`
- Change: `CollageCover` (≤4 tiles by position + placeholder), `ListCard` (cover-or-collage + title/creator/counts), `RankingItemsEditor` (up/down move + remove + add), `ListMap` (isolated `react-native-maps` MapView/Marker/Callout). Add `react-native-maps` via `expo install`; mock it in `jest.setup.ts`; add the iOS config to `app.json`.
- Reuses: `expo-image`, `SegmentedControl`, `jest.setup` mock convention
- Acceptance link: P7o, P7q, P7t

### Step 11 - Lists Hub screen + route registration + tap wiring

- Files: `apps/mobile/app/(tabs)/lists.tsx`, `apps/mobile/app/_layout.tsx`, `apps/mobile/src/components/SearchResults.tsx`, `apps/mobile/src/components/FeedCard.tsx`
- Change: Replace the placeholder with the Hub (SegmentedControl Featured/Following/Trending/Friends + a horizontal Featured-by-Legible rail above algorithmic Featured; `ListCard`s via `useQuery`; empty-state-safe). Register `lists/new`, `lists/[id]`, `lists/[id]/edit` in the stack. Point `SearchResults` + `FeedCard` list taps at `listHref(id)`.
- Reuses: `SegmentedControl`, `rankings.ts` API, `listHref`
- Acceptance link: P7p, P7u

### Step 12 - List Detail screen

- Files: `apps/mobile/app/lists/[id]/index.tsx`
- Change: Header (title/creator/description/save·comment·share counts), List·Map segmented control (Map shown only when ≥ 2 items have lat/lng), ranked items with notes + per-item Save (passes `sourceRankingId`), like/save list, share sheet (`Share` API), one-level `CommentThread`, primary Make My Version button, tombstone banner when `sourceDeleted`.
- Reuses: `CommentThread`, `ListMap`, `engagement.ts`, `rankings.ts`
- Acceptance link: P7r, P7s, P7t

### Step 13 - Create / Edit ranking screens

- Files: `apps/mobile/app/lists/new.tsx`, `apps/mobile/app/lists/[id]/edit.tsx`
- Change: Title/description/category/visibility picker, optional cover via the Phase-2 upload, add items via Phase-3 item search, `RankingItemsEditor` up/down reorder, Publish → `POST /rankings` (+ `PATCH /reorder`) / edit → `PATCH /rankings/:id`. Invalidate Hub + detail queries.
- Reuses: `RankingItemsEditor`, `media.ts`, `items.ts`, `forms.tsx`
- Acceptance link: P7q

### Step 14 - Mobile tests

- Files: `apps/mobile/src/__tests__/lists.test.tsx`
- Change: RNTL — Hub renders the four tabs + Featured-by-Legible rail (P7p); `CollageCover` fallback when no cover (P7o); create + up/down reorder calls the API (P7q); List Detail shows header/items/Make My Version + save-each passes `sourceRankingId` (P7r); Map control hidden at <2 geo and shown at ≥2 with mocked `react-native-maps` (P7s/P7t); list tap routes to `/lists/[id]` (P7u).
- Reuses: existing RNTL setup + mocks
- Acceptance link: P7o, P7p, P7q, P7r, P7s, P7t, P7u, P7v

### Step 15 - Completion sweep

- Files: `features/phase-7-lists-and-rankings/{NEXT_SESSION,VERIFY}.md`, `CURRENT.md`
- Change: Run the full 17-command verifier + diff-reviewer over the whole diff; fix findings or move them back into this PLAN; tick P7x; flip status to `done`.
- Reuses: `verifier` + `diff-reviewer` subagents
- Acceptance link: P7x

## Test Plan

| Test file or command | Coverage | Acceptance link |
| --- | --- | --- |
| `packages/validators/src/__tests__/ranking.test.ts` | Ranking DTO accept/reject + Equals parity | P7a |
| `packages/analytics/src/__tests__/captor.test.ts` | Four new emit helpers fire correct names/props | P7n |
| `supabase/scripts/db-assert-lists.sql` | RLS policy bodies + functions/trigger/column exist | P7h, P7l, P7w |
| `supabase/scripts/test-lists-rls.sql` | Visibility matrix, make-my-version + tombstone, hub scoping, save attribution, idempotent add, owner-only edit/delete | P7b/c/e/f/g/h/i/j/k/l/m |
| `supabase/scripts/test-lists-reorder.sql` | Transactional unique+contiguous positions; ownership + permutation rejects | P7d |
| `supabase/scripts/functions-boot-smoke.sh` (`test:functions-boot`) | `rankings` worker boots, no 503 | P7g |
| `apps/mobile/src/__tests__/lists.test.tsx` | Hub+rail, collage, create/reorder, detail+make-my-version+save-each, map gating, routing | P7o–P7v |
| `pnpm run lint && pnpm run typecheck && pnpm run format:check && pnpm run test` | Repo-wide green, no `any` | P7a, P7x |

## Verification Sequence

Run in this order during `/goal` (mirrors `VERIFY.md`):

1. `pnpm install --frozen-lockfile`
2. `pnpm -r list`
3. `pnpm run lint`
4. `pnpm run typecheck`
5. `pnpm run format:check`
6. `pnpm run test`
7. `pnpm --filter @legible/validators run test`
8. `pnpm --filter @legible/analytics run test`
9. `pnpm --filter @legible/types run typecheck`
10. `pnpm --filter mobile run test`
11. `pnpm --filter supabase run typecheck`
12. `pnpm --filter supabase run check:vendor-sync`
13. `pnpm --filter supabase run db:reset`
14. `pnpm --filter supabase run db:assert-lists`
15. `pnpm --filter supabase run test:lists-rls`
16. `pnpm --filter supabase run test:lists-reorder`
17. `pnpm --filter supabase run test:functions-boot`

Manual (not run by the verifier; surfaced at `/handoff`): `M-lists-e2e`,
`M-map-device` (gated on **B-eas-dev-build**), `M-supabase-services-up`.

## Rollback Plan

- Drop the two migrations (`20260530000028`, `20260530000029`) — this restores the
  baseline `rankings`/`ranking_items` public-or-owner SELECT policies and removes the
  trigger/functions/column. Delete `supabase/functions/rankings/**` and its tsconfig
  excludes. Revert the engagement save extension (the `sourceRankingId` branch). The
  RLS rewrite is the only change to an existing read path; `test:lists-rls` gates it,
  and the Phase-5/6 RLS gates confirm no regression. Mobile reverts to the Lists
  placeholder + `listHref()` stub.

## Deferred Work

- Server-composited collage / share-card images (`share-cards-public`).
- Share-count tracking (no shares table in MVP; detail returns `shareCount: 0`).
- Per-ranking-item photo galleries; map clustering/directions; list co-editing.
- Admin `featured_by_legible` curation UI (Phase 11); public `apps/web` list pages
  (Phase 11).
- Full EAS build / TestFlight pipeline (Phase 12); **B-eas-dev-build** keeps
  `M-map-device` manual until a minimal dev build exists.
