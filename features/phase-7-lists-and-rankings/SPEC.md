# SPEC: phase-7-lists-and-rankings

Phase 7 of the Legible Life ROADMAP. Makes custom rankings first-class social
objects end-to-end: create / edit / reorder, a rich List Detail with **Make My
Version**, a four-tab Lists Hub with the editorial **Featured by Legible** rail,
a generated-collage cover fallback, and a **List · Map** toggle. Satisfies
project ACCEPTANCE **H1–H9** plus partial **O2/O3/O4**
(`first_list_created`, `list_created`, `list_view_to_make_my_version`,
`save_from_list`).

Depends on Phases 3 (items + rate flow), 4 (`can_view` / social graph), 5
(feed cards, comments/likes/saves, post detail, engagement edge fn), 6 (search
`search_lists`, the `listHref()` stub this phase replaces).

## Problem

The data model has carried `rankings` / `ranking_items` since Phase 1 and the
feed already renders `created_list` cards, but there is **no way to create,
edit, reorder, view, clone, or browse a list** in the product. The Lists tab is
a `PlaceholderScreen`; Phase-6 Lists-search taps dead-end at `/lists`
(`listHref()` stub). Rankings are the app's headline "first-class social
object" (like / comment / save / share / make-my-version) and the supply side
of FYP and the Lists Hub — without them the discovery loop and the profile's
"lists that define your taste" story are both empty. This phase ships the full
rankings vertical on top of the existing schema and engagement plumbing.

## Goals

- A user can **create** a ranking (title, optional description, category,
  visibility, optional cover, initial items) and have it land on their profile,
  in friends' feeds (via the existing `created_list` activity), and in the Lists
  Hub — all within the existing visibility rules.
- A user can **reorder** a ranking's items and the new order persists
  **transactionally** (positions stay unique and contiguous).
- A user can **edit** (title / description / category / visibility / cover /
  add items) and **delete** their own rankings; non-owners get 403.
- **List Detail** is a complete social surface: creator, description,
  save/comment/share counts, ranked items with per-item notes, save-each-item,
  a one-level comment thread (reusing Phase 5), a share sheet, and a primary
  **Make My Version** button.
- **Make My Version** clones a viewable list under the viewer with
  `source_ranking_id` attribution, is independently editable, and degrades to a
  tombstone when the source is later deleted.
- The **Lists Hub** has exactly the four tabs **Featured · Following · Trending
  · Friends**, each correctly scoped, with an editorial **Featured by Legible**
  rail rendered above algorithmic Featured and empty-state-safe.
- A list with no uploaded cover shows a **generated collage** built from its top
  item thumbnails.
- **List Detail** offers a **List · Map** segmented control; Map is enabled only
  when ≥ 2 items have resolvable lat/lng and hidden otherwise; Map pins every
  location-bearing item with a title/thumbnail bottom sheet and tapping a pin
  opens item detail.
- Every list read enforces visibility **server-side** (edge check + a `can_view`
  RLS rewrite on `rankings` / `ranking_items`) — no private/friends list leaks.
- The activation/engagement/discovery events `first_list_created`,
  `list_created`, `save_from_list`, and `list_view_to_make_my_version` fire from
  the right server surface with structured properties.

## Non-goals

- No changes to the rate flow, feed scoring, search backend, or accolades
  engine (Phase 9 consumes `list_created`/`save` for XP; not this phase).
- No per-ranking-item photo galleries (the §10 "0–3 photos per item later"
  note) — items keep their existing single image; only the **ranking cover**
  uses the media pipeline.
- No list-level analytics dashboard, no AI-assisted list building, no share
  cards beyond invoking the OS share sheet with a deep link (`apps/web` public
  list pages are Phase 11).
- No reservations / directions / clustering on the Map — pins + bottom sheet +
  tap-to-item only.
- No admin UI to set `featured_by_legible` (that toggle is Phase 11 admin); this
  phase only **reads** the flag and seeds a couple of curated rows.
- No EAS build pipeline / TestFlight config beyond the minimum needed to make
  `react-native-maps` resolve in a local dev build (full EAS is Phase 12).

## User stories

