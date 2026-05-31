# PLAN: phase-5-feed-and-post-detail

> Plan stage for Phase 5. Reads [`SPEC.md`](SPEC.md), [`ACCEPTANCE.md`](ACCEPTANCE.md)
> (P5a–P5w), [`VERIFY.md`](VERIFY.md) (15 automated commands), and [`RISKS.md`](RISKS.md).
> No code is edited in this stage. `/goal` may edit **only** the files in the
> Allowed Files table below (RULES R5).

## Strategy

Backend-first, mirroring the Phase 4 sequencing that beat the 20-turn brake on
the previous (and now second-) largest phase. Land in five waves: (1) pure
DTOs + Zod validators + the opaque-cursor codec + the five analytics events
(deterministic Vitest); (2) three forward-only SQL migrations + the extended
seed + three psql proof scripts (the privacy / FYP / idempotency / notification
core, provable without a served runtime); (3) the `feed` (read) and `engagement`
(write) edge functions following the established 4-file ports pattern; (4) the
mobile UI — Home feed + cards + FYP explainer, post detail + comment thread, and
the full `+` rate-compose flow + "rate it too"; (5) a completion sweep
(verifier + diff-reviewer, fix findings, tick the roll-up).

All privacy and scoring logic lives in **SECURITY DEFINER SQL functions** so it
is provable by `test:feed-rls` / `test:fyp` with no served function (the exact
pattern Phase 4 used for `can_view` / `friend_suggestions`). Edge-function
`runtime.ts` files (Deno + supabase-js, excluded from `tsc`) call those functions
via `rpc` and only **hydrate** actor `PublicProfile`s + media previews + payloads
in batched queries (the `social` runtime's `profilesByIds` pattern) — so the
typechecked `handlers.ts` + `types.ts` stay pure and the read query is one round
trip per page (no N+1). The compose flow reuses the Phase 3 `items` + `ratings`
functions **unchanged**; Phase 5 adds no new rating/item backend.

## Allowed Files

`/goal` may edit only files listed here. Every source, test, migration, script,
config, and workflow doc that may change is listed (RULES R5). New files are
marked **(new)**.

| File | Why it may change | Acceptance link |
| --- | --- | --- |
| CURRENT.md | Track active stage, turn, timestamp, activity log | All |
| features/phase-5-feed-and-post-detail/PLAN.md | Record approved scope updates if `/goal` finds a needed file outside this set | All |
| features/phase-5-feed-and-post-detail/NEXT_SESSION.md | Turn status, acceptance ticks, evidence, blockers, next prompt | All |
| features/phase-5-feed-and-post-detail/VERIFY.md | Update `Last result` column + Evidence Log during `/goal`/verifier runs | All |
| packages/types/src/feed.ts **(new)** | `FeedTab`, `MediaAssetPreview`, `FeedItem`, `FeedPage`, `FypScoreBreakdown`, `PostDetail`, `CommentNode` DTOs | P5r, P5g, P5h |
| packages/types/src/interaction.ts **(new)** | `CreateCommentRequest`, `ReactionRequest`, `SaveRequest` DTOs | P5r, P5i, P5j, P5l |
| packages/types/src/index.ts | Re-export the new feed/interaction types | P5r |
| packages/validators/src/feed.ts **(new)** | Zod schemas for the feed/post DTOs + `encodeCursor`/`decodeCursor` codec | P5r, P5g |
| packages/validators/src/interaction.ts **(new)** | Zod schemas for comment/reaction/save requests (reject empty/long body, encodable reply-to-reply, bad target type) | P5r, P5j |
| packages/validators/src/index.ts | Re-export the new schemas + codec | P5r |
| packages/validators/src/__tests__/feed.test.ts **(new)** | Cursor codec round-trip + stability; feed/interaction schema accept/reject | P5r, P5g, P5j |
| packages/validators/src/__tests__/schemas.test.ts | Extend if folding interaction cases here | P5r |
| packages/validators/src/__tests__/fixtures.ts | Add valid/invalid feed+interaction fixtures | P5r |
| packages/analytics/src/index.ts | Extend `AnalyticsEvent` union + 5 emit helpers | P5s |
| packages/analytics/src/__tests__/captor.test.ts | Spy-test the 5 new emits + default no-op | P5s |
| supabase/migrations/20260529000023_interaction_visibility.sql **(new)** | `can_view_target` helper; enable RLS on `reactions` + visibility-aware SELECT + owner modify; rewrite `comments` SELECT to visibility-aware | P5f, P5j, P5u |
| supabase/migrations/20260529000024_comment_threads.sql **(new)** | `comments.client_token` + partial unique index; comment-depth `BEFORE INSERT` guard; like/comment `AFTER INSERT` notification triggers; `user_stats` like/save/comment counters | P5i, P5j, P5k, P5m |
| supabase/migrations/20260529000025_feed_functions.sql **(new)** | `feature_flags` table + seed `fyp_ranking`; `feed_friends`/`feed_following`/`feed_fyp` + `post_core`/`post_liked_by`/`post_friend_ratings`/`post_comments` SECURITY DEFINER functions | P5b, P5c, P5d, P5f, P5g, P5l, P5u |
| supabase/seed.sql | Add `created_list` + `earned_accolade` activity_events + seeded likes/comments/saves so all 3 card types render and FYP has scorable supply | P5t |
| supabase/scripts/db-assert-feed.sql **(new)** | Assert the RLS rewrites, `can_view_target`, depth guard, notification triggers, feed/FYP functions + flag exist | P5u |
| supabase/scripts/test-feed-rls.sql **(new)** | psql: feed scope/privacy, pagination non-dup, idempotency, depth, notifications, save attribution, comment reactions | P5b,c,f,g,i,j,k,l,m |
| supabase/scripts/test-fyp.sql **(new)** | psql: FYP ordering + breakdown sum + flag-off fallback | P5d, P5u |
| supabase/package.json | Add `db:assert-feed` / `test:feed-rls` / `test:fyp` scripts | P5u, P5b–P5m |
| supabase/functions/tsconfig.json | Add `feed/index`, `feed/runtime`, `engagement/index`, `engagement/runtime` to `exclude` | P5n, P5o |
| supabase/functions/feed/types.ts **(new)** | Typed ports (`FeedContext`, `FeedDbGateway`) | P5n |
| supabase/functions/feed/handlers.ts **(new)** | `GET /feed` + `GET /posts/:id` handler logic (typechecked, no `any`) | P5n, P5h |
| supabase/functions/feed/index.ts **(new, tsc-excluded)** | Deno entrypoint + route strip | P5n |
| supabase/functions/feed/runtime.ts **(new, tsc-excluded)** | supabase-js gateway: `rpc` to feed/post functions + profile/media hydration | P5n, P5h |
| supabase/functions/engagement/types.ts **(new)** | Typed ports (`EngagementContext`, `EngagementDbGateway`) | P5o |
| supabase/functions/engagement/handlers.ts **(new)** | comments/reactions/saves POST+DELETE handlers (depth, idempotency, self-target, save attribution, events) | P5o, P5i, P5l, P5m |
| supabase/functions/engagement/index.ts **(new, tsc-excluded)** | Deno entrypoint + routes | P5o |
| supabase/functions/engagement/runtime.ts **(new, tsc-excluded)** | supabase-js gateway for comment/reaction/save writes | P5o |
| apps/mobile/app/(tabs)/home.tsx | Replace placeholder with Friends/Following/FYP segmented feed | P5a, P5e, P5d |
| apps/mobile/app/(tabs)/plus.tsx | Replace placeholder with compose entry (item search) | P5p |
| apps/mobile/app/posts/[id].tsx **(new)** | Post detail screen (full review/item/who-liked/friend-ratings/save/rate-it-too + comment thread) | P5h, P5m, P5j |
| apps/mobile/app/rate.tsx **(new)** | Rate-compose screen (stars/review/photos/tags/visibility); the "rate it too" target | P5p, P5q |
| apps/mobile/app/_layout.tsx | Register `posts/[id]` + `rate` (modal) Stack.Screens | P5h, P5p, P5q |
| apps/mobile/src/api/feed.ts **(new)** | `fetchFeed(tab,cursor)` + `fetchPost(id)` clients | P5a, P5h |
| apps/mobile/src/api/engagement.ts **(new)** | like/unlike, comment/delete, react/unreact, save/unsave clients | P5i, P5m, P5l |
| apps/mobile/src/api/items.ts **(new)** | `searchItems`/`importExternal`/`createCustom` clients (Phase 3 `items` fn) | P5p |
| apps/mobile/src/api/ratings.ts **(new)** | `createRating` client (Phase 3 `ratings` fn) | P5p, P5q |
| apps/mobile/src/components/FeedCard.tsx **(new)** | Rating/list/accolade card with inline actions | P5e |
| apps/mobile/src/components/PhotoGrid.tsx **(new)** | single / 2-up / 3+-with-`+N` photo layout | P5e |
| apps/mobile/src/components/CommentThread.tsx **(new)** | One-level thread + per-comment heart toggle (optimistic) | P5m, P5j |
| apps/mobile/src/components/FypExplainer.tsx **(new)** | Dev-mode per-card §11 score breakdown | P5d |
| apps/mobile/src/components/SegmentedControl.tsx **(new)** | Friends/Following/FYP control (no category chips) | P5a |
| apps/mobile/src/analytics/captor.ts | Re-export the 5 new emit helpers; screens emit through it | P5s |
| apps/mobile/src/routes.ts | Add `post(id)` + `rate` to `ROUTES`/`toHref` | P5h, P5q |
| apps/mobile/src/__tests__/feed.test.tsx **(new)** | Tabs (no chips), card types, photo layouts, FYP explainer | P5a, P5e, P5d |
| apps/mobile/src/__tests__/post-detail.test.tsx **(new)** | Post detail fields + comment thread + heart toggle optimistic | P5h, P5m, P5j |
| apps/mobile/src/__tests__/compose.test.tsx **(new)** | Item search → rate → publish; "rate it too" pre-fill | P5p, P5q |
| apps/mobile/jest.setup.ts | Mock new modules if a test needs it (expo-image, FlatList) | P5v |
| apps/mobile/jest.config.js | Adjust transform/moduleNameMapper only if a new test requires | P5v |

> No new runtime dependency is expected; `pnpm install --frozen-lockfile` must
> stay clean. If `/goal` finds a genuinely required new file or dependency
> outside this table, it stops and updates this PLAN first (R5).

## Reused Utilities

| Utility | Used by step | Notes |
| --- | --- | --- |
| `can_view(viewer, owner, vis)` / `are_friends` (migration 0022) | 3, 5 | The single visibility predicate; `can_view_target` + every feed/post fn delegate to it. Do **not** re-derive the graph. |
| `blocks` / `mutes` tables (migration 0020) | 5 | Feed functions exclude muted authors and (via `can_view`) blocked pairs. |
| `sync_rating_activity` trigger pattern (migration 0019) | 4, 5 | Template for the comment/reaction notification triggers; activity_events already created on rating write. |
| `recompute_user_stats` (migration 0019, leaves likes/saves/comment counters to Phase 5) | 4 | Phase 5 increments `user_stats.likes_received_count`/`saves_received_count`/`comment_count`. |
| `comments`/`reactions`/`saves` tables + indexes (migration 0010) | 3,4,5,9 | Reused as-is; `saves.source_user_id`/`source_activity_id` already exist (G5). |
| `friend_suggestions` rpc + `social` runtime `profilesByIds` (functions/social) | 8 | Pattern: SQL fn returns ids+meta, runtime hydrates profiles. |
| ports pattern: `types.ts`+`handlers.ts` (typechecked) + `index.ts`+`runtime.ts` (excluded) | 8, 9 | Copy structure from `functions/social`. |
| `getUserFromRequest` (functions/*/runtime.ts) | 8, 9 | Bearer-token → AuthedUser; copy into each runtime. |
| `apiFetch(token, path, init)` (mobile src/api/client.ts) | 10 | Authed fetch wrapper for all new mobile API clients. |
| `CreateRatingRequest`/`CreateRatingRequestSchema`, `ItemSearchResult`/`ItemSearchResultSchema` (Phase 3) | 1, 10, 13 | Compose flow reuses these unchanged. |
| `PublicProfile` / `Visibility` types + schemas | 1, 8 | FeedItem.actor + post actors. |
| `uploadImageAsset` (mobile src/api/media.ts, Phase 4) | 13 | Compose photos via the Phase 2 pipeline. |
| TanStack Query `useInfiniteQuery` + optimistic mutate (Phase 4 `friends.tsx`) | 11, 12 | Infinite feed + optimistic like/save/react. |
| `toHref`/`ROUTES` typed-route bridge (mobile src/routes.ts) | 11, 12, 13 | Navigation to `/posts/[id]` + `/rate`. |
| RNTL harness: `jest.mock('../auth/useSession')` + `withQuery` + `getByTestId` (Phase 4 `friends.test.tsx`); `jest.setup` expo-router mocks | 11–13 | Copy the test scaffold; mocked Supabase client + access token. |
| psql harness: `BEGIN…ROLLBACK` + `set_config('role','authenticated')` + jwt-claim sub (scripts/test-social-rls.sql) | 7 | Copy structure for `test-feed-rls.sql` / `test-fyp.sql`. |

## Steps Ordered

### Step 1 - DTOs, validators, and the opaque-cursor codec

- Files: `packages/types/src/feed.ts`, `packages/types/src/interaction.ts`, `packages/types/src/index.ts`, `packages/validators/src/feed.ts`, `packages/validators/src/interaction.ts`, `packages/validators/src/index.ts`, `packages/validators/src/__tests__/feed.test.ts`, `packages/validators/src/__tests__/{schemas.test.ts,fixtures.ts}`
- Change: add the feed DTOs (`FeedTab`, `MediaAssetPreview`, `FeedItem`, `FeedPage`, `FypScoreBreakdown`, `PostDetail`, `CommentNode`) and interaction DTOs (`CreateCommentRequest`, `ReactionRequest`, `SaveRequest`) to `@legible/types`, with matching Zod schemas in `@legible/validators` reusing `VisibilitySchema`/`CategorySchema`/`PublicProfileSchema`. Add `encodeCursor({createdAt,id})`/`decodeCursor(str)` (base64url of canonical JSON) to `validators/feed.ts`. Tests: codec round-trip + ordering stability; schemas accept valid fixtures and reject bad tab, empty/over-length comment body, an encodable reply-to-reply shape, and `SaveRequest`/`ReactionRequest` bad target types.
- Reuses: `Visibility`/`Category`/`PublicProfile` schemas.
- Acceptance link: P5r, P5g, P5j(schema)

### Step 2 - Engagement analytics events

- Files: `packages/analytics/src/index.ts`, `packages/analytics/src/__tests__/captor.test.ts`
- Change: extend the `AnalyticsEvent` union with `feed_session_started{tab}`, `like_created{activityEventId,authorId}`, `comment_created{activityEventId,isReply}`, `save_created{targetType,targetId}`, `save_from_friend_activity{targetId,sourceUserId,sourceActivityId}`; add `emitFeedSessionStarted`/`emitLikeCreated`/`emitCommentCreated`/`emitSaveCreated`/`emitSaveFromFriendActivity` mirroring `emitRatingCreated`. Spy-test each + the default no-op.
- Reuses: `Captor`/`captureEvent`/`noopCaptor`.
- Acceptance link: P5s

### Step 3 - Migration 0023: interaction visibility

- Files: `supabase/migrations/20260529000023_interaction_visibility.sql`
- Change: create `can_view_target(viewer uuid, target_type text, target_id uuid) returns boolean` (SECURITY DEFINER, pinned search_path) resolving rating/ranking/activity_event/comment → (owner, visibility) and delegating to `can_view`; a `comment` resolves to its own `target_type`/`target_id` (the root activity_event). Enable RLS on `reactions` + a visibility-aware SELECT (`can_view_target(auth.uid(), target_type, target_id)`) + owner `for all` modify. Drop+recreate the `comments` SELECT policy to be visibility-aware (replacing `comments_select_all`). `saves` SELECT stays owner-only (unchanged).
- Reuses: `can_view` (0022).
- Acceptance link: P5f, P5j(visibility), P5u

### Step 4 - Migration 0024: comment threads, notifications, counters

- Files: `supabase/migrations/20260529000024_comment_threads.sql`
- Change: add `comments.client_token uuid` + partial unique index `(user_id, client_token) where client_token is not null`. Add `enforce_comment_depth()` `BEFORE INSERT` trigger (a reply's parent must have `parent_comment_id is null`; inherit the parent's root `target_type`/`target_id`). Add `notify_on_comment()` `AFTER INSERT` on `comments` and `notify_on_reaction()` `AFTER INSERT` on `reactions` (post-likes only: `reaction_type='like' and target_type='activity_event'`) that insert exactly one `notifications` row (`type` `comment`/`like`) to the resolved target owner when the actor is not the owner. Increment `user_stats.comment_count`/`likes_received_count` on insert, decrement on delete; `saves_received_count` maintained in the saves path.
- Reuses: `sync_rating_activity` trigger pattern; a `target_owner(target_type, target_id)` helper (added here or folded into `can_view_target`).
- Acceptance link: P5i, P5j(depth), P5k, P5m(infra)

### Step 5 - Migration 0025: feed + FYP functions + feature flag

- Files: `supabase/migrations/20260529000025_feed_functions.sql`
- Change: create `feature_flags(key text primary key, enabled boolean not null default true)` seeded with `('fyp_ranking', true)`. Create SECURITY DEFINER `feed_friends`/`feed_following`/`feed_fyp(viewer, lim, before_ts, before_id)` returning each event's id/actor/type/verb/visibility/created_at/item_id/ranking_id + `likes`/`comments`/`saves` counts + `viewer_liked`/`viewer_saved`/`viewer_commented`, applying `can_view` + mute-exclusion + keyset pagination on `(created_at, id)`. `feed_fyp` additionally returns the seven §11 term columns + `total` over a 30-day public window: `interest_match` (viewer top-category overlap), `engagement_velocity` (recent likes+comments+saves), `taste_similarity` (shared-item rating overlap viewer↔author), `recency` (age decay), `diversity_bonus` (per-author `row_number` penalty), `seen_penalty` (viewer already interacted/authored), `blocked_author_penalty` (0 for visible rows; blocked excluded upstream) — and checks `feature_flags.fyp_ranking`, falling back to recency order when disabled. Create `post_core(viewer, event_id)` (returns no row when not `can_view`-able), `post_liked_by`, `post_friend_ratings(viewer, item_id)`, `post_comments(viewer, event_id)`.
- Reuses: `can_view`/`are_friends`/`mutes`; existing `activity_*`/`comments_target`/`reactions_target`/`saves_user` indexes.
- Acceptance link: P5b, P5c, P5d, P5f, P5g, P5l, P5u

### Step 6 - Extend seed.sql

- Files: `supabase/seed.sql`
- Change: add deterministic `created_list` and `earned_accolade` `activity_events` (so list + accolade cards render) and a handful of `reactions`/`comments`/`saves` rows across seeded users so the feed has counts and FYP has scorable public supply. Keep ids fixed so the psql fixtures and any seed-dependent assertions are stable across `db:reset`.
- Reuses: existing seed profiles/items/ratings/rankings/accolades.
- Acceptance link: P5t

### Step 7 - psql proof scripts + package.json

- Files: `supabase/scripts/db-assert-feed.sql`, `supabase/scripts/test-feed-rls.sql`, `supabase/scripts/test-fyp.sql`, `supabase/package.json`
- Change: `db-assert-feed.sql` asserts the objects from steps 3–5 exist (RLS enabled on `reactions`, visibility-aware `comments` SELECT, `can_view_target`, depth + notification triggers, `feed_*`/`post_*` functions, `feature_flags`). `test-feed-rls.sql` (BEGIN…ROLLBACK fixtures, `set_config` role/jwt) proves: Friends scope (P5b), Following scope (P5c), privacy across friend/non-friend/owner/blocked + blocked-author exclusion (P5f), two-page keyset non-duplication with an insert between pages (P5g), like/comment/save idempotency (P5i), depth guard + comment visibility (P5j), exactly-one-notification + none-for-self (P5k), save attribution (P5l), comment reaction toggle (P5m). `test-fyp.sql` proves FYP ordering + breakdown-sum-to-total (P5d) + flag-off recency fallback (P5u). Add the three `docker exec … psql` scripts to `supabase/package.json`.
- Reuses: `scripts/test-social-rls.sql` structure.
- Acceptance link: P5b,c,d,f,g,i,j,k,l,m,u

### Step 8 - `feed` edge function

- Files: `supabase/functions/feed/{types,handlers,index,runtime}.ts`, `supabase/functions/tsconfig.json`
- Change: `types.ts` declares `FeedContext`/`FeedDbGateway` ports; `handlers.ts` implements `GET /feed?tab=&cursor=` (validate tab + decode cursor, call the gateway, return `FeedPage`) and `GET /posts/:id` (assemble `PostDetail`; 404 when `post_core` returns nothing) — typechecked, no `any`. `index.ts` (excluded) is the Deno entrypoint + route strip (mounted `/feed`); `runtime.ts` (excluded) `rpc`s the `feed_*`/`post_*` functions and hydrates actor profiles + media previews + payload. Add the two `feed/*` glue files to `functions/tsconfig.json` `exclude`.
- Reuses: `getUserFromRequest`, `profilesByIds`, cursor codec, feed/post SQL functions.
- Acceptance link: P5n, P5h, P5d

### Step 9 - `engagement` edge function

- Files: `supabase/functions/engagement/{types,handlers,index,runtime}.ts`, `supabase/functions/tsconfig.json`
- Change: `types.ts`/`handlers.ts` implement `POST/DELETE /comments` (validate, depth via DB, `clientToken` idempotency, emit `comment_created`), `POST/DELETE /reactions` (post-like or comment-heart; on-conflict idempotent; emit `like_created` for post likes), `POST/DELETE /saves` (item/ranking; set `source_user_id`/`source_activity_id`; emit `save_created` + `save_from_friend_activity` when from a friend's post) — auth + ownership-on-delete + self-target rules; no `any`. `index.ts`/`runtime.ts` (excluded) Deno entrypoint + supabase-js gateway. Add the two `engagement/*` glue files to `functions/tsconfig.json` `exclude`.
- Reuses: `getUserFromRequest`, `can_view_target` (server validates target visibility before attach), the notification triggers (fire on insert).
- Acceptance link: P5o, P5i, P5l, P5m

### Step 10 - Mobile API clients

- Files: `apps/mobile/src/api/feed.ts`, `apps/mobile/src/api/engagement.ts`, `apps/mobile/src/api/items.ts`, `apps/mobile/src/api/ratings.ts`
- Change: thin `apiFetch`-based clients — `fetchFeed(token,tab,cursor)`/`fetchPost(token,id)`; like/unlike, comment/deleteComment, react/unreact, save/unsave; `searchItems`/`importExternal`/`createCustom` (Phase 3 `items`); `createRating` (Phase 3 `ratings`). Screens wrap them with TanStack Query.
- Reuses: `apiFetch` (src/api/client.ts), the typed DTOs.
- Acceptance link: P5a, P5h, P5i, P5l, P5m, P5p

### Step 11 - Home feed + cards + FYP explainer

- Files: `apps/mobile/app/(tabs)/home.tsx`, `apps/mobile/src/components/{FeedCard,PhotoGrid,FypExplainer,SegmentedControl}.tsx`, `apps/mobile/src/analytics/captor.ts`, `apps/mobile/src/routes.ts`, `apps/mobile/src/__tests__/feed.test.tsx`, `apps/mobile/jest.setup.ts`
- Change: replace the Home placeholder with a `SegmentedControl` (Friends/Following/FYP, no category chips) + a `FlatList`/`useInfiniteQuery` feed of `FeedCard`s (rating/list/accolade; `PhotoGrid` for single/2-up/3+-with-`+N`), inline like/save with optimistic mutate; emit `feed_session_started` per tab via the captor; dev-mode `FypExplainer` renders `fypScore` on FYP cards; add `post(id)`/`rate` routes. RNTL test asserts the three tab labels + no chips, the three card types, each photo-count layout, and the explainer in dev.
- Reuses: `useInfiniteQuery` pattern, `toHref`, expo-image, captor.
- Acceptance link: P5a, P5e, P5d, P5v

### Step 12 - Post detail + comment thread

- Files: `apps/mobile/app/posts/[id].tsx`, `apps/mobile/src/components/CommentThread.tsx`, `apps/mobile/src/__tests__/post-detail.test.tsx`
- Change: post-detail screen renders full review/item/like-count/who-liked/friend-ratings/save/"rate it too" from `fetchPost`; `CommentThread` renders top-level comments + one level of replies, a compose box, and a per-comment heart toggle with an optimistic count; "rate it too" routes to `/rate` with the item param. RNTL covers the fields, the one-level reply, the heart toggle optimism, and the rate-it-too navigation.
- Reuses: `fetchPost`/engagement clients, optimistic mutate, `toHref`.
- Acceptance link: P5h, P5m, P5j, P5v

### Step 13 - Compose flow + "rate it too"

- Files: `apps/mobile/app/(tabs)/plus.tsx`, `apps/mobile/app/rate.tsx`, `apps/mobile/app/_layout.tsx`, `apps/mobile/src/__tests__/compose.test.tsx`
- Change: `plus.tsx` becomes an item-search entry (`searchItems`; create-custom on miss) routing to `rate.tsx`; `rate.tsx` is the rate screen (stars 0.5–5.0, optional review, 0–6 photos via `uploadImageAsset`, tags, visibility, optional `experiencedAt`) posting `createRating`, then invalidating the feed; register `posts/[id]` + `rate` (modal) in `_layout.tsx`. "rate it too" deep-links here with the item pre-filled. RNTL covers search→select→publish and the pre-filled "rate it too" path.
- Reuses: Phase 3 `items`/`ratings`, `uploadImageAsset`, RHF+Zod forms.
- Acceptance link: P5p, P5q, P5v

### Step 14 - Completion sweep

- Files: `features/phase-5-feed-and-post-detail/{NEXT_SESSION,VERIFY}.md`, `CURRENT.md`, `features/phase-5-feed-and-post-detail/PLAN.md` (only if a rescope is needed)
- Change: run the full 15-command VERIFY set via the verifier; run diff-reviewer against SPEC/ACCEPTANCE/VERIFY/RISKS/PLAN; fix findings or move them back into PLAN; tick the P5w roll-up; record evidence in NEXT_SESSION + VERIFY.
- Reuses: verifier + diff-reviewer subagents.
- Acceptance link: P5w + all

## Test Plan

| Test file or command | Coverage | Acceptance link |
| --- | --- | --- |
| `pnpm --filter @legible/validators run test` (`__tests__/feed.test.ts`) | Cursor codec round-trip + stability; feed/interaction schema accept/reject | P5r, P5g, P5j |
| `pnpm --filter @legible/analytics run test` (`captor.test.ts`) | 5 new events spy-tested + default no-op | P5s |
| `pnpm --filter @legible/types run typecheck` | New DTOs compile in isolation | P5r |
| `pnpm --filter supabase run db:reset` | All migrations 0023–0025 + extended seed apply clean | P5t |
| `pnpm --filter supabase run db:assert-feed` | RLS rewrites, helper, triggers, feed/FYP fns + flag present | P5u |
| `pnpm --filter supabase run test:feed-rls` | Feed scope/privacy, pagination, idempotency, depth, notifications, save attribution, comment reactions | P5b,c,f,g,i,j,k,l,m |
| `pnpm --filter supabase run test:fyp` | FYP ordering + breakdown sum + flag-off fallback | P5d, P5u |
| `pnpm --filter supabase run typecheck` | `feed` + `engagement` handlers/types typecheck, no `any` | P5n, P5o |
| `pnpm --filter mobile run test` (`feed`/`post-detail`/`compose` tests) | Tabs/cards/layouts/explainer, post detail + comment heart, compose + rate-it-too | P5a,d,e,h,m,p,q,v |
| `pnpm run lint` / `typecheck` / `pnpm exec prettier --check .` / `pnpm run test` / `pnpm install --frozen-lockfile` / `pnpm -r list --depth -1` | Repo-wide gates green, no `any`, lockfile clean | P5w |

## Verification Sequence

Run during `/goal` in this order (mirrors `VERIFY.md`; stack must be up —
`M-supabase-services-up`):

1. `pnpm install --frozen-lockfile`
2. `pnpm -r list --depth -1`
3. `pnpm run lint`
4. `pnpm run typecheck`
5. `pnpm exec prettier --check .`
6. `pnpm run test`
7. `pnpm --filter @legible/validators run test`
8. `pnpm --filter @legible/analytics run test`
9. `pnpm --filter @legible/types run typecheck`
10. `pnpm --filter mobile run test`
11. `pnpm --filter supabase run typecheck`
12. `pnpm --filter supabase run db:reset`
13. `pnpm --filter supabase run db:assert-feed`
14. `pnpm --filter supabase run test:feed-rls`
15. `pnpm --filter supabase run test:fyp`

## Rollback Plan

- Nothing is in production. All schema changes are forward-only migrations
  (0023–0025); the RLS changes drop-and-recreate named SELECT policies, so a
  later phase reverts by writing a new forward migration. Local rollback is
  `supabase db reset`.
- FYP can be disabled without a migration or client redeploy by flipping
  `feature_flags.fyp_ranking` (the feed falls back to recency).
- The mobile feed/compose ships behind the same EAS/dev build as Phases 1–4; no
  production users.

## Deferred Work

- Notifications bell/inbox/tabs/push (Phase 10) — Phase 5 only writes the rows.
- Full Lists/rankings + Lists Hub + List·Map + Make My Version (Phase 7);
  accolades engine + detail UI (Phase 9). Phase 5 renders those cards + routes
  taps to the shared post-detail.
- Full Search incl. People (Phase 6); full profile-identity surface (Phase 8).
- Report/delete-own-content + deleted-post tombstone polish + admin moderation
  (Phase 11); feed p95 SLO gates + rate-flow timing (Phase 12).
- `feed_entries` fan-out + persisted impressions table + materialized
  `user_interests`; per-user rate limiting beyond Supabase defaults; real
  PostHog/Sentry SDKs + `fyp_impression_to_save` funnel (Phase 12).
