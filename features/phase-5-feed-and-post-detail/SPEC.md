# SPEC: phase-5-feed-and-post-detail

> Phase 5 of the Legible Life roadmap. Source-of-truth design lives in
> [`../../project/SPEC.md`](../../project/SPEC.md),
> [`../../project/ACCEPTANCE.md`](../../project/ACCEPTANCE.md) (items **F1–F7**,
> **G1–G6**, partial **O3** — `comment_created`, `like_created`, `save_created`,
> `feed_session_started` — and partial **O4** — `save_from_friend_activity`),
> [`../../ROADMAP.md`](../../ROADMAP.md) (Phase 5 detail), and
> [`../../legible_life_agentic_context_v1_1.md`](../../legible_life_agentic_context_v1_1.md)
> §6 (Home Feed Card Types + Post Detail Requirements), §10
> (`activity_events` / `comments` / `reactions` / `saves` / `stats` DDL), §11
> (Feed, Social Graph, and FYP Design — incl. the binding FYP score formula and
> the MVP pull model + feed ranking rules), and §18 (Feed / Posts / Comments-
> Likes-Saves contracts incl. the `FeedItem` and `MediaAssetPreview` shapes).
> Where this phase doc conflicts with the project docs, the project docs win and
> this phase doc must be amended.

## Problem

Phases 1–4 built the substrate: the data model and indexes (Phase 1), the media
pipeline (Phase 2), the rating write-path — `POST/PATCH/DELETE /ratings` → a
single `activity_events` row + stats recompute via triggers (Phase 3) — and
accounts + the full social graph + the **friend-aware `can_view` /
`are_friends` predicate** with the friends-sensitive RLS rewrite on `ratings`
and `activity_events` (Phase 4). But there is **still no feed**: a logged-in user
sees the five-tab shell with a Home tab that is the Phase 1 placeholder, cannot
see *any* friend's or creator's activity, cannot open a post, and cannot like,
comment, save, or react. The core "Browse Friends feed" and "Discover via
Following + FYP" journeys from the project SPEC do not exist, and the `+` tab is
still a placeholder so there is no way to *create* a post from the app either.

This phase makes Legible Life a **social product you can actually use**. It lands
the three Home feed tabs (**Friends / Following / FYP**, no category chips —
locked navigation), a **server-side privacy-enforced** feed read built on Phase
4's `can_view`, the **explainable FYP scoring formula** from agentic context §11
behind a feature flag, **photo-rich feed cards** for rating / list / accolade
posts (single-large / 2-up / 3+-with-`+N` layouts via the Phase 2 `feed`
rendition), **post detail** (full rating/review, item details, who-liked,
friend-ratings summary, save, "rate it too"), **one-level-deep comments** with a
**per-comment heart reaction toggle**, **idempotent likes / comments / saves**
with **discovery-loop save attribution**, **opaque-cursor pagination**, the
**exactly-one-notification** rule for likes/comments (rows written now; the bell
+ inbox + push are Phase 10), and — per the scope decision below — the **full
mobile rate-and-post `+` compose flow** (item search → rate → optional review /
photos / tags / visibility → publish) so the post→feed loop is real end-to-end
and the post-detail **"rate it too"** button has a working destination.

Building it backend-first behind typed contracts with pure, deterministically
testable logic + psql privacy/idempotency/notification proofs + RNTL screen tests
is the explicit mitigation for the headline RISKS item **"Privacy bugs leak
private/friends-only content"**, plus "Home feed noise", "FYP abuse",
"N+1 risks on post detail", and "Pagination cursor stability". The phase is the
**largest yet** (it folds in the rate-compose UI), so the 20-turn brake is a
first-class risk — see RISKS and §Decisions.

## Goals

- **The Home feed has exactly three tabs.** **Friends · Following · FYP**, no
  category filter chips at the top (locked navigation). Each tab is an
  infinite-scroll feed driven by `GET /feed?tab=&cursor=` and TanStack Query
  `useInfiniteQuery` (F1).
- **Friends and Following read the right activity.** Friends shows activity from
  **accepted friends** where visibility ∈ (`friends`, `public`); Following shows
  **public** activity from **followed** users. Muted users are excluded from both
  (the Phase 4 `mutes` table) (F2, F3).
- **Privacy is enforced server-side.** Every feed / post-detail / comment /
  reaction / save read passes Phase 4's `can_view(viewer, owner, visibility)`
  before returning rows — a test viewer **never** sees `private` content and
  **never** sees `friends` content unless they are an accepted friend; a blocked
  author is excluded. RLS on `comments` / `reactions` is rewritten to be
  visibility-aware as a defense-in-depth net (F6).
