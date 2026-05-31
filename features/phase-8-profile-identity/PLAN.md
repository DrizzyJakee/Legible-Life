# PLAN: phase-8-profile-identity

Plan for the profile-identity surface (project **B5, J1–J5** + partial **O3**
`profile_viewed`). Read-only research drove this inline from the scope context
(no `codebase-explorer` spawn): the existing minimal `profiles` edge fn
(`index.ts`/`runtime.ts` already tsc-excluded), the Phase-4/7 `can_view` /
`are_friends` predicates, the Phase-5 feed runtime hydration + `FeedPage`/cursor,
the Phase-7 `0028`/`0029` RLS + `SECURITY DEFINER` patterns, the `vendor:shared`
import map, and the mobile structure (`SegmentedControl`, `ListCard`,
`FeedCard`, `CollageCover`, the `useSession`-fed own tab + the `fetchPublicProfile`
other-user stub).

## Strategy

Backend-first and **additive**. One migration (`0030`) adds taste-tags storage
+ a `profile_top_items` curation table + four `SECURITY DEFINER`,
`can_view`-scoped read functions. The existing `profiles` edge function is
**enriched in place** (not replaced): `GET /profiles/:username` returns the full
`ProfileView` and emits `profile_viewed` server-side; three new handlers add
`GET /:username/activity`, `PATCH /me/top5`, `PATCH /me/taste-tags`. Mobile
rewrites the own-profile tab and upgrades the other-user screen onto **one**
shared `ProfileIdentity` component carrying the locked **Top 5s · Lists ·
Activity · Accolades** tabs, reusing existing primitives. The build proceeds
pure-TS → migration → psql proofs → seed → edge fn → mobile, so each layer is
verifiable before the next; formal verifier + diff-reviewer run at the
completion sweep (the Phase 3–7 turn posture), with inline gates each turn.

### Locked privacy rule (resolves the SPEC §Open-questions read/visibility item)

- **Curated** Top 5 picks (`profile_top_items`) are owner-chosen identity and are
  **always shown** to any authenticated viewer.
- **Rating-derived** surfaces — the **Top 5 fallback** (highest-rated) and **Top
  Genres** — are computed only over ratings the viewer may see
  (`can_view(viewer, owner, rating.visibility)`). So a non-friend never learns an
  owner's `private`/`friends`-only rating through a derived surface. `own` reads
  see the full data. `profile_activity` and `profile_lists` are likewise
  `can_view`-scoped. Proven by `test:profile-rls`.

### Locked design decisions (resolve the remaining SPEC open questions)

- **Reads = SQL `SECURITY DEFINER` functions + runtime hydration** (mirrors
  Phase 5/6/7), not per-row runtime `can_view` calls — avoids first-paint N+1
  against the project N7 < 700 ms budget.
- **Taste tags = `profiles.taste_tags text[]`** (lean column), edge writes via the
  service role (like `avatar_url`); validated against `SUGGESTED_TASTE_TAGS`.
- **Activity is lazy + paginated**; everything else folds into `ProfileView`.
  The activity endpoint **reuses `FeedPage`** (FeedItem[] + opaque cursor) — no
  new DTO; the Activity tab renders the existing `FeedCard`.
- **Date Spots** fallback = highest-rated across **`bar` + `restaurant`**, deduped
  within the card; the Restaurants card stays `restaurant`-only (overlap allowed).
- **Top Genres** = Σ`rating_value` per `rating_tags` tag, `pct = round(100 ×
  weight / maxWeight)` (relative-to-own-peak), top 8, tie-break weight desc →
  label asc → id; **category-distribution fallback** under 3 tagged ratings;
  empty under zero ratings. Computed in SQL so determinism is psql-provable.

## Allowed Files

`/goal` may edit only the files in this table.