- As a tastemaker, I want to build "Top NYC Date Spots" by searching items,
  ordering them, and adding notes, so my taste is a shareable object.
- As a friend, I want to open a creator's list, save individual items with
  attribution, and tap **Make My Version** to fork it, so I can riff on it.
- As a browser, I want a Lists Hub where Featured/Following/Trending/Friends and
  an editorial "Featured by Legible" rail surface lists worth opening.
- As a places-lover, I want to flip a restaurant list to a Map and tap pins to
  open each spot, so a list doubles as a guide.
- As any viewer, I must never see a `private` list, and only see a `friends`
  list if I'm an accepted friend.

## Data model

The tables already exist (Phase 1, migration `0008`); Phase 7 is **additive**
(one or two new migrations) over them.

### Existing (no shape change)

- `rankings(id, user_id, title, slug, description, category, visibility
  ∈ private|friends|public, cover_image_url, is_featured_on_profile,
  featured_by_legible, source_ranking_id → rankings(id) ON DELETE SET NULL,
  created_at, updated_at)` — indexes `rankings_user_created_idx`,
  `rankings_title_trgm_idx`, plus the Phase-6 generated `search_tsv` + GIN.
- `ranking_items(id, ranking_id → rankings ON DELETE CASCADE, item_id → items
  ON DELETE CASCADE, position int, note, created_at,
  UNIQUE(ranking_id, item_id), UNIQUE(ranking_id, position))` — index
  `ranking_items_ranking_position_idx`.
- `can_view(viewer, owner, visibility)` (Phase 4), `can_view_target('ranking',
  id)` + `target_owner('ranking', id)` (Phase 5, `0023`), engagement edge fn
  already gates `ranking` saves/comments/reactions, `search_lists` (Phase 6) is
  `can_view`-scoped.

### Changes this phase

1. **RLS rewrite (privacy gap close).** Baseline `0014`
   `rankings_select_public_or_owner` and `ranking_items_select_via_parent` are
   **public-or-owner only** — `friends`-visibility lists are unreadable by
   accepted friends via RLS. Rewrite both SELECT policies to use
   `can_view(auth.uid(), user_id, visibility)` (mirrors the Phase-4 rewrite of
   `ratings`/`activity_events`). This is the headline privacy change and gets a
   dedicated RLS regression test.
2. **Transactional reorder support.** `UNIQUE(ranking_id, position)` blocks a
   naive in-place shuffle. PLAN picks one of: (a) make the constraint
   `DEFERRABLE INITIALLY DEFERRED` via migration so a single statement can
   renumber, or (b) a `SECURITY DEFINER reorder_ranking(p_ranking_id, p_item_ids
   uuid[])` function that two-phase-offsets positions inside one transaction and
   verifies ownership. Either keeps positions unique + contiguous and is
   all-or-nothing.
3. **Hub scoping functions.** `SECURITY DEFINER` SQL functions (or runtime
   queries) for the four hub tabs + featured rail (see Interface). Trending uses
   **recent-engagement counts** (saves + comments + likes within a time window).
4. **Analytics + DTOs** in `@legible/analytics`, `@legible/types`,
   `@legible/validators` (pure TS; no shape change to existing rows).

### Reorder invariant

Within a ranking, `position` values are `1..n` contiguous and unique. Reorder is
atomic: a failed reorder leaves the prior order intact.

## Interface

### Edge function — new `rankings` function (ports pattern: tsc-checked
`types.ts` + `handlers.ts`; Deno-glue `index.ts` + `runtime.ts`; vendored into
`_shared` via `vendor:shared`; boots under `test:functions-boot`)

```text
POST   /rankings                      create (title, description?, category?, visibility, coverMediaAssetId?, items?: {itemId, note?}[])
PATCH  /rankings/:id                  owner-only edit (title?, description?, category?, visibility?, coverMediaAssetId?)
DELETE /rankings/:id                  owner-only; cascades items; clones' source_ranking_id → null
GET    /rankings/:id                  detail: creator, description, counts (save/comment/share), items[] (position, note, item preview, lat/lng), viewerState, sourceRanking? (or tombstone)
POST   /rankings/:id/items            append items at next positions (idempotent on (ranking_id,item_id))
PATCH  /rankings/:id/reorder          transactional; body { itemIds: string[] } full new order
POST   /rankings/:id/make-my-version  clone under viewer w/ source_ranking_id; copies items+order+notes
GET    /rankings/hub?tab=featured|following|trending|friends   scoped hub lists
GET    /rankings/hub/featured-by-legible                       editorial rail (featured_by_legible = true)
```