- **FYP is scored and explainable.** FYP results are scored by the agentic
  context §11 formula — `0.35*interest_match + 0.25*engagement_velocity +
  0.20*taste_similarity + 0.10*recency + 0.10*diversity_bonus − seen_penalty −
  blocked_author_penalty` — implemented **pragmatically in SQL** over a capped
  window of recent public activity, **behind a feature flag** (default on in dev,
  off-able at first beta cut per RISKS), with a **per-card score breakdown
  surfaced in dev mode** (F4).
- **Cards are photo-rich and cover all three post types.** Rating, list, and
  accolade cards render from `activity_events`; rating cards with photos use the
  **single-large / 2-up / 3+-with-`+N`-overlay** layout, serving the Phase 2
  `feed` rendition (F5).
- **Pagination is stable.** An **opaque cursor** encoding `(created_at, id)` of
  the last item is returned per page; consecutive pages never duplicate or skip
  items even under concurrent inserts (F7).
- **Post detail is complete.** `GET /posts/:activityEventId` returns the full
  rating/review, item details, like count + **who liked**, **friend-ratings
  summary**, the viewer's save state + save button, and a **"rate it too"**
  button — all in a single round trip (no N+1) (G1).
- **Likes / comments / saves are idempotent.** Duplicate POSTs create **no extra
  rows** (likes/saves via unique constraints + on-conflict; comments via a client
  idempotency key) (G2).
- **Comments are one level deep and visibility-scoped.** A reply may target a
  top-level comment but a reply-to-a-reply is rejected; comment reads respect the
  target post's visibility (G3).
- **Engagement notifies exactly once.** Liking or commenting on **someone else's**
  post writes **exactly one** `notifications` row to the target owner with the
  correct `type` (`like` / `comment`); self-actions write none. The bell, inbox,
  tabs, and push are **Phase 10** — Phase 5 only writes the rows (G4).
- **Saves fuel the discovery loop.** Saving the item from a friend's post records
  `source_user_id` and `source_activity_id` for later attribution; the
  `save_from_friend_activity` event fires (G5, partial O4).
- **Comments carry a heart toggle.** Each comment shows a heart + reaction count;
  tapping creates/removes a `reactions` row targeting that comment and the count
  updates **optimistically** (G6).
- **The post→feed loop is real.** The **full `+` rate-and-post compose flow**
  (item search via the Phase 3 `GET /items/search` + import-external +
  create-custom → rate screen: stars 0.5–5.0, optional review, 0–6 photos via the
  Phase 2 pipeline, tags, visibility, `experienced_at` → `POST /ratings`) lands a
  new `activity_events` row that appears in the author's Friends feed; **"rate it
  too"** enters this same rate screen with the item pre-filled (scope decision 1).
- **Engagement events fire.** `feed_session_started`, `like_created`,
  `comment_created`, `save_created`, and `save_from_friend_activity` emit through
  the `@legible/analytics` stub captor with structured properties (partial O3/O4);
  the real PostHog client is still Phase 12.
- **Verified deterministically.** Feed / post / comment / reaction / save DTOs +
  the cursor codec are pure and unit-tested; feed privacy, FYP ordering + score
  breakdown, idempotency, comment depth + visibility, exactly-one-notification,
  save attribution, and comment reactions are proven by psql SQL tests; the feed
  tabs, photo layouts, three card types, post detail, comment thread + heart
  toggle, optimistic updates, the FYP dev explainer, and the full rate-compose
  flow are covered by RNTL screen tests with a mocked Supabase client; the live
  feed + compose + interaction round-trip on device is a documented manual check.
  Mirrors the Phase 4 verification posture.

## Non-goals

This phase lands **the feed, post detail, social interactions, and the rate-
compose flow that feeds them**. It does **not** build the surfaces that other
phases own. Explicitly out of scope here (and the phase that owns each):

- **The notifications bell, inbox, tabs, and push** — **Phase 10** (L1–L4). Phase
  5 **writes** the `like` / `comment` `notifications` rows (G4) but renders no
  bell, no notification center, no push registration.