| File | Why it may change | Acceptance link |
| --- | --- | --- |
| `CURRENT.md` | Track active stage, turn, timestamp, activity log | All |
| `features/phase-8-profile-identity/PLAN.md` | Record scope updates if `/goal` finds a needed file outside this set | All |
| `features/phase-8-profile-identity/NEXT_SESSION.md` | Turn status, evidence, blockers, next prompt | All |
| `features/phase-8-profile-identity/ACCEPTANCE.md` | `/goal` ticks acceptance checkboxes | All |
| `features/phase-8-profile-identity/VERIFY.md` | Record verifier evidence + Last result | All |
| `packages/types/src/profile.ts` | Add `ProfileView`, `Top5Card`, `Top5Item`, `Top5Surface`, `TopGenreChip`, `ProfileAccolade`, `UpdateTop5Request`, `UpdateTasteTagsRequest`, `SUGGESTED_TASTE_TAGS`, `TOP5_SURFACES` | P8a |
| `packages/types/src/index.ts` | Re-export the new types + constants | P8a |
| `packages/validators/src/profile.ts` | Zod schemas + constants for the new DTOs (leaf-safe — no ranking import) | P8a, P8f |
| `packages/validators/src/profile-view.ts` | New composer module for `ProfileViewSchema` (embeds `RankingSummarySchema`); keeps `profile.ts` a leaf to avoid a runtime import cycle | P8a |
| `packages/validators/src/index.ts` | Re-export the new schemas | P8a |
| `packages/validators/src/__tests__/profile.test.ts` | New — `Equals`/`AssertTrue` markers + accept/reject tests | P8a, P8f |
| `packages/analytics/src/index.ts` | Add the `profile_viewed` event + `emitProfileViewed` | P8i |
| `packages/analytics/src/__tests__/captor.test.ts` | Spy test: `emitProfileViewed` carries only `{ isOwnProfile }` | P8i |
| `supabase/migrations/20260530000030_profile_identity.sql` | New — taste-tags col + `profile_top_items` + RLS + 4 read fns | P8b, P8d, P8g, P8h |
| `supabase/seed.sql` | Curated Top 5 + `taste_tags` + `tags`/`rating_tags` on ≥1 profile; keep ≥1 untouched | P8d, P8g (+ M-profile-e2e, B5) |
| `supabase/scripts/db-assert-profile.sql` | New — storage/shape + fn/grants asserts | P8t |
| `supabase/scripts/test-profile-rls.sql` | New — visibility scoping + curation precedence + owner-only writes + taste-tag write | P8c, P8e, P8f, P8h |
| `supabase/scripts/test-profile-genres.sql` | New — Top Genres weighting/fallback/determinism + Top 5 fallback ordering | P8d, P8g |
| `supabase/package.json` | 3 new psql script entries (`db:assert-profile`, `test:profile-rls`, `test:profile-genres`) | P8t |
| `supabase/functions/profiles/types.ts` | New gateway ports + handler arg types | P8c, P8e, P8f |
| `supabase/functions/profiles/handlers.ts` | Enriched `GET` + top5/taste-tags/activity handlers + `emitProfileViewed` | P8c, P8e, P8f, P8i |
| `supabase/functions/profiles/runtime.ts` | Gateway impls (view/top5/genres/activity/lists/setters) + `makeProfilesCaptor` | P8c, P8e, P8f, P8i |
| `supabase/functions/profiles/index.ts` | Router: new routes + real captor | P8c, P8e, P8f |
| `supabase/functions/_shared/**` | Re-vendored by `vendor:shared` (generated mirror of the packages) | P8a |
| `apps/mobile/src/api/profile.ts` | `fetchProfileView`/`fetchProfileActivity`/`updateTop5`/`updateTasteTags` | P8j–P8r |
| `apps/mobile/src/components/ProfileIdentity.tsx` | New — shared surface (header/stats/Top Genres/featured strip/tab bar/taste-tag picker) | P8j, P8k, P8m, P8n, P8o, P8q, P8r |
| `apps/mobile/src/components/Top5Cards.tsx` | New — five Top-5 cards + owner curate/reorder editor | P8l |
| `apps/mobile/src/components/AccoladesGrid.tsx` | New — read-only earned/in-progress grid | P8p |
| `apps/mobile/app/(tabs)/profile.tsx` | Rewrite own profile onto `ProfileIdentity` | P8j–P8q |
| `apps/mobile/app/profiles/[username].tsx` | Upgrade other-user screen onto `ProfileIdentity` + keep follow/add-friend | P8r |
| `apps/mobile/src/routes.ts` | Any href helper needed for curation/activity navigation | P8l |
| `apps/mobile/src/__tests__/profile.test.tsx` | Rewrite/extend RNTL coverage for P8j–P8s | P8s |
| `apps/mobile/jest.setup.ts` | Add a module mock only if a new screen pulls one in | P8s |