- **Create** writes the ranking, attaches the optional cover via the Phase-2
  pipeline (ownership-checked 403 like ratings galleries), inserts
  `ranking_items` in order; the existing `created_list` activity_event is
  produced (DB trigger or handler — PLAN decides; feed already renders it).
  Emits `list_created` (O3) and, on the user's first ever ranking,
  `first_list_created` (O2, once-per-user).
- **Make My Version** validates the source is viewable (`can_view_target`),
  clones with `source_ranking_id`, copies items/order/notes, returns the new
  ranking id; emits `list_view_to_make_my_version` (O4). Editing the clone never
  mutates the source.
- **Save-each-item** uses the existing `engagement` `POST /saves` with
  `targetType:'item'` + source attribution; `source_user_id` /
  `source_ranking_id` are **derived server-side** from the ranking (not trusted
  from the client — see the Phase-5 `B-save-attribution-server-derive` gotcha)
  and emit `save_from_list` (O4).
- **Hub tabs:** Featured = algorithmic public lists ranked by all-time
  engagement; Following = public lists by followed creators; Trending = public
  lists ranked by recent-engagement counts (saves+comments+likes in a window);
  Friends = `friends`/`public` lists from accepted friends. All visibility-
  scoped via `can_view`. Featured-by-Legible rail = `featured_by_legible = true`
  ordered editorially, empty-state-safe.

### DTOs (`@legible/types` + Zod in `@legible/validators`)

`CreateRankingRequest`, `UpdateRankingRequest`, `AddRankingItemsRequest`,
`ReorderRankingRequest { itemIds: string[] }`, `MakeMyVersionResponse`,
`RankingSummary` (hub/feed card: id, title, creator, coverImageUrl?,
previewItems: ItemPreview[], counts), `RankingDetail` (summary + description,
category, visibility, items: RankingItemView[], viewerState, sourceRanking? +
`sourceDeleted: boolean`), `RankingItemView` (position, note?, item: ItemPreview
+ category + locationLat?/locationLng?), `ListsHubResponse { tab, lists[],
featuredByLegible: RankingSummary[] }`. All Zod-validated, no `any`, with
accept/reject tests.

### Mobile surfaces (`apps/mobile`, Expo Router)

- **Lists Hub** (`app/(tabs)/lists.tsx`, replaces the placeholder): segmented
  control **Featured · Following · Trending · Friends** + the editorial
  **Featured by Legible** horizontal rail above algorithmic Featured; list cards
  show the cover or the **collage fallback**; tap → List Detail.
- **List Detail** (`app/lists/[id].tsx`, new): header (title / creator /
  description / save·comment·share counts), **List · Map** segmented control,
  ranked items with notes + per-item Save, like/save list, share sheet,
  one-level comment thread (reuse Phase-5 `CommentThread`), primary **Make My
  Version** button.
- **Create / Edit ranking** (`app/lists/new.tsx` + edit, new modal/screens):
  title, description, category, visibility picker, optional cover via Phase-2
  upload, add items via Phase-3 item search, reorder via **up/down move
  controls**, publish.
- **Map view** component using **`react-native-maps`** (native): pins at
  lat/lng, title/thumbnail bottom sheet, tap → item detail.
- **Routes:** `listHref(id)` now resolves to `app/lists/[id]`; Phase-6
  Lists-search taps and feed list cards open real List Detail.
- **CollageCover** component: deterministic grid (1 / 2-up / 2×2) from the top
  item thumbnails when `coverImageUrl` is null.

## Dependencies

- **`react-native-maps`** (new mobile dep + Expo config plugin). Native module
  → **requires an EAS development build**; the app no longer boots in Expo Go
  for the Map surface. RNTL tests mock `react-native-maps`; live map verified
  only on a dev build/device (`M-map-device`). New blocker **B-eas-dev-build**.