- **Full Lists / rankings** — create / reorder / list detail / Make My Version /
  Lists Hub / generated covers / List·Map toggle — **Phase 7** (H1–H9). Phase 5
  **renders** list-post cards from seeded `created_list` activity_events and lets
  a list post be liked / commented / saved (save targets the `ranking`), but the
  list-card tap target and list creation are Phase 7 (a minimal "list detail
  pending" route is acceptable until then).
- **The accolades engine** — definitions / XP recalc / earned events / overview +
  detail UI — **Phase 9** (K1–K6). Phase 5 **renders** accolade-post cards from
  seeded `earned_accolade` activity_events; tapping is a stub until Phase 9.
- **Full Search (the five-tab Search surface)** — **Phase 6** (I1–I5). The
  rate-compose flow uses the **Phase 3 minimal item search** (`GET /items/search`
  trigram + import-external + create-custom), **not** the canonical `/search`.
- **The full profile-identity surface** — **Phase 8** (B5, J1–J5). Post detail and
  feed cards link to the **minimal** profile the Phase 4 `GET /profiles/:username`
  already returns.
- **Report / delete-own-account / delete-own-content / admin moderation** —
  **Phase 11** (M3/M4). Phase 5 relies on Phase 4 block/mute for author exclusion;
  reporting, content deletion UI, and the full deleted-post tombstone polish are
  Phase 11. Phase 5 only makes the feed/post-detail read **robust to an already-
  removed target** (404 / minimal tombstone; the comment thread still loads).
- **Beautiful share cards / the share sheet beyond a system share** — Phase 7+.
- **Performance budget gates (N1–N3 feed p95 SLOs; N8/N9 rate-flow timing)** —
  **Phase 12**. Phase 5 commits the query shape (single round trip, existing
  indexes) and an `EXPLAIN ANALYZE` sanity note, not the k6/autocannon gate.
- **Real PostHog / Sentry SDKs.** The five events emit through the
  `@legible/analytics` stub captor; edge functions log via structured
  `console.*`. SDK install + sanity sweep is **Phase 12**.
- **The later feed fan-out model (`feed_entries`) and a persisted impressions
  table.** MVP uses the §11 **pull model** (query `activity_events` at request
  time). `seen_penalty` is computed from a proxy (the viewer's prior interaction
  / authorship), not a persisted impressions table — that is the fan-out era.

## User stories

- As **a user**, I want to open Home and scroll my friends' and the creators I
  follow's taste activity — ratings with reviews, new lists, accolades — and react
  inline, so the app feels like an IG-style feed of taste.
- As **a user**, I want an FYP tab that surfaces public taste I'd care about, with
  the app able to *show me why* a post ranked where it did (dev mode), so the
  recommendations feel explainable, not magic.
- As **a user**, I want to tap a post and see the full review, the item, who liked
  it, what my friends rated it, and a one-tap way to save it or "rate it too".
- As **a user**, I want to comment, reply once, and heart other comments, and have
  my likes / saves / reactions feel instant (optimistic) but be correct on the
  server (idempotent).
- As **a user**, I want to hit `+`, find a title or place, tap stars, optionally
  write a review and add photos, set who sees it, and publish — and immediately see
  my post at the top of my Friends feed.
- As **a security reviewer**, I need the feed and every interaction read to enforce
  visibility server-side via `can_view` + RLS so private/friends content never
  leaks, and notifications to be server-created (one per event, never forgeable).
- As **the build agent**, I need stable `GET /feed`, `GET /posts/:id`,
  `POST/DELETE /comments|/reactions|/saves` surfaces with typed DTOs and the FYP
  score breakdown so Phase 7's lists feed, Phase 9's accolade posts, and Phase 10's
  notifications read these without re-deriving feed assembly or visibility.

## Data model

The tables already exist from Phase 1 §10 migrations: `activity_events`
([`...000009`](../../supabase/migrations/20260528000009_activity_events.sql)),
`comments` / `reactions` / `saves`
([`...000010`](../../supabase/migrations/20260528000010_comments_reactions_saves.sql)),
`item_stats` / `user_stats`
([`...000011`](../../supabase/migrations/20260528000011_stats.sql)), and
`notifications`
([`...000013`](../../supabase/migrations/20260528000013_notifications.sql)).
Phase 4 already shipped `can_view` / `are_friends` and the `ratings` /
`activity_events` SELECT-policy rewrite
([`...000022`](../../supabase/migrations/20260528000022_friend_visibility.sql)).
Phase 5 reuses all of these and adds the following **forward-only** migrations
(exact file split is a PLAN decision; the objects below are binding).

### Visibility-aware RLS on interactions (rewrite + a real gap to close)

Baseline RLS
([`...000014`](../../supabase/migrations/20260528000014_baseline_rls.sql)) left
the interaction tables in a state Phase 5 must fix:

- `comments_select_all` currently lets any authenticated user read **any**
  non-deleted comment regardless of the target post's visibility. **Rewrite** the
  comment SELECT policy to be visibility-aware: a comment is readable only if the
  viewer `can_view` its **resolved target** (the post / rating / ranking it hangs
  off, transitively through `parent_comment_id`).
- **`reactions` has no RLS at all** — migration `0010` creates the table but no
  later migration runs `enable row level security` or adds a policy. Phase 5
  **enables RLS on `reactions`** and adds a visibility-aware SELECT (viewer can
  read a reaction only if they `can_view` its resolved target) + an owner-only
  modify policy.
- `saves_select_owner` (owner-only read) is **correct and stays** — saves are
  private; only the **aggregate** save count is exposed, computed server-side
  (SECURITY DEFINER helper / the feed assembly query), never by reading other
  users' `saves` rows.

A small SECURITY DEFINER helper — e.g. `can_view_target(viewer uuid, target_type
text, target_id uuid) returns boolean` — resolves a polymorphic
(`rating` / `ranking` / `activity_event` / `comment`) target to its owner +
visibility and delegates to `can_view`. **Exact name/shape is a PLAN decision**;
the invariant — *comment/reaction reads are scoped to the target's visibility* —
is binding and SQL-testable.

### Comment depth guard (G3)

A comment with a non-null `parent_comment_id` may only reference a **top-level**
comment (one whose own `parent_comment_id` is null), and its `target_type` /
`target_id` must match its parent's. **Mechanism is a PLAN decision** (a
`BEFORE INSERT` trigger that rejects a reply whose parent already has a parent,
vs. a `CHECK` via a helper) — the invariant *replies are at most one level deep*
is binding and SQL-testable.

