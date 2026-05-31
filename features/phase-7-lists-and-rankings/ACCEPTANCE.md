# ACCEPTANCE: phase-7-lists-and-rankings

Every item is independently verifiable and gets a checkbox the `/goal` loop
ticks. Items map to project ACCEPTANCE **H1–H9** and partial **O2/O3/O4**
(`first_list_created`, `list_created`, `save_from_list`,
`list_view_to_make_my_version`). The `(→ …)` tag on each item names the project
item(s) it satisfies. VERIFY command IDs in brackets prove it.

## Shared types & validators

- [ ] P7a — `@legible/types` + `@legible/validators` define the ranking DTOs
  (`CreateRankingRequest`, `UpdateRankingRequest`, `AddRankingItemsRequest`,
  `ReorderRankingRequest`, `RankingSummary`, `RankingDetail`, `RankingItemView`,
  `ListsHubResponse`, `MakeMyVersionResponse`) and compile with no `any`;
  accept/reject tests cover valid payloads and rejects (missing title, bad
  visibility, empty `itemIds` reorder, non-array). (→ A4 support for H1–H5)
  `[V:validators-test, V:types-typecheck, V:repo-typecheck]`

## Create / edit / reorder (backend)

- [ ] P7b — `POST /rankings` creates a ranking with title, optional description,
  category, visibility, optional cover, and an initial set of items at positions
  `1..n`; produces exactly one `created_list` activity_event with mirrored
  visibility. (→ H1) `[V:db-assert-lists, V:test-lists-rls, V:functions-boot]`
- [ ] P7c — `POST /rankings/:id/items` appends items at the next positions and is
  idempotent on `(ranking_id, item_id)` (a duplicate add does not create a
  second row or error the request). (→ H1) `[V:test-lists-rls]`
- [ ] P7d — `PATCH /rankings/:id/reorder` applies a full new order
  transactionally: afterward `ranking_items.position` is unique and contiguous
  `1..n`; a partial/failed reorder leaves the prior order unchanged. (→ H2)
  `[V:test-lists-reorder]`
- [ ] P7e — `PATCH /rankings/:id` edits title/description/category/visibility/
  cover for the **owner only** (403 + no write otherwise) and bumps
  `updated_at`. (→ H1/H2 ownership) `[V:test-lists-rls]`
- [ ] P7f — `DELETE /rankings/:id` is owner-only, cascades `ranking_items`, and
  sets `source_ranking_id` to null on any clone of the deleted list. (→ H4 edge)
  `[V:test-lists-rls]`

## List detail & privacy

- [ ] P7g — `GET /rankings/:id` returns title, creator, description,
  save/comment/share counts, ranked items with notes + item preview + lat/lng,
  and viewerState; `private` lists return only to the owner, `friends` lists
  only to accepted friends, `public` to all. (→ H3, H5 scoping)
  `[V:test-lists-rls]`
- [ ] P7h — RLS rewrite: `rankings` + `ranking_items` SELECT is `can_view`-scoped
  — an authenticated **non-friend cannot read a `friends`-visibility list** (or
  its items) via RLS, the owner and accepted friends can, and `private` is
  owner-only. (→ H5/M2 privacy; closes the baseline `public-or-owner` gap)
  `[V:test-lists-rls, V:db-assert-lists]`

## Make My Version

- [ ] P7i — `POST /rankings/:id/make-my-version` clones a **viewable** source
  under the viewer with `source_ranking_id` set, copying items + order + notes;
  the clone is independently editable (editing it does not mutate the source).
  (→ H4) `[V:test-lists-rls]`
- [ ] P7j — When a source ranking is deleted, an existing clone still loads and
  `GET /rankings/:id` surfaces `sourceDeleted: true` (tombstone attribution),
  `source_ranking_id` null. (→ H4 edge) `[V:test-lists-rls]`

## Lists Hub & featured rail

- [ ] P7k — `GET /rankings/hub?tab=featured|following|trending|friends` returns
  correctly scoped lists: Featured = algorithmic public by all-time engagement;
  Following = public lists from followed creators; Trending = public lists by
  recent-engagement counts (saves+comments+likes in a window); Friends =
  `friends`/`public` lists from accepted friends. No private/non-viewable list
  appears in any tab. (→ H5) `[V:test-lists-rls]`
