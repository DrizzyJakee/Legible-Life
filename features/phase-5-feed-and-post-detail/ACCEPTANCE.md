# ACCEPTANCE: phase-5-feed-and-post-detail

Every item is independently verifiable and gets a checkbox the `/goal` loop
ticks. Each maps to one or more project [`ACCEPTANCE.md`](../../project/ACCEPTANCE.md)
items (**F1–F7**, **G1–G6**, partial **O3**: `comment_created` / `like_created` /
`save_created` / `feed_session_started`, partial **O4**: `save_from_friend_activity`)
and to the Phase 5 row in [`../../ROADMAP.md`](../../ROADMAP.md). The verification
command(s) for each live in [`VERIFY.md`](VERIFY.md). Items are written to be
provable **without a live storage server, network, or device** wherever possible
(psql against the local stack + Vitest + RNTL with a mocked Supabase client); the
live feed + compose + interaction round-trip on device is the manual check
`M-feed-e2e`.

## Feed (project F1–F7)

- [ ] P5a — **Home tabs are exactly Friends / Following / FYP, no category
  chips.** The Home screen renders a three-segment control labelled Friends,
  Following, FYP and no category filter chips at the top. (RNTL; project **F1**.)
- [ ] P5b — **Friends feed scope.** `GET /feed?tab=friends` returns only
  `activity_events` whose actor is an **accepted friend** of the viewer and whose
  visibility ∈ (`friends`, `public`); muted actors are excluded; the viewer's own
  activity policy is consistent with the seed fixture. Proven by psql over seeded
  users. (project **F2**.)
- [ ] P5c — **Following feed scope.** `GET /feed?tab=following` returns only
  **public** `activity_events` from users the viewer **follows**; non-public and
  non-followed activity is excluded; muted actors excluded. (psql; project **F3**.)
- [ ] P5d — **FYP scoring + explainability.** `GET /feed?tab=fyp` orders public
  activity by the §11 formula (`0.35*interest_match + 0.25*engagement_velocity +
  0.20*taste_similarity + 0.10*recency + 0.10*diversity_bonus − seen_penalty −
  blocked_author_penalty`); on a seeded fixture the ordering matches the expected
  score order, every term column is present and the per-term breakdown sums to the
  total, and the mobile FeedItem exposes `fypScore` so the **dev-mode card
  explainer** renders each term. (psql `test:fyp` + RNTL; project **F4**.)
- [ ] P5e — **Three card types + photo layouts.** Feed renders `rating`,
  `ranking` (list), and `accolade` cards from `activity_events`; a rating card
  with photos renders the **single-large** (1), **2-up** (2), and
  **3+-with-`+N`-overlay** (≥3) layout using the Phase 2 `feed` rendition. (RNTL;
  project **F5**.)
- [ ] P5f — **Server-side feed privacy.** A test viewer **never** sees `private`
  content and **never** sees `friends` content unless they are an accepted
  friend; a blocked author is excluded from every tab. Enforced via `can_view`
  (edge function) + RLS (net), proven by psql across friend / non-friend / owner /
  blocked viewers. (project **F6**, headline RISK.)
- [ ] P5g — **Opaque-cursor pagination, no duplicates.** Pages are delimited by an
  opaque cursor encoding `(created_at, id)`; the cursor codec round-trips and is
  stable (Vitest), and two consecutive psql-driven pages over a fixture (incl. an
  insert between pages) yield **no duplicate and no skipped** items. (Vitest +
  psql; project **F7**.)

## Post detail, comments, likes, saves (project G1–G6)

- [ ] P5h — **Post detail is complete.** `GET /posts/:activityEventId` (and the
  mobile screen) shows full rating/review, item details, **like count + who
  liked**, **friend-ratings summary**, the viewer's **save** state + button, and a
  **"rate it too"** button — assembled in a single round trip (no N+1). (RNTL +
  psql/edge contract; project **G1**.)
- [ ] P5i — **Idempotent like / comment / save.** A duplicate `POST /reactions`
  (like) and duplicate `POST /saves` create **no extra rows** (unique constraint +
  on-conflict); a duplicate `POST /comments` carrying the same `clientToken`
  creates no extra row. (psql; project **G2**.)
- [ ] P5j — **Comments one level deep + visibility-scoped.** A reply targeting a
  top-level comment is accepted; a reply targeting an already-reply (depth 2) is
  **rejected** by the depth guard; a comment is readable only if the viewer
  `can_view` the resolved target post. (psql + validators reject the encodable
  depth-2 shape; project **G3**.)
- [ ] P5k — **Exactly one notification per like/comment.** Liking or commenting on
  **someone else's** post inserts **exactly one** `notifications` row to the
  target owner with the correct `type` (`like` / `comment`); a self-like /
  self-comment inserts **none**. (psql; project **G4**.)