## Reused Utilities

| Utility | Used by step | Notes |
| --- | --- | --- |
| `can_view(viewer, owner, visibility)` / `are_friends(a, b)` (0022/0028) | 4 | Scoping in all four read fns |
| `user_stats` + `follows` + `countWhere` (profiles/feed runtime) | 7 | Stats row (ratings/reviews/lists/followers) |
| feed runtime hydration (`buildPayloads`/`rowToFeedItem`) + `FeedPage`/`encodeCursor`/`decodeCursor` | 4, 7, 8 | Model for `profile_activity`; client `FeedCard` renders it |
| `SegmentedControl` | 9, 10 | The profile tab bar |
| `ListCard` + `CollageCover` | 9, 10 | Lists tab cards |
| `FeedCard` | 9, 10 | Activity tab rows |
| Phase-3 item search + `RankingItemsEditor` up/down pattern | 9 | Top 5 curate/reorder |
| edge ports pattern + `vendor:shared` + `makeSearchCaptor` precedent | 7 | Server-side `profile_viewed` via a structured-log captor |
| `Equals`/`AssertTrue` DTO-parity markers (ranking/search tests) | 1 | Compile-time z.infer ↔ types parity |

## Steps Ordered

### Step 1 - Shared DTOs + constants + validators + tests

- Files: `packages/types/src/profile.ts`, `packages/types/src/index.ts`,
  `packages/validators/src/profile.ts`, `packages/validators/src/profile-view.ts`,
  `packages/validators/src/index.ts`,
  `packages/validators/src/__tests__/profile.test.ts`
- Refinement (turn 1): `ProfileViewSchema` is split into `profile-view.ts`
  because embedding `RankingSummarySchema` in `validators/profile.ts` would form a
  runtime cycle (`ranking.ts` imports `PublicProfileSchema` from `profile.ts`;
  Zod `const`s are not hoisted). The type-only cycle in `types/` is harmless
  (`import/no-cycle` is not configured), so the `ProfileView` **type** stays in
  `types/profile.ts`.
- Change: Add `Top5Surface` + `TOP5_SURFACES` (`movies|albums|books|restaurants|date_spots`),
  `SUGGESTED_TASTE_TAGS` (e.g. Thoughtful, Cinematic, Adventurous, NYC Native,
  Indie Leaning, Food Explorer, Nightlife Scout, Hidden Gem Hunter, Bookworm,
  Audiophile, Globetrotter, Homebody — finalized here) + a max-count const,
  `Top5Item` (item preview + `ratingValue?` + `position`), `Top5Card` (`surface`,
  `label`, `curated`, `items`), `TopGenreChip` (`label`, `pct`, `kind:'tag'|'category'`),
  `ProfileAccolade` (`key`, `name`, `level`, `iconKey?`, `earned`), `ProfileView`
  (header fields + `counts` incl. `reviews`+`followers` + `isOwnProfile` + `top5`
  + `tasteTags` + `topGenres` + `featuredLists: RankingSummary[]` + `lists:
  RankingSummary[]` + `accolades`), `UpdateTop5Request` (`surface`, `itemIds`),
  `UpdateTasteTagsRequest` (`tags`). Activity reuses the existing `FeedPage`.
  Validators: schemas for each + `Equals` markers; accept/reject tests (unknown
  surface, taste tag outside the set, over-max tags, `> 5` itemIds, dup itemIds).
- Reuses: `ItemPreview`, `RankingSummary`, `Visibility`; `Equals`/`AssertTrue`.
- Acceptance link: P8a (P8f schema-half).

### Step 2 - Analytics: profile_viewed

- Files: `packages/analytics/src/index.ts`, `packages/analytics/src/__tests__/captor.test.ts`
- Change: Add `ProfileViewedProperties { isOwnProfile: boolean }`, the union
  member `{ name: 'profile_viewed'; properties }`, and `emitProfileViewed`;
  spy-test that it captures exactly one event carrying only `isOwnProfile` (no
  username/id/PII). Not re-exported by the mobile captor (server-side only, like
  `search_executed`).