- [ ] P7l — The editorial **Featured by Legible** source returns rankings with
  `featured_by_legible = true` (and only those), ordered editorially, and is
  empty-state-safe (returns `[]` without error when none). (→ H7)
  `[V:db-assert-lists, V:test-lists-rls]`

## Save-each-item & discovery attribution

- [ ] P7m — Saving an item from a list records a `saves` row whose
  `source_user_id` (the list creator) and `source_ranking_id` are **derived
  server-side** from the ranking (not trusted from the client), and is
  idempotent. (→ H3 save-each, O4 `save_from_list`) `[V:test-lists-rls]`

## Analytics events

- [ ] P7n — `first_list_created` fires exactly once per user (on their first
  ranking) and `list_created` fires on every create with structured properties
  (`{ category?, itemCount, visibility }`); `save_from_list` and
  `list_view_to_make_my_version` fire from their server surfaces with
  `{ sourceRankingId, … }`. (→ O2, O3, O4) `[V:analytics-test]`

## Mobile UI

- [ ] P7o — When a ranking has no `cover_image_url`, list cards and detail render
  a deterministic **collage** built from the top item thumbnails; an uploaded
  cover is used when present. (→ H6) `[V:mobile-test]`
- [ ] P7p — The Lists Hub screen (replacing the placeholder) shows exactly the
  tabs **Featured · Following · Trending · Friends** with the editorial
  **Featured by Legible** rail rendered above algorithmic Featured and
  empty-state-safe. (→ H5, H7) `[V:mobile-test]`
- [ ] P7q — Create/Edit ranking flow: title, optional description, category,
  visibility picker, optional cover via the Phase-2 pipeline, add items via
  Phase-3 item search, **up/down** reorder controls, and Publish hitting
  `POST /rankings` + `PATCH /reorder`. (→ H1, H2) `[V:mobile-test]`
- [ ] P7r — List Detail screen shows header (title/creator/description/counts),
  ranked items with notes + per-item Save, like/save list, a comment thread
  (Phase-5 `CommentThread`), a share sheet, and a primary **Make My Version**
  button that calls the clone endpoint. (→ H3, H4) `[V:mobile-test]`
- [ ] P7s — List Detail offers a **List · Map** segmented control: Map is enabled
  only when ≥ 2 items have resolvable lat/lng and the control is hidden
  otherwise; List is the default view. (→ H8) `[V:mobile-test]`
- [ ] P7t — Map view renders a pin for every location-bearing item at its
  lat/lng; a pin's bottom sheet shows the item title + cover thumbnail; tapping
  a pin opens item detail. (`react-native-maps` mocked in RNTL; live render is
  manual `M-map-device`.) (→ H9) `[V:mobile-test]`
- [ ] P7u — `listHref(id)` and routing resolve a Lists-search result and a feed
  list card to the real `app/lists/[id]` List Detail (replacing the Phase-6
  `/lists` stub). (→ H3 navigation) `[V:mobile-test]`

## Coverage & sweep

- [ ] P7v — RNTL tests cover: hub tabs + featured rail, collage fallback,
  create/up-down-reorder, list detail + make-my-version + save-each, and the
  Map enable/disable gating. (→ test coverage for H1–H9) `[V:mobile-test]`
- [ ] P7w — psql proof scripts exist and pass: `db-assert-lists` (schema, RLS
  policy shape, featured flag, reorder support) and `test-lists-rls` (visibility
  matrix, friends scoping, make-my-version attribution + tombstone, hub scoping,
  save attribution) and `test-lists-reorder` (transactional unique+contiguous
  positions). (→ H2/H4/H5 proofs) `[V:db-assert-lists, V:test-lists-rls,
  V:test-lists-reorder]`
- [ ] P7x — Completion sweep: every required automated command in VERIFY.md
  passes (repo install/list/lint/typecheck/prettier/test; validators/analytics/
  types/mobile; supabase typecheck/vendor-sync/db-reset/db-assert-lists/
  test-lists-rls/test-lists-reorder/functions-boot), no prior-phase regression,
  and diff-reviewer returns PASS. (→ A5, gate) `[V:* all]`