### Engagement notification creation (G4)

When a `reactions` row of type `like` or a `comments` row is inserted and the
**actor is not the target owner**, write **exactly one** `notifications` row to
the target owner (`type = 'like'` / `'comment'`, `actor_id = the actor`,
`target_type`/`target_id` = the post). **Mechanism is a PLAN decision** (a DB
`AFTER INSERT` trigger — mirroring the Phase 3 `sync_rating_activity` trigger
pattern — vs. an edge-function handler in the same transaction). The behavior —
*exactly one notification per like/comment on someone else's content, none for
self-actions* — is binding and SQL-testable. No push is sent (Phase 10).

### FYP scoring (F4) + feature flag

A SECURITY DEFINER SQL function (e.g. `fyp_feed(viewer uuid, lim int, before
timestamptz, before_id uuid)`) returns scored public `activity_events` over a
**capped recent window**, computing each §11 term and the total, plus the
per-term breakdown columns for the dev explainer. FYP is **gated by a server-side
feature flag** (default on in dev, off-able at the first beta cut); when off, the
FYP tab serves a **recency-ordered public-activity fallback** (documented, no
crash). **Term definitions, the flag mechanism (config/env vs. a `feature_flags`
row), the window length, and the `taste_similarity` definition (shared-item
rating overlap) are PLAN decisions**; the formula weights, the presence of all
seven terms, and per-card explainability are binding (F4).

> **No new feed table in MVP.** Per project SPEC, the feed uses the **pull
> model** — query `activity_events` at request time with the existing
> `activity_actor_created_idx (actor_id, created_at desc)` and
> `activity_visibility_created_idx (visibility, created_at desc)` indexes. Counts
> (likes/comments/saves) and `viewerState` (liked/saved/commented) are computed in
> the **same round trip** (lateral joins / aggregates), not by client loops. The
> `feed_entries` fan-out table is the documented later seam, not built here.

### Save attribution (G5 — no migration)

`saves.source_user_id` / `saves.source_activity_id` already exist in the §10 DDL.
The engagement function sets them when a save originates from a feed/post-detail
card; the source activity must be one the viewer `can_view`.

### MVP limits (enforced server-side)

`comments.body` non-empty, length-capped · comment depth ≤ 1 · feed page size
capped (e.g. ≤ 30) · FYP window capped · rating compose reuses the Phase 3
server-side limits (rating 0.5–5.0 in 0.5 steps, ≤ 6 photos via Phase 2,
visibility ∈ {private,friends,public}, unique `(user_id,item_id)` upsert) ·
like/save idempotent via unique constraints · self-target reactions allowed but
un-notified.

## Interface

### Edge functions (Supabase Deno runtime, under `supabase/functions/`)

New functions following the Phase 2/3/4 pattern: typechecked handler modules
(importing `@legible/types` / `@legible/validators` / `@legible/analytics`) plus
a Deno entrypoint with injected ports (auth, db, captor) so handlers are
unit-testable without a live runtime. Bodies follow agentic context §18.
Grouping — a `feed` function (read) + an `engagement` function (write) vs. other
splits, and where `GET /posts/:activityEventId` lives — is a **PLAN detail**; the
routes below are binding. The rate-compose flow **reuses the existing Phase 3
`ratings` + `items` functions unchanged** (no new rating backend).