- Existing: `@legible/media` (cover upload), `@legible/providers` (none new),
  `@supabase/supabase-js`, TanStack Query, the vendored `_shared` import map.
- No new external service / API key.

## Observability

- **PostHog event names** via the stub captor (real client = Phase 12), emitted
  **server-side** from the edge functions to match the established pattern:
  - `first_list_created` (O2, once per user) — first ranking created.
  - `list_created` (O3) — `{ category?, itemCount, visibility }`.
  - `save_from_list` (O4) — on save-each-item from a list,
    `{ sourceRankingId, itemId }`.
  - `list_view_to_make_my_version` (O4) — on make-my-version,
    `{ sourceRankingId }`.
- **Logs:** edge function structured logs (Sentry breadcrumbs via `console.error`
  until Phase 12).
- Raw list titles / notes are never sent as event properties (PII posture).

## Deployment

- **Feature flag:** none required (rankings are core). Trending window length is
  a constant in SQL/runtime, not a user flag.
- **Migration:** yes — additive (RLS rewrite + reorder support + optional hub
  functions). Forward-only per repo convention; reversible by dropping the new
  policies/functions and restoring the baseline SELECT policies.
- **Rollback plan:** the rankings edge function is new and isolated; reverting
  it + the migration restores Phase-6 state (Lists tab placeholder). The RLS
  rewrite is the only change touching an existing read path — its regression
  test (`test:lists-rls`) gates handoff.

## Scope decisions locked at `/scope-feature`

1. **Map = full `react-native-maps`** (native). Accepts the Expo-Go break + the
   pulled-forward dev-build requirement (`B-eas-dev-build`) for the richest H9
   pins/callouts. RNTL mocks the module; device check is manual.
2. **Reorder UX = up/down move controls** (no drag library). Same transactional
   `PATCH /reorder` backend; fully RNTL-testable.
3. **Collage cover = client-rendered grid** component from top item thumbnails
   (no server-composited asset this phase; share-card compositing stays future).
4. **Trending = recent-engagement counts** (saves+comments+likes in a window);
   editorial rail = `featured_by_legible` flag; algorithmic Featured = all-time
   engagement.
5. Save-each-item attribution (`source_user_id`/`source_ranking_id`) is
   **derived server-side**, closing the Phase-5 attribution-trust gotcha for the
   list path.

## Open questions for `/plan-feature`

- **Reorder mechanism:** deferrable `UNIQUE(ranking_id, position)` constraint vs.
  a `SECURITY DEFINER` two-phase-offset reorder function — pick the simpler that
  proves atomic + ownership-checked in `test:lists-reorder`.
- **`created_list` production:** DB trigger (parallel to `sync_rating_activity`)
  vs. handler-written — must stay exactly one activity row per create and mirror
  visibility; confirm feed already filters list cards correctly under the new
  friends RLS.
- **Hub scoping:** `SECURITY DEFINER` SQL functions vs. runtime queries +
  `can_view`; Trending window length + tie-breaking; whether Featured/Trending
  exclude the viewer's own + blocked authors.
- **`react-native-maps` setup:** exact version for Expo SDK 54, config-plugin
  wiring in `app.json`, and the RNTL mock; how far to take the dev-build config
  now vs. deferring the rest to Phase 12.
- **Map enable threshold wording:** SPEC §Interface says "≥ 1" in one place and
  ACCEPTANCE/ROADMAP say **≥ 2** — lock **≥ 2 items with lat/lng** (matches H8).
- **Collage determinism:** how many tiles, ordering (by position), and the
  empty-thumbnail placeholder.

## Out of scope / future work

- Server-composited collage / share-card images (`share-cards-public`).
- Per-ranking-item photo galleries; map clustering/directions; list
  collaboration/co-editing.
- Admin `featured_by_legible` curation UI (Phase 11) and public `apps/web` list
  pages (Phase 11).
- Full EAS build/TestFlight pipeline (Phase 12) — only the minimum dev-build
  wiring to make `react-native-maps` resolve lands here.