- Reuses: `Captor`/`captureEvent` pattern.
- Acceptance link: P8i (analytics-half; ticks when Step 7 emits server-side).

### Step 3 - Migration 0030: storage

- Files: `supabase/migrations/20260530000030_profile_identity.sql`
- Change: `alter table profiles add column if not exists taste_tags text[] not
  null default '{}'`. `create table profile_top_items (user_id → profiles on
  delete cascade, surface text check (surface in
  ('movies','albums','books','restaurants','date_spots')), item_id → items on
  delete cascade, position int check (position between 1 and 5), created_at,
  primary key (user_id, surface, position), unique (user_id, surface, item_id))`.
  Enable RLS: SELECT to any authenticated viewer (identity metadata; no private
  rating data lives in the row), INSERT/UPDATE/DELETE `using/with check
  (auth.uid() = user_id)`.
- Reuses: the 0028 additive-migration + RLS idiom.
- Acceptance link: P8b.

### Step 4 - Migration 0030: read derivation functions

- Files: `supabase/migrations/20260530000030_profile_identity.sql` (same file)
- Change: Four `SECURITY DEFINER ... set search_path = public` functions:
  `profile_top5(p_viewer, p_target)` → `(surface, item_id, position, curated,
  rating_value)` — curated rows when any exist for a surface, else the
  `can_view`-scoped highest-rated fallback (`rating_value desc, experienced_at
  desc, item_id`, ≤ 5; Date Spots unions `bar`+`restaurant`, deduped);
  `profile_top_genres(p_viewer, p_target)` → `(label, pct, kind)` — tag-weighted
  over `can_view`-scoped ratings with the `<3`-tags category fallback +
  relative-to-peak pct + deterministic tie-break; `profile_lists(p_viewer,
  p_target)` → `(id, is_featured_on_profile)` ordered, `can_view`-scoped;
  `profile_activity(p_viewer, p_target, before_ts, before_id, lim)` → the
  `feed_friends` row shape for the actor's post-verb `activity_events`,
  `can_view`-scoped, cursor-ordered (`created_at desc, id desc`).
- Reuses: `can_view`/`are_friends`; the `feed_*` row contract.
- Acceptance link: P8d, P8g, P8h (proven in Step 5).

### Step 5 - psql proof scripts + package.json

- Files: `supabase/scripts/db-assert-profile.sql`,
  `supabase/scripts/test-profile-rls.sql`,
  `supabase/scripts/test-profile-genres.sql`, `supabase/package.json`
- Change: `db-assert-profile` — `taste_tags` col + `profile_top_items`
  constraints exist; the four functions + execute grants exist.
  `test-profile-rls` (self-contained `BEGIN…ROLLBACK` fixtures) — non-friend
  excluded from a `friends`/`private` rating in `profile_top5` fallback +
  `profile_activity` + `profile_lists`; owner sees full; curated picks always
  shown + win over fallback; `profile_top_items` owner-only write.
  `test-profile-genres` — tag-weighted ordering + pct; `<3`-tags category
  fallback; **determinism** (same call twice → identical rows); Top 5 fallback
  ordering incl. the Date Spots blend + dedup. Add the three `docker exec … psql`
  entries to `package.json`.
- Reuses: the `db-assert-*` / `test-*-rls` psql convention (`ON_ERROR_STOP`).
- Acceptance link: P8t (+ P8d/P8g/P8h backend proof).

### Step 6 - Seed

- Files: `supabase/seed.sql`
- Change: Add a handful of `tags` + `rating_tags` on an active profile (so the
  Top Genres **tag** path has live data + the M-profile-e2e demo is real); insert
  curated `profile_top_items` for that profile across surfaces; set its
  `taste_tags`. Keep ≥ 1 existing profile with no curation/tags/Top-5 so the B5
  empty-state demo is real. Keep `db:assert-seed` thresholds intact (additive,
  `on conflict do nothing`).
- Reuses: existing seed structure; `is_featured_on_profile` rows already seeded
  on some rankings (featured strip has data).
- Acceptance link: supports M-profile-e2e + B5 (no new tick by itself).

### Step 7 - profiles edge function (enrich + new handlers + re-vendor)

- Files: `supabase/functions/profiles/types.ts`,
  `supabase/functions/profiles/handlers.ts`,
  `supabase/functions/profiles/runtime.ts`,
  `supabase/functions/profiles/index.ts`, `supabase/functions/_shared/**`