| Method + path | Behavior |
| --- | --- |
| `GET /feed?tab=friends\|following\|fyp&cursor=` | Auth required. Return a `FeedPage` (`{ items: FeedItem[]; nextCursor: string \| null }`), `can_view`-scoped, mutes excluded, opaque cursor on `(created_at, id)`. Friends = accepted-friend activity (friends+public); Following = public activity from followed; FYP = §11-scored public activity behind the flag (with per-card breakdown in dev). Counts + viewerState in one round trip. |
| `GET /posts/:activityEventId` | Auth required, `can_view`-scoped. Return the full post: rating/review, item details, like count + who-liked (`PublicProfile[]`), friend-ratings summary, the viewer's save/like/comment state, and the comment thread (one level, each with reaction count + viewerReacted). Robust to a removed target (404 / tombstone). |
| `POST /comments` | Auth required. Validate `CreateCommentRequest`. Insert a comment on the post (`target_type='activity_event'`) or a one-level reply (`parentCommentId`); reject reply-to-reply; idempotent via `clientToken`; emit `comment_created`; trigger the one notification (if not self). |
| `DELETE /comments/:id` | Auth required; author only. Soft-delete (`deleted_at`). |
| `POST /reactions` | Auth required. Upsert a `reactions` row (`like` on a post, or a heart on a comment); on-conflict-do-nothing (idempotent); emit `like_created` for post likes; trigger the one notification for a post like (if not self). |
| `DELETE /reactions/:id` (or by target) | Auth required; owner only. Remove the reaction. |
| `POST /saves` | Auth required. Insert a `saves` row (`target_type='item'` for rating posts, `'ranking'` for list posts) with optional `sourceUserId`/`sourceActivityId`; on-conflict-do-nothing (idempotent); emit `save_created` and, when from a friend's post, `save_from_friend_activity`. |
| `DELETE /saves/:id` (or by target) | Auth required; owner only. Remove the save. |

Likes & comments are **post-centric**: they target the `activity_event` so counts
/ viewerState are uniform across rating/list/accolade cards and the G4
notification points at the activity_event (scope decision 3). Comment hearts
target the `comment` row (G6). Saves target the underlying `item` / `ranking`
(G5).

### DTOs (`@legible/types` + `@legible/validators`, following §18)

- `FeedTab` — `'friends' | 'following' | 'fyp'`.
- `MediaAssetPreview` — `{ id; url; thumbnailUrl?; width?; height?; blurhash?; altText? }` (§18).
- `FeedItem` — `{ id; type: 'rating'|'ranking'|'accolade'; actor: PublicProfile; createdAt; visibility: 'friends'|'public'; payload; mediaPreview?: MediaAssetPreview[]; counts: { likes; comments; saves }; viewerState: { liked; saved; commented }; fypScore?: FypScoreBreakdown }` (§18 + a dev-only `fypScore`).
- `FeedPage` — `{ items: FeedItem[]; nextCursor: string | null }`.
- `FypScoreBreakdown` — `{ total; interestMatch; engagementVelocity; tasteSimilarity; recency; diversityBonus; seenPenalty; blockedAuthorPenalty }` (dev explainer).
- `PostDetail` — the `GET /posts/:id` body: full rating/review + item + `likeCount` + `likedBy: PublicProfile[]` + `friendRatings` summary + `viewerState` + `comments: CommentNode[]`.
- `CommentNode` — `{ id; author: PublicProfile; body; createdAt; parentCommentId: string | null; reactionCount; viewerReacted; deleted: boolean }`.
- `CreateCommentRequest` — `{ targetType: 'activity_event' | 'comment'; targetId: string; body: string; parentCommentId?: string; clientToken?: string }`.
- `ReactionRequest` — `{ targetType: 'activity_event' | 'comment'; targetId: string; reactionType?: 'like' }`.
- `SaveRequest` — `{ targetType: 'item' | 'ranking'; targetId: string; sourceUserId?: string; sourceActivityId?: string }`.
- **Cursor codec** — pure `encodeCursor({ createdAt, id }) → string` / `decodeCursor(string) → { createdAt, id } | null`, opaque (base64) and stable. Home (`@legible/validators` vs. a small package) is a PLAN decision; the round-trip + stability is Vitest-tested (F7).
- Reuse the Phase 3 `CreateRatingRequest` / `ItemSearchResult` and the Phase 4
  `PublicProfile` / `Visibility` types unchanged for the compose flow + actors.

New schemas accept valid fixtures and reject: bad `FeedTab`; empty / over-length
comment body; a reply targeting a comment that is itself a reply (encodable depth
violation); `SaveRequest.targetType` not in (item, ranking); `ReactionRequest`
bad target type.

### `@legible/analytics` (extend the existing stub captor)

Extend the `AnalyticsEvent` union (today `rating_created` + the three Phase 4
activation events) with the five Phase 5 engagement events, each with structured
properties:

- `feed_session_started` — `{ tab: FeedTab }`.
- `like_created` — `{ activityEventId: string; authorId: string }`.
- `comment_created` — `{ activityEventId: string; isReply: boolean }`.
- `save_created` — `{ targetType: 'item' | 'ranking'; targetId: string }`.
- `save_from_friend_activity` — `{ targetId: string; sourceUserId: string; sourceActivityId: string }`.

