---
feature: phase-7-lists-and-rankings
turn: 10
status: done
last_run_at: 2026-05-30T16:45:00Z
---

# NEXT_SESSION: phase-7-lists-and-rankings

## What Was Done This Iteration

**Turn 10 — PLAN Step 14 (RNTL tests) + Step 15 (completion sweep). DONE — 24/24.**

- `src/__tests__/lists.test.tsx` (8 tests): Hub 4 tabs + editorial rail (P7p),
  CollageCover fallback (P7o), create + up/down reorder → publish order (P7q),
  List Detail header/items + save-each `sourceRankingId` + Make My Version → clone
  nav (P7r), List·Map gating hidden <2 geo / shown ≥2 + pin tap → item detail
  (P7s/P7t), feed-card "View list" → `/lists/[id]` (P7u). → **ticked P7o–v**.
- **Completion sweep:** full **17-command verifier ALL PASS**; **diff-reviewer**
  first returned **BLOCK** on a real HIGH (the engagement save path trusted a
  client-forged `source_user_id`/`source_activity_id` when `sourceRankingId` was
  non-viewable) + MEDIUM (no automated coverage) + LOW (redundant subquery). All
  three **fixed**: the save-from-list attribution is now derived by a new
  SECURITY DEFINER `list_save_source(viewer, ranking)` SQL function (returns the
  creator + created_list event, or NULLs when not viewable — the runtime drops
  client source unconditionally and only honors the function's output);
  `test-lists-rls` proves the viewable + non-viewable (forged-rejected) paths;
  `make_my_version` folds the visibility lookup into one SELECT. **diff-reviewer
  re-review → PASS** (no actionable findings). → **ticked P7x**.

---

**Turn 9 — PLAN Step 13 (Create + Edit ranking screens).**

- `app/lists/new.tsx` — the full create flow (P7q): title, description, category
  pills (12), visibility pills, optional cover via the Phase-2 upload, add items
  via Phase-3 item search, up/down reorder + remove (RankingItemsEditor), Publish
  → `createRanking` → opens the new list.
- `app/lists/[id]/edit.tsx` — owner-only edit: pre-fills from `getRanking`, edits
  metadata + up/down reorder of existing items, Save → `updateRanking`
  (+ `reorderRanking` when the order changed). Item add/remove on a published list
  is **deferred** (no DELETE-item endpoint); create is the full item-building flow.
- Made `RankingItemsEditor.onRemove` **optional** (omitted in edit → no ✕, since
  removal needs a delete endpoint; present in create → local removal before
  publish).
- **Verified:** mobile typecheck/lint (after eslint --fix)/test (10 suites/38)/
  prettier all green. All four mobile surfaces (Hub/Detail/Create/Edit) built; no
  new ticks — the RNTL tests that tick P7o–v are Step 14. 15/24.

---

**Turn 8 — PLAN Step 12 (the List Detail screen).**

- `app/lists/[id]/index.tsx`: header (collage/cover + title + creator), description,
  source attribution + **tombstone** (sourceDeleted), save/comment/share counts,
  like-list + save-list + **Share** sheet + owner **Edit**, primary **Make My
  Version** (→ navigates to the clone), the **List·Map** toggle (shown only when
  `mapEnabled(items)` — ≥2 geo — H8) rendering `ListMap` pins (H9) or the ranked
  items list with notes + **per-item Save** (`sourceRankingId` → server-derived
  O4 `save_from_list`), and the one-level **CommentThread** (reused from Phase 5).
- **DTO add:** `RankingDetail.activityEventId` (the list's `created_list` event) —
  so the like + comment thread reuse the Phase-5 post/engagement machinery
  (`fetchPost(activityEventId)` for the thread; `createComment`/`likePost` against
  it). Added across `@legible/types`, `@legible/validators` (+ Equals/accept
  test), and the runtime `getDetail`; re-vendored `_shared`.
- Item / map-pin taps open the rate flow (the item-detail surrogate, matching the
  Phase-6 title/place tap convention).
- **Verified:** vendor:shared + types/validators/supabase typecheck + validators
  test (114) + check:vendor-sync; mobile typecheck/lint (after eslint --fix
  import/order)/test (10 suites/38)/prettier; **test:functions-boot all 9 boot**.
  No new ticks — the screen's RNTL tests (P7r/s/t) land in Step 14. 15/24.

---

**Turn 7 — PLAN Step 10b (maps + ListMap) + Step 11 (Hub + routing + tap rewiring).**

- **`react-native-maps@1.20.1`** installed into `apps/mobile` (Expo SDK 54 pin);
  `pnpm install --frozen-lockfile` passes. `ListMap.tsx` — isolated `MapView` +
  `Marker` + `Callout` (pins at lat/lng, "View details" → item detail) + pure
  `geoItems()` / `mapEnabled()` (H8 ≥2-geo gate) / `MAP_MIN_GEO_ITEMS`.
  `jest.setup.ts` mocks `react-native-maps` (MapView/Marker/Callout → Views that
  keep testIDs + onPress). No `app.json` change needed (Apple Maps autolinks,
  pins-only needs no key/permission).
- **Lists Hub** (`app/(tabs)/lists.tsx`, replaced the placeholder): 4-tab
  SegmentedControl (Featured/Following/Trending/Friends) + the editorial
  **Featured by Legible** rail (horizontal, above algorithmic Featured, Featured
  tab only) + `ListCard`s via `useQuery(getListsHub)`, empty-state-safe.
- **Routing:** registered `lists/[id]/index`, `lists/[id]/edit`, `lists/new` in
  `app/_layout.tsx`. **P7u rewiring:** `search.tsx` `onList` → `listHref(r.id)`;
  `FeedCard.tsx` ranking cards gain a "View list" action → `listHref(rankingId)`.
- **PLAN update:** added `app/(tabs)/search.tsx` + `src/__tests__/search.test.tsx`
  to Allowed Files (the test is the verification mirror of the allowed search.tsx
  rewiring); updated its Lists-tap assertion from the `/lists` stub to
  `/lists/[id]` (now passing).
- **Verified:** mobile typecheck/lint/test (10 suites / 38) + prettier all green;
  frozen-lockfile OK. No new ticks — the Hub/Map/rewiring tick with their RNTL
  tests in Step 14 (P7u's search path is already asserted). 15/24.

The List Detail (Step 12) + Create/Edit (Step 13) screens consume `ListMap` +
`RankingItemsEditor`; Step 14 writes the RNTL tests → ticks P7o–v.

---

**Turn 6 — PLAN Step 9 (mobile API/routes/captor) + Step 10a (non-map primitives).**

- **PLAN update:** added `apps/mobile/app/(tabs)/search.tsx` to Allowed Files (the
  Lists-search `onList` tap rewiring for P7u; edited in Step 11, not this turn).
- **Step 9:** `src/api/rankings.ts` (getListsHub / getRanking / create / update /
  delete / addItems / reorder / makeMyVersion); `src/api/engagement.ts` `savePost`
  +`sourceRankingId`; `src/routes.ts` — `listHref(id?)` (backward-compatible: no
  id → hub so the unedited search.tsx still compiles; with id → real
  `/lists/[id]`) + `listNewHref()` + `listEditHref(id)`; `src/analytics/captor.ts`
  re-exports the 4 new emit helpers (single-import-point convention).
- **Step 10a:** `CollageCover.tsx` (H6/P7o — cover or a deterministic 1/2-up/2×2
  grid from top thumbnails, placeholder tile for image-less items),
  `ListCard.tsx` (Hub/rail card: collage + title + creator + counts),
  `RankingItemsEditor.tsx` (H2 up/down reorder + remove, no drag lib).
- **Verified:** mobile typecheck exit 0 (fixed an `exactOptionalPropertyTypes`
  slip — `CollageCover.coverImageUrl?: string | undefined` to accept the
  summary's optional URL), lint clean, **mobile test 10 suites / 38 (existing
  unbroken)**, prettier clean (after --write ListCard). No new ticks — the
  primitives are wired into screens (Steps 11–13) and tested (Step 14). 15/24.

The `react-native-maps` dep + `ListMap` + the jest mock + `app.json` are deferred
to next turn (Step 10b) alongside the Hub screen (Step 11).

---

**Turn 5 — PLAN Step 8 (the engagement save extension → `save_from_list`).**

- Extended the `engagement` save path: `SaveRequest` already carried
  `sourceRankingId` (turn 1); now `engagement/{types,handlers,runtime}.ts` use it.
  `runtime.createSave`, for an **item** save with `sourceRankingId`, derives
  `source_user_id` (the list creator) + `source_activity_id` (the list's
  `created_list` event) **server-side**, gated by `can_view_target('ranking')` —
  never trusting the client (closes the Phase-5 `B-save-attribution-server-derive`
  gotcha for the list path). The handler emits `save_from_list` when attribution
  was applied (else falls back to `save_from_friend_activity`).
- Added the **P7m** assertion to `test-lists-rls.sql`: the created_list event for
  a ranking is unique (so the derived `source_activity_id` is unambiguous), a save
  with the derived attribution is recorded, and a duplicate (user,item) save is
  rejected (idempotency).
- **Verified:** vendor:shared + supabase typecheck + check:vendor-sync OK;
  `test:lists-rls` exit 0 (P7m PASS — fixed a `max(uuid)` slip → two selects);
  `test:functions-boot` all 9 boot (engagement re-boots with the new code);
  `@legible/analytics` test green (emitSaveFromList spy-tested); `test:feed-rls`
  PASS (no save/engagement regression); prettier clean. **Ticked P7m, P7n, P7w →
  15/24.** The entire backend is now closed.

Remaining = the mobile UI (Steps 9–14, P7o–v) + the completion sweep (P7x). Formal
verifier + diff-reviewer run at the sweep.

---

**Turn 4 — PLAN Steps 6–7 (seed §9 + the `rankings` edge function).**

- **Step 6 (seed §9):** a public `NYC Date Night Map` ranking (Jake) with the 2
  geo items + 1 more (the List·Map demo, ≥2 lat/lng → H8/H9) + a make-my-version
  clone (Sophie clones Jake's Sci-Fi list, `source_ranking_id` kept → H4 demo).
  Each new ranking has ≥3 items (db:assert-seed P1o still passes; 7 rankings now).
- **Step 7 (the `rankings` edge fn, ports pattern):** tsc-checked `types.ts` +
  `handlers.ts` (create [emits `list_created` + first-ever `first_list_created`],
  edit, delete, GET detail, add-items, reorder, make-my-version [emits
  `list_view_to_make_my_version`], hub [folds the featured-by-Legible rail into
  the one `ListsHubResponse`]); Deno-glue `index.ts` (router) + `runtime.ts`
  (service-client gateway: cover attach via the Phase-2 media path +
  storage.getPublicUrl, can_view_target-gated detail hydration with
  counts/items/lat-lng/viewerState/tombstone, rpc reorder_ranking/make_my_version/
  rankings_hub/featured_legible_lists). Added the 2 Deno-glue excludes to
  `functions/tsconfig.json`; re-vendored `_shared` (41 files in sync).
- **Verified:** supabase typecheck exit 0 (fixed 2 `exactOptionalPropertyTypes`
  errors — map ranking-item `note` with a conditional spread, not `undefined`);
  check:vendor-sync OK; db:reset clean; db:assert-seed exit 0 (7 rankings, each
  ≥3 items); db:assert-lists / test:lists-rls / test:lists-reorder still PASS;
  **test:functions-boot — all 9 fns boot incl. `✓ rankings`**; prettier clean
  (after --write on runtime/types). **Ticked P7g → 12/24.**

P7n's rankings-half (3 of 4 events) emits server-side now; P7n ticks at Step 8
when `save_from_list` fires. Formal verifier + diff-reviewer stay deferred to the
completion sweep.

---

**Turn 3 — PLAN Step 5 (the three psql proof scripts) + a `make_my_version` SQL fn.**

- Added `make_my_version(p_viewer, p_source_id)` to migration `0029` (SECURITY
  DEFINER): can_view-gated clone that copies title/desc/category + every
  ranking_item (item/position/note), records `source_ranking_id` +
  `source_ranking_title`, defaults the clone to `public`; the 0028 trigger gives
  the clone its own `created_list` event. Moving the clone into SQL (vs. only the
  edge runtime) makes P7i/P7j directly provable + keeps the clone atomic.
- **`db-assert-lists.sql`** — asserts the 0028/0029 objects exist and the
  rewritten SELECT policies reference `can_view`.
- **`test-lists-reorder.sql`** (P7d) — valid permutation → unique+contiguous
  `1..n`; non-owner rejected + order intact; wrong-size/duplicate/unknown-id all
  rejected.
- **`test-lists-rls.sql`** (P7b/c/e/f/h/i/j/k/l) — created_list one-per-ranking +
  visibility mirrored; unique-constraint idempotency; can_view RLS matrix
  (stranger=public only, friend=+friends, owner=+private; items scoped too);
  owner-only edit (non-owner 0 rows); hub featured/following/friends scoping;
  featured-by-legible rail; make_my_version clone+copy+independence+gate;
  owner-only delete cascade + clone tombstone (source null, snapshot kept).
- 3 `supabase/package.json` script entries (`db:assert-lists`, `test:lists-rls`,
  `test:lists-reorder`).
- **Verified:** `db:reset` clean (re-applied 0029 w/ make_my_version); all 3 new
  gates PASS; regression spot-check (db:assert-seed, test:feed-rls,
  test:search-rls, test:social-rls, test:ratings-rls) PASS; prettier on
  package.json clean. **Ticked P7b/c/d/e/f/h/i/j/k/l → 11/24.**

P7g/P7m/P7n need the edge functions (Steps 7–8); P7w holds until test-lists-rls
adds the save-from-list attribution assertion (Step 8). Formal verifier +
diff-reviewer stay deferred to the completion sweep.

---

**Turn 2 — PLAN Steps 3–4 (the two migrations + the coupled seed dedup).**

- **Step 3 (migration `0028_rankings_rls_and_activity.sql`):** (a) `can_view` RLS
  rewrite on `rankings` + `ranking_items` SELECT (was baseline public-or-owner —
  the friends-list privacy gap; mirrors the Phase-4 `0022` ratings rewrite);
  (b) `sync_ranking_activity` trigger (AFTER INSERT/UPDATE on `rankings`) — one
  `created_list` activity_events row per ranking, visibility mirrored on a
  visibility change, FK-cascade on delete; (c) `source_ranking_title` snapshot
  column for the tombstone.
- **Step 4 (migration `0029_rankings_functions.sql`):** `reorder_ranking(p_viewer,
  p_ranking_id, p_item_ids[])` (ownership + permutation check, two-phase
  `+1000000` offset → renumber `1..n`; atomic, no constraint change),
  `ranking_engagement(ranking, since)` (saves+likes+comments on the list),
  `rankings_hub(viewer, tab, lim)` (4 `can_view`-scoped tabs; Trending = 14-day
  window; Featured/Trending exclude own), `featured_legible_lists(viewer, lim)`.
- **Coupled seed change (`seed.sql`):** removed the manual `created_list` inserts
  (lines 261–268) — the new trigger now produces them (verified exactly 5, one per
  seeded ranking). Their fixed ids (`0ac10001-…`) were unreferenced, so this is
  safe; the dependent seeded likes/comments/saves all join on rating events.
- **Verified this turn:** `db:reset` clean (29 migrations + seed); smoke — 5
  `created_list` events, `reorder_ranking`/`rankings_hub`/`featured_legible_lists`
  + `source_ranking_title` all present; **full existing-gate regression PASS** (14
  SQL gates: schema/seed/feed/feed-rls/fyp/search/search-rls/search-relevance/
  social/social-rls/ratings/ratings-rls/media/media-rls — exit 0). No prior-phase
  regression from the RLS rewrite or the trigger.

This is an **infrastructure turn**: the backend acceptance items it underpins
(P7b/d/h/k/l + c/e/f/g/i/j/m) are ticked next turn once **Step 5** lands their
proof scripts (`db-assert-lists`, `test-lists-rls`, `test-lists-reorder`).

---

**Turn 1 — PLAN Steps 1–2 (pure-TS foundation; no stack needed).**

- **Step 1 (P7a) — shared DTOs + validators.** `@legible/types` `ranking.ts`:
  added the §18 Lists/Rankings DTOs (`RankingItemInput`, `CreateRankingRequest`,
  `UpdateRankingRequest`, `AddRankingItemsRequest`, `ReorderRankingRequest`,
  `RankingCounts`, `RankingItemView`, `RankingSummary`, `RankingSourceRef`,
  `RankingViewerState`, `RankingDetail`, `ListsHubResponse` + `LISTS_HUB_TAB_VALUES`/
  `ListsHubTab`, `MakeMyVersionResponse`) reusing `ItemPreview`/`PublicProfile`; added
  `source_ranking_title: string | null` to the `Ranking` row (the tombstone snapshot
  column the Step-3 migration adds). `@legible/validators` `ranking.ts`: Zod schemas
  for all of them + bounds (`MAX_RANKING_TITLE_LENGTH` 200 / `…DESCRIPTION` 2000 /
  `…NOTE` 500 / `MAX_RANKING_ITEMS` 100). Added `sourceRankingId?` to
  `SaveRequest`/`SaveRequestSchema` (the server-derived list attribution). Index
  exports + `fixtures.ts` `rankingFixture` updated for the new column. New
  `__tests__/ranking.test.ts` (19 tests): inline `Equals<A,B>` markers for all 14
  DTOs (parity holds under `exactOptionalPropertyTypes`, no Phase-3-style deferral) +
  accept/reject (missing/blank/too-long title, bad visibility/category, over-long
  note, empty/non-array `itemIds` reorder, empty add-items, 4 hub tabs + rejects,
  tombstone detail, make-my-version).
- **Step 2 (P7n analytics-half) — events.** `@legible/analytics`: added
  `first_list_created` (O2), `list_created` (O3, `{category|null,itemCount,visibility}`),
  `save_from_list` (O4, `{sourceRankingId,itemId}`), `list_view_to_make_my_version`
  (O4) to the union + `emit*` helpers; `captor.test.ts` +5 spy tests. The emit path
  exists + is spy-tested, but **P7n stays unticked** until the Step-7/8 edge handlers
  actually fire these server-side (mirrors Phase-6 P6q).

Per the Phase 3–6 backend-first precedent, the formal verifier + diff-reviewer are
**deferred to the completion-sweep turn** (the SQL/edge/mobile halves aren't built, so
the stack-dependent VERIFY commands can't pass yet). Inline gates were run instead.

## Acceptance Progress

- [x] P7a — Ranking DTOs + Zod validators compile (no `any`) with accept/reject tests. **(turn 1)**
- [x] P7b — `POST /rankings` creates list + one `created_list` activity (H1). **(turn 3 — trigger)**
- [x] P7c — `POST /rankings/:id/items` appends, idempotent on `(ranking_id,item_id)` (H1). **(turn 3)**
- [x] P7d — `PATCH /rankings/:id/reorder` transactional, unique+contiguous positions (H2). **(turn 3)**
- [x] P7e — `PATCH /rankings/:id` owner-only edit, 403 otherwise. **(turn 3 — RLS)**
- [x] P7f — `DELETE /rankings/:id` owner-only, cascades, clone `source_ranking_id`→null (H4 edge). **(turn 3)**
- [x] P7g — `GET /rankings/:id` detail with counts/items/notes/viewerState, visibility-scoped (H3/H5). **(turn 4 — `rankings` edge fn)**
- [x] P7h — RLS rewrite `can_view`-scoped; non-friend can't read a friends list (H5/M2). **(turn 3 — headline)**
- [x] P7i — `make-my-version` clones viewable source w/ attribution, independently editable (H4). **(turn 3 — make_my_version fn)**
- [x] P7j — Deleted-source tombstone: clone loads with `sourceDeleted: true` (H4 edge). **(turn 3 — snapshot)**
- [x] P7k — `GET /rankings/hub?tab=…` scopes Featured/Following/Trending/Friends (H5). **(turn 3)**
- [x] P7l — Featured-by-Legible rail = `featured_by_legible=true`, empty-state-safe (H7). **(turn 3)**
- [x] P7m — Save-each-item records server-derived source attribution + `save_from_list` (H3/O4). **(turn 5)**
- [x] P7n — `first_list_created`/`list_created`/`save_from_list`/`list_view_to_make_my_version` fire (O2/O3/O4). **(turn 5 — all 4 emit server-side)**
- [x] P7o — Collage cover fallback from top item thumbnails when no cover (H6). **(turn 10)**
- [x] P7p — Lists Hub screen: exact 4 tabs + editorial rail above algorithmic Featured (H5/H7). **(turn 10)**
- [x] P7q — Create/Edit flow: title/desc/category/visibility/cover/item-search/up-down reorder (H1/H2). **(turn 10)**
- [x] P7r — List Detail screen: header/counts/items+notes/save-each/comments/share/Make My Version (H3/H4). **(turn 10)**
- [x] P7s — List·Map control: Map enabled only when ≥2 items have lat/lng, else hidden (H8). **(turn 10)**
- [x] P7t — Map pins items at lat/lng, bottom sheet title/thumbnail, tap→item detail (H9). **(turn 10)**
- [x] P7u — `listHref(id)` + routing resolve to real `app/lists/[id]` (replaces /lists stub). **(turn 10)**
- [x] P7v — RNTL tests cover hub/collage/create-reorder/detail-make-my-version-save/map-gating. **(turn 10)**
- [x] P7w — psql scripts `db-assert-lists` + `test-lists-rls` (now incl. save-from-list attribution) + `test-lists-reorder` pass. **(turn 5)**
- [x] P7x — Completion sweep: full VERIFY green, no regression, diff-reviewer PASS. **(turn 10)**

## Verification Evidence

**Turn 10 completion sweep — full VERIFY set, ALL 17 PASS:**

```text
1  pnpm install --frozen-lockfile                  ✓
2  pnpm -r list                                    ✓
3  pnpm run lint                                   ✓
4  pnpm run typecheck                              ✓
5  pnpm run format:check                           ✓
6  pnpm run test                                   ✓
7  @legible/validators test                        ✓ (114)
8  @legible/analytics test                         ✓
9  @legible/types typecheck                        ✓
10 mobile test                                     ✓ (11 suites / 46; lists.test 8 new)
11 supabase typecheck                              ✓
12 supabase check:vendor-sync                      ✓
13 supabase db:reset                               ✓ (29 migrations + seed)
14 supabase db:assert-lists                        ✓
15 supabase test:lists-rls                         ✓ (incl. list_save_source +/− paths)
16 supabase test:lists-reorder                     ✓
17 supabase test:functions-boot                    ✓ (all 9 fns boot)
```

Manual checks (carry to /handoff, do not block): M-lists-e2e, M-map-device
(gated on B-eas-dev-build), M-supabase-services-up.

## Diff Review Evidence

```text
Completion-sweep diff-reviewer (whole Phase-7 diff) → BLOCK first pass:
  HIGH   engagement/runtime.ts createSave — client-forged source_user_id/
         source_activity_id honored when sourceRankingId non-viewable.
  MEDIUM no automated coverage of that negative attribution path.
  LOW    make_my_version redundant visibility subquery.
All fixed (list_save_source SQL fn + runtime drops client source + test-lists-rls
negative-path proof + db-assert-lists existence check + make_my_version one-SELECT).
diff-reviewer RE-REVIEW → PASS — "No actionable findings. The three prior BLOCK
items are resolved." (1 LOW doc-nit: PLAN 0029 row didn't name list_save_source —
fixed; non-blocking.)
```

## Older inline gates

```text
# turn 9 (Create + Edit screens)
pnpm --filter mobile run typecheck/lint/test → exit 0 (10 suites / 38; after eslint --fix)
prettier --check <new.tsx, [id]/edit.tsx, RankingItemsEditor.tsx> → clean

# turn 8 (List Detail + RankingDetail.activityEventId)
vendor:shared + types/validators/supabase typecheck + validators test (114) + vendor-sync → OK
pnpm --filter mobile run typecheck/lint/test → exit 0 (10 suites / 38; after eslint --fix)
pnpm --filter supabase run test:functions-boot → all 9 boot (rankings re-vendored)
prettier --check <changed files> → clean (after --write List Detail)

# turn 7 (maps + ListMap + Hub + routing/tap rewiring)
pnpm install --frozen-lockfile      → exit 0 (react-native-maps@1.20.1 in lockfile)
pnpm --filter mobile run typecheck  → exit 0 (react-native-maps types OK)
pnpm --filter mobile run lint        → exit 0 (after eslint --fix import/order)
pnpm --filter mobile run test        → 10 suites / 38 (search Lists-tap → /lists/[id])
prettier --check <changed mobile files> → clean

# turn 6 (mobile API/routes/captor + non-map primitives)
pnpm --filter mobile run typecheck → exit 0 (fixed CollageCover exactOptional prop)
pnpm --filter mobile run lint       → exit 0
pnpm --filter mobile run test       → 10 suites / 38 tests (existing unbroken)
prettier --check <changed mobile files> → clean (after --write ListCard)

# turn 5 (engagement save extension)
pnpm --filter supabase run vendor:shared / typecheck / check:vendor-sync → all OK
pnpm --filter supabase run test:lists-rls       → P7m PASS (+ all prior), exit 0
pnpm --filter supabase run test:functions-boot  → all 9 boot (engagement re-booted)
pnpm --filter @legible/analytics run test       → green (emitSaveFromList spy-tested)
pnpm --filter supabase run test:feed-rls        → PASS (no save/engagement regression)
prettier --check engagement/*.ts                → clean

# turn 4 (seed §9 + rankings edge fn)
pnpm --filter supabase run typecheck          → exit 0 (rankings handlers/types, no any)
pnpm --filter supabase run check:vendor-sync  → OK (41 files in sync)
pnpm --filter supabase run db:reset           → exit 0 (seed §9)
pnpm --filter supabase run db:assert-seed     → exit 0 (7 rankings, each ≥3 items)
pnpm --filter supabase run db:assert-lists / test:lists-rls / test:lists-reorder → PASS
pnpm --filter supabase run test:functions-boot → all 9 boot incl. ✓ rankings
prettier --check rankings/*.ts                → clean (after --write)

# turn 3 (psql proofs)
pnpm --filter supabase run db:reset           → exit 0 (re-applied 0029 w/ make_my_version)
pnpm --filter supabase run db:assert-lists    → PASS
pnpm --filter supabase run test:lists-reorder → P7d.1/2/3 PASS
pnpm --filter supabase run test:lists-rls     → P7b,P7c,P7h,P7e,P7k,P7l,P7i,P7f/P7j all PASS
regression spot-check (exit 0): db:assert-seed, test:feed-rls, test:search-rls,
                                test:social-rls, test:ratings-rls
prettier --check supabase/package.json        → clean

# turn 2 (migrations + regression)
pnpm --filter supabase run db:reset                  → exit 0 (29 migrations + seed clean)
smoke psql                                            → created_list events=5, rankings=5,
                                                         reorder_ranking/rankings_hub/featured_legible_lists
                                                         + source_ranking_title all present
existing-gate regression (14 gates, exit 0):
  db:assert-schema, db:assert-seed, db:assert-feed, test:feed-rls, test:fyp,
  db:assert-search, test:search-rls, test:search-relevance, db:assert-social,
  test:social-rls, db:assert-ratings, test:ratings-rls, db:assert-media, test:media-rls
  → no prior-phase regression from the can_view RLS rewrite or the trigger

# turn 1 (pure TS)
pnpm --filter @legible/types run typecheck          → exit 0
pnpm --filter @legible/validators run typecheck     → exit 0 (inline Equals markers compile)
pnpm --filter @legible/validators run test          → exit 0 (5 files, 114 tests; ranking.test 19 new)
pnpm --filter @legible/analytics run test           → exit 0 (18 tests; +5 Phase-7)
pnpm run typecheck                                   → exit 0 (all workspaces incl. mobile + supabase fns)
pnpm run lint                                        → exit 0
pnpm exec prettier --check <changed files>           → clean (after --write on ranking.test.ts)
```

## Diff Review Evidence

```text
Deferred to the completion-sweep turn (Phase 3–6 backend-first precedent): the
SQL/edge/mobile halves are not built, so a whole-diff review now would be premature.
Per-turn inline gates stand in until then.
```

## Decisions Made This Iteration

- **Hub response folds the featured-by-Legible rail in** — `GET /rankings/hub`
  returns `{ tab, lists, featuredByLegible }` in one call (no separate rail
  endpoint), so the mobile Hub fetches both at once.
- **Cover via media** — runtime attaches a `role='cover'` media_attachment
  (ownership-checked) + sets `cover_image_url` from `storage.getPublicUrl`; the
  no-cover case is the client-rendered collage (P7o).
- **`make-my-version` = a SECURITY DEFINER SQL function** `make_my_version()` (in
  0029), not only edge-runtime logic — makes the clone atomic + can_view-gated and
  makes P7i/P7j SQL-provable; the edge runtime (Step 7) just rpc's it + emits the
  O4 event. Clone defaults to `public` (project list default); the UI prefixes the
  title before publish.
- **`created_list` = DB trigger** (not handler-written): `sync_ranking_activity`
  fires on any ranking INSERT (edge fn, psql fixture, or seed), so the feed event +
  one-per-ranking invariant are provable in SQL (P7b). This forced removing the
  seed's manual `created_list` inserts — their fixed ids were unreferenced, so safe.
- **Reorder = two-phase `+1000000` offset** inside `reorder_ranking()`: the offset
  band never overlaps the final `1..n`, so even the non-deferrable
  `unique(ranking_id, position)` constraint sees no transient collision — atomic
  with no constraint change.
- **Trending window = 14 days**; engagement = saves(ranking) + likes + comments on
  the list's `created_list` post (`ranking_engagement`). Featured/Trending exclude
  the viewer's own lists; all four tabs `can_view`-scoped.
- `Ranking` row gains `source_ranking_title` (clone-time snapshot) so the tombstone
  survives the source delete (`source_ranking_id` FK is `ON DELETE SET NULL`).
- `RankingItemView` is **flat** (`itemId/title/imageUrl?/category/locationLat?/
  locationLng?/position/note?`) rather than nesting `ItemPreview`, so the Map (needs
  lat/lng + title + thumbnail) and list rows read it directly.
- `RankingCounts.shares` is always 0 (no shares table in MVP — share button opens the
  OS sheet; deferred).
- `list_created.category` is `Category | null` (a mixed-category list has no category).
- P7n analytics-half landed but stays unticked until Steps 7–8 emit the events
  server-side (the event must fire from the right surface to satisfy O2/O3/O4).

## Blockers / Open Questions

- **B-eas-dev-build** (carry-forward) — the Map surface needs an EAS dev build; live
  render (`M-map-device`) stays manual. Not a turn blocker (RNTL mocks the module).
- None blocking turn 2.

## Next Paste-Prompt

```text
/loop /goal features/phase-7-lists-and-rankings/ACCEPTANCE.md is fully satisfied, all required automated commands in features/phase-7-lists-and-rankings/VERIFY.md pass, no files outside features/phase-7-lists-and-rankings/PLAN.md Allowed Files are modified, diff-reviewer returns PASS, and NEXT_SESSION.md is updated with evidence or stop after 20 turns
```

**Phase 7 handed off 2026-05-30** — 24/24, verifier ALL PASS (17/17, re-run at
handoff), diff-reviewer whole-diff PASS. Durable state updated (PROJECT_STATE /
DECISIONS / KNOWN_GOTCHAS / ROADMAP Phase 7 → done; `active` cleared). The next
feature per ROADMAP is **Phase 8 (profile identity)**:

```text
/scope-feature features/phase-8-profile-identity
```