- [ ] P5l — **Save attribution for the discovery loop.** Saving the item from a
  friend's post records `saves.source_user_id` = the post author and
  `saves.source_activity_id` = the activity event. (psql; project **G5**.)
- [ ] P5m — **Per-comment heart toggle.** Each comment renders a heart + reaction
  count; tapping creates a `reactions` row targeting that **comment** and tapping
  again removes it, with the count updating **optimistically** in the UI; the
  toggle is idempotent server-side. (RNTL + psql; project **G6**.)

## Backend surfaces & contracts

- [ ] P5n — **Feed edge function.** `GET /feed?tab=friends|following|fyp&cursor=`
  returns a `FeedPage` of `FeedItem`s with `counts` + `viewerState` populated,
  `can_view`-scoped, mutes excluded, FYP gated by the feature flag; the supabase
  functions workspace typechecks under its Deno tsconfig with no `any`. (supabase
  typecheck + psql; backs F2/F3/F4/F6.)
- [ ] P5o — **Engagement edge function.** `POST/DELETE /comments`,
  `POST/DELETE /reactions`, `POST/DELETE /saves` enforce auth + ownership-on-
  delete, validate their DTOs, apply the idempotency + depth + self-target rules,
  set save attribution, and emit the right events; typechecks with no `any`.
  (supabase typecheck + psql; backs G2/G3/G5.)
- [ ] P5p — **Full rate-and-post compose flow.** From `+`: item search (Phase 3
  `GET /items/search` + import-external + create-custom for misses) → rate screen
  (stars 0.5–5.0 in 0.5 steps, optional review, 0–6 photos via the Phase 2
  pipeline, tags, visibility selector, optional `experienced_at`) →
  `POST /ratings`; submitting produces one `activity_events` row that appears at
  the top of the author's Friends feed. (RNTL; reuses the Phase 3 backend.)
- [ ] P5q — **"Rate it too" entry.** The post-detail "rate it too" button routes
  into the rate screen with the post's item **pre-filled**; publishing returns to
  the feed/post and the new rating is reflected. (RNTL.)

## Shared logic, analytics, data

- [ ] P5r — **Feed/post/interaction DTOs + cursor codec.** `@legible/validators`
  schemas for `FeedTab`, `FeedItem` / `FeedPage`, `FypScoreBreakdown`,
  `PostDetail` / `CommentNode`, `CreateCommentRequest`, `ReactionRequest`,
  `SaveRequest` accept valid fixtures and reject invalids (bad tab, empty/long
  comment body, encodable reply-to-reply, bad save/reaction target type); the
  cursor codec `encode`/`decode` round-trips and is stable. `@legible/types`
  compiles in isolation. (Vitest + types typecheck; backs F7/G3.)
- [ ] P5s — **Engagement analytics events.** The stub captor records
  `feed_session_started` `{tab}`, `like_created` `{activityEventId,authorId}`,
  `comment_created` `{activityEventId,isReply}`, `save_created`
  `{targetType,targetId}`, and `save_from_friend_activity`
  `{targetId,sourceUserId,sourceActivityId}` via an injected spy, defaulting to a
  no-op sink (alongside the existing events). (Vitest; partial **O3** + **O4**.)
- [ ] P5t — **Seed renders all card types + feeds FYP.** `supabase/seed.sql` is
  extended with `created_list` and `earned_accolade` `activity_events` (plus some
  seeded likes / comments / saves) so all three feed card types render and FYP has
  scorable public activity; `db:reset` applies every migration + seed cleanly.
  (db:reset.)
- [ ] P5u — **Visibility-aware interaction RLS + FYP flag.** RLS is enabled on
  `reactions` with a visibility-aware SELECT; the `comments` SELECT policy is
  rewritten to be visibility-aware via `can_view_target`; `saves` SELECT stays
  owner-only; the FYP scoring function and feature-flag mechanism exist and the
  flag-off path serves the recency fallback without error. (psql `db:assert-feed`
  + `test:fyp`.)

## Quality gates

- [ ] P5v — **Mobile RNTL suite green.** `pnpm --filter mobile run test` passes:
  feed tabs (P5a), card types + photo layouts (P5e), FYP dev explainer (P5d), post
  detail (P5h), comment thread + heart toggle + optimistic updates (P5m), the
  compose flow (P5p), and "rate it too" (P5q), against a mocked Supabase client.
- [ ] P5w — **Repo-wide gates green.** `pnpm install --frozen-lockfile`,
  `pnpm -r list --depth -1`, `pnpm run lint`, `pnpm run typecheck`,
  `pnpm exec prettier --check .`, and `pnpm run test` all exit 0; TS strict
  everywhere, no `any` (project A4/A5 stay green).