- Change: `types.ts` — gateway ports `getProfileView(viewer, username)`,
  `getProfileActivity(viewer, username, cursor)`, `setTop5(owner, surface,
  itemIds)`, `setTasteTags(owner, tags)`, and the `ProfilesContext.analytics`
  captor (already present). `handlers.ts` — `handleGetProfileByUsername` returns
  the full `ProfileView` and emits `profile_viewed` (`{ isOwnProfile: target.id
  === user.id }`); new `handleGetProfileActivity`, `handlePatchTop5` (validate
  `UpdateTop5RequestSchema` + surface-category membership + ≤ 5 + owner),
  `handlePatchTasteTags` (validate `UpdateTasteTagsRequestSchema` + membership).
  `runtime.ts` — implement the gateway via the Step-4 rpcs + hydration
  (RankingSummary for lists/featured; FeedItem for activity; ProfileAccolade from
  `user_accolades`⋈`accolades`); add `makeProfilesCaptor()` (structured-log
  captor, mirrors `makeSearchCaptor`). `index.ts` — route `/me/top5` (PATCH),
  `/me/taste-tags` (PATCH), `/<username>/activity` (GET), keep `/<username>` (GET,
  now enriched); pass the real captor. Re-vendor `_shared` (`vendor:shared`).
- Reuses: ports pattern; feed hydration shape; `makeSearchCaptor` precedent.
- Acceptance link: P8c, P8e, P8f, P8i; `test:functions-boot`.

### Step 8 - Mobile API client

- Files: `apps/mobile/src/api/profile.ts`
- Change: Add `fetchProfileView(token, username)` → `ProfileView`,
  `fetchProfileActivity(token, username, cursor?)` → `FeedPage`,
  `updateTop5(token, body)`, `updateTasteTags(token, body)` over `apiFetch`.
  Keep `fetchMe`/`updateProfile`/`fetchPublicProfile`.
- Reuses: `apiFetch` (`src/api/client.ts`).
- Acceptance link: P8j–P8r (data layer).

### Step 9 - Mobile components

- Files: `apps/mobile/src/components/ProfileIdentity.tsx`,
  `apps/mobile/src/components/Top5Cards.tsx`,
  `apps/mobile/src/components/AccoladesGrid.tsx`
- Change: `ProfileIdentity` — given a `ProfileView` + `isOwner` + handlers,
  renders header (avatar/display/username), the stats row
  (Ratings/Reviews/Lists/Followers), the Top Genres chips, the featured-lists
  strip (`ListCard`), and a `SegmentedControl` tab bar over **Top 5s · Lists ·
  Activity · Accolades**; the Top 5s tab embeds `Top5Cards`; Lists tab maps
  `ListCard`; Activity tab lazy-loads `fetchProfileActivity` into `FeedCard`s;
  Accolades tab renders `AccoladesGrid`; includes the owner taste-tag picker
  (multi-select from `SUGGESTED_TASTE_TAGS` → `updateTasteTags`). Every section is
  empty-state-safe (B5). `Top5Cards` — the five cards; owner gets a
  curate/reorder affordance (item search + up/down + save → `updateTop5`),
  visitor read-only. `AccoladesGrid` — read-only grid + empty state.
- Reuses: `SegmentedControl`, `ListCard`, `CollageCover`, `FeedCard`, Phase-3
  item search, `RankingItemsEditor` up/down idiom, `tokens`.
- Acceptance link: P8j, P8k, P8l, P8m, P8n, P8o, P8p, P8q, P8r.

### Step 10 - Mobile screens

- Files: `apps/mobile/app/(tabs)/profile.tsx`,
  `apps/mobile/app/profiles/[username].tsx`, `apps/mobile/src/routes.ts`,
  `apps/mobile/jest.setup.ts`
- Change: Rewrite the own-profile tab to fetch `fetchProfileView(token,
  session.profile.username)` and render `ProfileIdentity` with `isOwner` +
  Edit-Profile/Friends/Sign-out preserved. Upgrade `profiles/[username].tsx` to
  fetch `fetchProfileView` and render `ProfileIdentity` (read-only) + keep
  follow/add-friend; B5 empty collapse. Add any href/route helper to `routes.ts`
  if curation needs one (else no change). Touch `jest.setup.ts` only if a new
  screen import needs a mock.
