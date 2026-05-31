# RISKS: phase-7-lists-and-rankings

## Risks

- **Friends-visibility RLS rewrite leaks private/friends lists** — likelihood:
  med — impact: **high** (headline project risk: "Privacy bugs leak
  private/friends-only content"). Rewriting `rankings`/`ranking_items` SELECT
  from `public-or-owner` to `can_view`-scoped touches an existing read path used
  by feed list cards, search, and profile. **Mitigation:** mirror the proven
  Phase-4 `ratings`/`activity_events` rewrite; gate handoff on `test:lists-rls`
  proving a non-friend cannot read a `friends` list or its items via RLS; keep
  the edge function's own `can_view_target` check as defense-in-depth; re-run the
  Phase 5/6 RLS gates for no regression.
- **`react-native-maps` breaks Expo Go / pulls forward EAS work** —
  likelihood: **high** (certain) — impact: med. The native module means the app
  no longer boots in Expo Go for the Map surface; an EAS development build is now
  required (`B-eas-dev-build`). **Mitigation:** mock `react-native-maps` in RNTL
  so automated gates stay green without a native build; isolate map usage to one
  `MapView` component so non-map surfaces still run in Expo Go; do only the
  minimum config-plugin wiring now and defer full EAS to Phase 12; live render is
  a documented manual check (`M-map-device`).
- **Reorder under concurrent edits corrupts positions** — likelihood: med —
  impact: med (ROADMAP risk "Reordering a ranking under concurrent edits"). The
  `UNIQUE(ranking_id, position)` constraint makes a naive in-place shuffle throw.
  **Mitigation:** apply the whole new order in **one transaction** — either a
  deferrable unique constraint or a `SECURITY DEFINER` two-phase-offset function
  with an ownership check; `test:lists-reorder` proves atomic unique+contiguous
  positions and that a failed reorder leaves the prior order intact.
- **Make My Version of a now-deleted source** — likelihood: med — impact: low
  (ROADMAP risk). `source_ranking_id` is already `ON DELETE SET NULL`.
  **Mitigation:** `GET /rankings/:id` surfaces `sourceDeleted: true` when the
  attribution id is null but the clone exists; `test:lists-rls` covers the
  delete-then-load path; the clone stays fully editable.
- **Map scope sprawl** — likelihood: med — impact: med (ROADMAP risk "Map is the
  only category-specific surface"). **Mitigation:** strict scope — pins +
  bottom-sheet + tap-to-item only; no clustering/directions/reservations; Map
  hidden unless ≥ 2 items have lat/lng.
- **Trending is gameable / unstable** — likelihood: low — impact: low.
  Recent-engagement counts can be inflated. **Mitigation:** acceptable for the
  100-user closed beta; counts are read-only and editorial Featured-by-Legible
  is the curated safety valve; revisit windowing post-MVP.
- **Discovery-loop attribution trusts the client (repeat of Phase-5 gotcha)** —
  likelihood: med — impact: med. **Mitigation:** derive `source_user_id` /
  `source_ranking_id` server-side from the ranking for `save_from_list`; assert
  in `test:lists-rls`.

## Edge cases

- Reorder body that drops/duplicates/adds item ids vs. the ranking's current
  members → reject (must be a permutation of the current set).
- Empty ranking (0 items): create allowed; collage falls back to a placeholder;
  Map control hidden; reorder is a no-op.
- Items with no image → collage tile placeholder; items with no lat/lng →
  excluded from Map and from the ≥ 2 enablement count.
- Make My Version of one's own list, of a `private` list (must 403 unless
  owner), and repeated clones (each is independent).
- Duplicate add of an item already in the ranking → idempotent (no second row,
  no error) via `UNIQUE(ranking_id, item_id)`.
- Deleting a list that others have cloned → clones survive with tombstone.
- Hub tabs with zero results (no follows, no friends, no featured rows) →
  empty-state-safe, no crash.
- Visibility change on an existing list (public → friends) must immediately
  remove it from public hub tabs / non-friend reads.

## Security concerns

- **Visibility enforcement server-side** (edge `can_view_target` + the RLS
  rewrite) on every list read path; no client-trusted filtering (project M2).
- **Ownership 403** on `PATCH`/`DELETE`/`reorder`/add-items; cover attach must
  re-check media-asset ownership (reuse the Phase-2 ownership-403 path).
- **Make My Version** must only clone a source the viewer can view.
- **Save attribution derived server-side** (no forged `source_user_id`).
- No new external API / secret; no SSRF surface (no external fetch in this
  phase). Map tiles render via the native SDK, not a server fetch.

## Performance concerns

- Hub queries + List Detail risk **N+1** when hydrating creators, preview items,
  covers, and counts. **Mitigation:** batch hydrate (the Phase-5/6 runtime
  pattern); rely on existing indexes (`rankings_user_created_idx`,
  `ranking_items_ranking_position_idx`) and the `rankings` GIN tsv.
- Trending's time-windowed engagement aggregation should be a bounded query
  (window + limit), not a full scan; document the index it leans on in PLAN.
- Collage is client-side composition (cheap); no server image work this phase.

## Operational concerns

- Migration is additive and forward-only; rollback = drop the new
  policies/functions and restore the baseline `rankings`/`ranking_items` SELECT
  policies. The RLS rewrite is the only change to an existing read path and is
  the gate-critical migration.
- The new `rankings` edge function must be re-vendored into `_shared`
  (`vendor:shared`) and is covered by `test:functions-boot`; `check:vendor-sync`
  guards drift.
- **B-eas-dev-build** is a new operational dependency (the app needs a dev build
  for the Map surface); sequence the full EAS setup into Phase 12 but note that
  `M-map-device` can't pass until at least a minimal dev build exists.
- PostHog events stay names-only via the stub captor until Phase 12 wires the
  real client.