Add `emitFeedSessionStarted` / `emitLikeCreated` / `emitCommentCreated` /
`emitSaveCreated` / `emitSaveFromFriendActivity` helpers mirroring
`emitRatingCreated`, spy-tested; `noopCaptor` stays the default until Phase 12.
Whether each fires client-side or in the edge function is a PLAN detail; the
**once-per-event** semantics are binding. (`fyp_impression_to_save`, the
remaining O4 funnel item, is a **Phase 12** funnel concern; Phase 5 may
optionally emit an `fyp_impression` event if cheap — PLAN decides.)

### Mobile app (`apps/mobile`, Expo Router)

- **Home feed.** Replace the Phase 1 Home placeholder with a screen whose top is a
  **Friends · Following · FYP** segmented control (no category chips — F1). Each
  tab uses `useInfiniteQuery` against `GET /feed` with the opaque cursor.
  `feed_session_started` fires on mount per tab. Empty-state (no friends / no
  follows / no FYP supply) shows an inviting nudge + the public/FYP fallback.
- **Feed cards.** `RatingCard` (actor, item, stars, review snippet, photo layout
  **single-large / 2-up / 3+-with-`+N`** using the Phase 2 `feed` rendition via
  `expo-image`; inline like / comment / save / **rate it too**), `ListCard`
  (actor, list title, preview items, counts; like / comment / save-list — tap →
  list-detail route, a Phase 7 stub for now), `AccoladeCard` (actor earned
  badge/level; like / comment — tap stubbed until Phase 9). **Dev-mode FYP
  explainer** renders the `fypScore` breakdown per card on the FYP tab.
- **Post detail** (`/posts/[id]`). Full rating/review, item details, like count +
  who-liked, friend-ratings summary, save button (+ state), **"rate it too"**, and
  the **comment thread**: top-level comments + one level of replies, each with a
  **heart toggle + reaction count** (optimistic). A compose box posts a comment /
  reply.
- **Rate-and-post compose flow (full `+`).** The `+` tab opens item search (Phase 3
  `GET /items/search` + import-external + create-custom for misses) → a rate screen
  (stars 0.5–5.0, optional review, 0–6 photos via the Phase 2 upload→complete→
  attach pipeline, tags, visibility selector, optional `experienced_at`) →
  `POST /ratings`. The new post appears at the top of the author's Friends feed
  (TanStack Query invalidation). **"rate it too"** routes into this same rate
  screen with the item pre-filled.
- **Optimistic interactions.** Like / save / comment-heart use TanStack Query
  optimistic mutate + rollback-on-error + invalidate-on-settle; the idempotent
  server makes retries safe.

### CLI / scripts touched

- `supabase/package.json`: add `db:assert-feed` (asserts the visibility-aware
  `comments` SELECT policy, `reactions` RLS enabled + visibility-aware SELECT, the
  `can_view_target` helper, the comment-depth guard, the like/comment
  notification mechanism, the FYP scoring function, and the FYP feature-flag
  mechanism) and `test:feed-rls` (psql proof of feed privacy, pagination
  non-duplication, idempotency, comment depth + visibility, exactly-one-
  notification, save attribution, comment reactions) and `test:fyp` (psql proof of
  FYP ordering on a fixture + breakdown columns present/sum-to-total + flag-off
  fallback). Same `docker exec … psql` pattern Phase 1/2/3/4 used for
  `db:assert-*` / `test:*-rls`.
- `supabase/seed.sql`: extend so the feed renders **all three card types** —
  add `created_list` and `earned_accolade` `activity_events` (and a handful of
  seeded likes / comments / saves) — and so FYP has scorable public activity.
  Listed in PLAN Allowed Files.
- New packages (if any) get standard `test` / `typecheck` / `lint` scripts so
  repo-wide `pnpm -r` gates pick them up.

## Dependencies

### Tooling / runtime (unchanged from Phase 1–4)

- pnpm 10.x, Node 20 LTS, `supabase` CLI + Docker for the local stack; the Deno
  runtime bundled with the Supabase CLI for `functions` typecheck/serve;
  jest-expo + React Native Testing Library (already wired) for the new screen
  tests.

### Libraries

- **No new runtime library is expected.** The mobile app already has
  `expo-image` ~3 (feed renditions), `expo-image-picker` ~17 (compose photos),
  `@tanstack/react-query` ~5 (infinite feed + optimistic mutations), RHF + Zod
  (compose form), and `@supabase/supabase-js` ~2. Map / gesture-heavy libs are
  **not** needed (List·Map is Phase 7). If PLAN finds a gap (e.g. a segmented-
  control primitive), it adds it to `@legible/ui` rather than a new dep.
- `zod` ^3 (already present) for the new DTO schemas. The pure FYP scoring is in
  **SQL**, so no scoring library; the cursor codec is hand-rolled (base64).

### Services