- Reuses: `useSession`, `ProfileIdentity`, existing nav.
- Acceptance link: P8j–P8r.

### Step 11 - RNTL tests

- Files: `apps/mobile/src/__tests__/profile.test.tsx`
- Change: Rewrite/extend to cover: exact tab order **Top 5s · Lists · Activity ·
  Accolades** (P8k); the five Top-5 cards + Date Spots blend label + owner curate
  affordance vs. visitor read-only (P8l); taste-tag select → `updateTasteTags`
  (P8m); Top Genres chips render with percentages and don't change between
  renders on the same data (P8q); featured-lists strip (P8n); Activity tab loads
  `FeedCard`s (P8o); Accolades read-only grid (P8p); an empty other-user profile
  collapses every section without crashing (P8r); own profile renders the full
  surface (P8j). Mock `src/api/profile` like the existing test.
- Reuses: the `profile.test.tsx` mocking harness; RNTL `render`/`fireEvent`.
- Acceptance link: P8s (and ticks P8j–P8r as their assertions land).

### Step 12 - Completion sweep

- Files: (no code) `features/phase-8-profile-identity/{ACCEPTANCE,VERIFY,NEXT_SESSION}.md`,
  `CURRENT.md`
- Change: Run the full 16-command VERIFY set via the `verifier` subagent; run
  `diff-reviewer` over the whole diff; fix any actionable finding (or move it back
  into this PLAN). Tick remaining items; record evidence.
- Reuses: `verifier`, `diff-reviewer`.
- Acceptance link: P8u.

## Test Plan

| Test file or command | Coverage | Acceptance |
| --- | --- | --- |
| `packages/validators/src/__tests__/profile.test.ts` | DTO parity + accept/reject (surface, taste tags, top5 caps) | P8a, P8f |
| `packages/analytics/src/__tests__/captor.test.ts` | `emitProfileViewed` one event, `{ isOwnProfile }` only | P8i |
| `supabase/scripts/db-assert-profile.sql` | Storage shape + fns/grants | P8b, P8t |
| `supabase/scripts/test-profile-rls.sql` | Visibility scoping + curation precedence + owner-only writes | P8c, P8e, P8f, P8h |
| `supabase/scripts/test-profile-genres.sql` | Top Genres weighting/fallback/determinism + Top 5 fallback | P8d, P8g |
| `supabase/scripts/functions-boot-smoke.sh` (`test:functions-boot`) | Extended `profiles` worker boots | P8c |
| `apps/mobile/src/__tests__/profile.test.tsx` | Tabs, Top 5, taste tags, Top Genres no-jitter, featured, activity, accolades, empty collapse | P8j–P8s |

## Verification Sequence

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
14. `pnpm --filter supabase run db:assert-profile`
15. `pnpm --filter supabase run test:profile-rls`
16. `pnpm --filter supabase run test:profile-genres`
17. `pnpm --filter supabase run test:functions-boot`

(These mirror `VERIFY.md` exactly — no normalization was needed; the three psql
scripts + their `package.json` entries are authored in Step 5.)

## Rollback Plan

- Additive only. Reverting the `profiles` handlers/runtime/index + migration
  `0030` restores the Phase-7 minimal `GET /profiles/:username`; the two new write
  routes are isolated and the `profile_top_items` table / `taste_tags` column drop
  cleanly. No existing read path (feed/search/lists/ratings) changes shape, so a
  revert cannot regress a prior phase. The RLS added is on a brand-new table only.

## Deferred Work

- Behavior-inferred taste tags, profile cover photo, "Top 5 changed" milestone
  posts, AI taste summaries (SPEC non-goals).
- The accolades **engine** + percentile stats + total-earned counter + detail
  screen (Phase 9, K1–K6); Phase 8 renders `user_accolades` read-only.
- Public `apps/web` profile pages + profile share cards (Phase 11).
- If the 20-turn brake nears, the **Activity tab** (`profile_activity` +
  hydration + lazy fetch, P8o) is the trimmable tail — defer it last, since
  Top 5s/Lists/Accolades + B5 empty-collapse carry the bulk of B5/J1–J5.