- **Supabase** local stack for `db:reset` / `db:assert-feed` / `test:feed-rls` /
  `test:fyp` and the manual live e2e check. No external metadata-provider call is
  on the feed read path; the compose flow's item search reuses the Phase 3
  `items` function (provider keys live only in edge-function env, as in Phase 3).

### Env vars

- Reuse `EXPO_PUBLIC_SUPABASE_URL`, `EXPO_PUBLIC_SUPABASE_ANON_KEY`,
  `SUPABASE_SERVICE_ROLE_KEY` from Phase 1, and the Phase 3 provider keys for the
  compose flow's item import.
- New: a **server-side FYP feature-flag** value (env/config) gating FYP scoring —
  default on in dev; documented in `.env.example`. Never bundled into
  `EXPO_PUBLIC_*` as a trust boundary; the client just calls `GET /feed?tab=fyp`
  and the server decides.

## Observability

- **Logs.** Edge functions emit structured `console.*` JSON (request id, route,
  feed tab, viewer id, target id, outcome; never secrets or tokens). Sentry
  breadcrumbs wired in Phase 12.
- **Metrics.** Phase 5 owns five engagement events (partial O3 + O4):
  `feed_session_started`, `like_created`, `comment_created`, `save_created`
  (O3), and `save_from_friend_activity` (O4) — through the `@legible/analytics`
  stub captor with structured properties. No real PostHog client until Phase 12;
  `fyp_impression_to_save` funnel assembly is Phase 12.
- **Alerts.** None in Phase 5. (FYP abuse / report-driven downranking is Phase 11;
  the FYP feature flag is the in-phase kill switch.)

## Deployment

- **Feature flag.** **FYP is feature-flagged** (server-side, default on in dev,
  off-able at the first beta cut per the RISKS "FYP abuse" + rollback plan).
  Friends and Following are foundational and not gated. The mobile feed surface is
  flag-aware so FYP can be disabled without redeploying the client.
- **Migration.** Yes — the visibility-aware `comments` SELECT rewrite, `reactions`
  RLS enable + policies, the `can_view_target` helper, the comment-depth guard,
  the like/comment notification mechanism, and the FYP scoring function + flag.
  All forward-only SQL under `supabase/migrations/`. Local rollback =
  `supabase db reset`.
- **Rollback plan.** Nothing is in production. Schema additions are additive; RLS
  changes use drop-and-recreate of the named SELECT policies in a forward
  migration. FYP can be turned off via the flag without a migration. The mobile
  feed ships behind the same EAS/dev build; no production users yet.

## Out of scope / future work

- Notifications bell / inbox / tabs / push (Phase 10) — Phase 5 only writes
  `like`/`comment` notification rows.
- Full Lists / rankings + Lists Hub + List·Map + Make My Version (Phase 7) —
  Phase 5 renders list-post cards only.
- Accolades engine + overview/detail UI (Phase 9) — Phase 5 renders accolade-post
  cards only.
- Full five-tab Search incl. People (Phase 6) — compose uses Phase 3 item search.
- Full profile-identity surface (Phase 8) — cards/post-detail link to the minimal
  profile.
- Report / delete-own-account / delete-own-content / admin moderation + full
  deleted-post tombstone polish (Phase 11) — Phase 5 only makes reads robust to a
  removed target.
- Feed p95 SLO gates (N1–N3) and rate-flow timing (N8/N9) — Phase 12.
- Real PostHog / Sentry SDK install + sanity sweep + `fyp_impression_to_save`
  funnel (Phase 12).
- `feed_entries` fan-out model + persisted impressions table + materialized
  `user_interests` — post-MVP scale work; MVP uses the pull model + proxy
  `seen_penalty`.
- Per-user rate limiting on `POST /comments|/reactions|/saves|/ratings` beyond
  Supabase defaults (documented RISK; hardened pre-TestFlight in Phase 11/12).

## Decisions locked at /scope-feature

User-confirmed during the scope interview (2026-05-29):

1. **Phase 5 ships the full `+` rate-and-post compose flow** (item search →
   rate → optional review / photos / tags / visibility / `experienced_at` →
   publish), reusing the Phase 3 `ratings` + `items` backend, so the post→feed
   loop is real end-to-end and post-detail **"rate it too"** has a working,
   item-pre-filled destination. This is the **largest** of the offered options and
   makes Phase 5 the biggest phase yet — see RISKS "20-turn brake" for the
   backend-first sequencing mitigation; the `+`-tab item-search entry is the
   trimmable tail if the brake looms ("rate it too" is the guaranteed path).
2. **FYP implements all seven §11 terms pragmatically in SQL**, behind a
   server-side feature flag (default on in dev, off-able at first beta cut), with
   a per-card score breakdown surfaced in dev mode. `taste_similarity` =
   shared-item rating overlap; `seen_penalty` = a proxy from prior interaction /
   authorship (no persisted impressions table in MVP). Proven by `test:fyp`.
3. **Likes and comments are post-centric — they target the `activity_event`.**
   Counts / `viewerState` are per-post and uniform across rating / list / accolade
   cards, and the G4 notification points at the activity_event. Comment hearts
   target the `comment` row (G6); saves target the underlying `item` / `ranking`
   (G5).
4. **`reactions` RLS gap is closed and `comments` SELECT is made visibility-aware
   in Phase 5.** Baseline RLS left `reactions` with no policy and `comments`
   readable by anyone; Phase 5 enables/rewrites both via a `can_view_target`
   helper. `saves` SELECT stays owner-only (private; aggregate count only). Phase
   11 still owns the full RLS audit + CI regression gate.

## Open questions / blockers

Unknowns recorded in prose for `/plan-feature` to resolve or for `/goal` to
surface — **not** placeholders in any executable area.

1. **Edge-function grouping.** A `feed` (read) + `engagement` (write) function vs.
   other splits; and whether `GET /posts/:activityEventId` lives in `feed`, in a
   dedicated `posts` function, or alongside `ratings`. PLAN decides; routes above
   are binding.
2. **`can_view_target` helper shape.** Signature, where the polymorphic
   target→(owner, visibility) resolution lives (one SQL function vs. inlined per
   policy), and how a `comment` target resolves transitively through
   `parent_comment_id` to the root post. PLAN pins the object `db:assert-feed`
   asserts.
3. **Comment-depth + notification mechanism.** DB triggers (mirroring Phase 3's
   `sync_rating_activity`) vs. edge-function handlers in one transaction, for both
   the one-level-deep guard and the exactly-one-notification rule. PLAN decides
   what `db:assert-feed` / `test:feed-rls` assert.
4. **Comment idempotency mechanism (G2 for comments).** A client `clientToken`
   uniqueness key vs. a short-window dedup on `(user_id, target, body)`. Likes /
   saves are idempotent via their existing unique constraints + on-conflict —
   confirm comments' approach. PLAN picks the testable mechanism.
5. **Feed counts + viewerState query strategy.** Confirm the single-round-trip
   shape (lateral joins / aggregate subqueries over `reactions` / `comments` /
   `saves`) that computes `counts` + `viewerState` + who-liked + friend-ratings
   without N+1, and the save-count aggregate that respects `saves` being
   owner-read-only (SECURITY DEFINER helper). Query-time aggregation per the pull
   model; denormalized counters are the deferred seam. PLAN commits the shape +
   an `EXPLAIN ANALYZE` note.
6. **FYP term precision + flag mechanism + window.** Exact SQL for each §11 term
   (esp. `taste_similarity` = shared-item overlap and `interest_match` = viewer
   top-categories/tags vs. post), the scoring window length, and the flag home
   (config/env vs. a `feature_flags` row) + the flag-off fallback (recency).
   PLAN pins these so `test:fyp` can assert ordering deterministically.
7. **`seen_penalty` source without an impressions table.** Proxy from the
   viewer's prior interaction (liked / saved / commented / own authorship) vs. a
   lightweight persisted signal. Default: proxy (no impressions table — that is
   the fan-out era). PLAN confirms what `test:fyp` asserts.
8. **Cursor codec home + shape.** Pure helper in `@legible/validators` vs. a small
   `@legible/feed` package; base64 of `(created_at, id)`. PLAN picks so the Vitest
   target is concrete.
9. **Deleted-post handling depth.** `GET /posts/:id` of an already-removed
   `activity_event` → 404 vs. a minimal tombstone payload; the comment thread
   still loads. Default: minimal/robust; the full delete-own-content UI +
   tombstone polish is Phase 11. PLAN confirms the contract.
10. **`+`-compose item-search entry depth.** Reuse the Phase 3 `GET /items/search`
    + import-external + create-custom **as-is** (default) vs. any thin wrapper.
    No new item backend. PLAN confirms; this entry is the trimmable tail under the
    brake (decision 1).
11. **List/accolade card tap targets.** Confirm list-card → a Phase 7 "list detail
    pending" route and accolade-card → a Phase 9 stub are acceptable in Phase 5
    (cards render + are interactable; deep targets land later).

## Blockers

- **B-supabase-services-up.** The local stack must be up (`supabase start`)
  before the SQL-backed verifier commands (`db:reset`, `db:assert-feed`,
  `test:feed-rls`, `test:fyp`) run — carried over from Phase 1/2/3/4.
- **B-provider-keys-for-compose (soft).** The compose flow's *external* item
  import (TMDB / Google Books / Google Places / Spotify) needs the Phase 3
  provider keys in edge-function env for a **live** import; the automated gate
  (item search over seeded `items` + create-custom + the rate write path) does
  **not** require them, exactly as Phase 3 documented.
