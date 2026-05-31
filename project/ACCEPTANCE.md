# ACCEPTANCE: Legible Life

Every item below is independently verifiable. Each phase that lands tightens these checkboxes; the project as a whole is not "done" until every item passes. Per-phase ACCEPTANCE files under `features/phase-*/` decompose each item into testable behaviors with VERIFY commands.

## A. Foundation

- [ ] A1 — `pnpm install` at repo root succeeds; `apps/mobile`, `apps/web`, and all `packages/*` resolve.
- [ ] A2 — `apps/mobile` boots in iOS simulator from `pnpm --filter mobile run ios` and shows the Legible-themed five-tab nav (Home, Search, +, Lists, Profile) with bell in the top-right.
- [ ] A3 — Supabase local dev (or hosted dev project) applies all migrations cleanly via `pnpm --filter supabase run db:reset`; seed.sql populates ≥ 5 demo profiles, ≥ 40 items spread across all MVP categories, ≥ 25 ratings, ≥ 5 rankings, ≥ 3 accolade definitions.
- [ ] A4 — Generated DB types and Zod validators (`packages/types`, `packages/validators`) compile and are consumed by `apps/mobile` and `supabase/functions/*` without `any`.
- [ ] A5 — Strict TS, ESLint, and Prettier pass repo-wide (`pnpm run lint`, `pnpm run typecheck` exit 0).

## B. Accounts & profile

- [ ] B1 — A new user can sign up with email + password, set a unique username, upload an avatar (via shared media service), and land on their own profile within < 90 seconds.
- [ ] B2 — Sign in with Apple is wired and works in the simulator and on a TestFlight build (required for App Store).
- [ ] B3 — Username is unique, 3–20 chars, `[a-z0-9_]+`, validated server-side; conflicts surface a clear error.
- [ ] B4 — Profile edit (display name, bio, avatar, default visibility) persists and re-renders on the profile screen.
- [ ] B5 — Other users' profiles render Top 5s, taste tags, featured lists, recent activity, accolades — with sections collapsing gracefully when empty.

## C. Social graph

- [ ] C1 — User can send/accept/reject/cancel a friend request; mutual `friendships` row reflects `accepted` after both sides agree.
- [ ] C2 — User can follow/unfollow another user; `follows` row is created/removed.
- [ ] C3 — Friend suggestions endpoint returns at most 25 candidates and excludes already-connected and blocked users.
- [ ] C4 — Block and mute work: blocked users cannot see the blocker's content; muted users do not appear in viewer's feed.

## D. Items, ratings, reviews

- [ ] D1 — Search across `items` returns matches by title/subtitle within `items_title_trgm_idx`; results include category and image.
- [ ] D2 — External search hydrates items from TMDB (movie/show), Google Books (book), Google Places (restaurant/bar/place), Spotify (album/song) and normalizes into `items` rows with stable `(source, source_id)` uniqueness.
- [ ] D3 — Create custom item works for any category with `source = 'user_created'`.
- [ ] D4 — User can create a rating with value 0.5–5.0 in 0.5 steps, optional review text, optional 0–6 photos, optional tags, visibility selector, and optional `experienced_at`.
- [ ] D5 — Re-rating the same item updates the existing row (unique `(user_id, item_id)`), does not create a duplicate, and does not double-count in stats.
- [ ] D6 — Each new rating triggers a single `activity_events` row with verb `rated` (or `reviewed` if review_text present) and correct visibility.
- [ ] D7 — `POST /ratings` rejects rating_value outside [0.5, 5.0], non-half-step values, missing item_id, and visibility not in (private/friends/public).

## E. Media

- [ ] E1 — `POST /media/upload-url` returns a short-lived signed URL only for authenticated users and only for accepted MIME types (jpeg/png/webp/heic) and byte_size ≤ 15 MB.
- [ ] E2 — `POST /media/complete` creates a `media_assets` row owned by the uploader and triggers EXIF stripping; `exif_stripped` flips to true before display.
- [ ] E3 — A user cannot attach another user's media asset to any target (server returns 403 and no `media_attachments` row is created).
- [ ] E4 — A `friends`-only rating's media is not retrievable by a non-friend viewer (signed URL absent and direct CDN URL returns 403 or empty).
- [ ] E5 — Avatars (1 image), list covers (≤ 1), and rating posts (≤ 6 photos) all flow through the same `/media/*` pipeline.
- [ ] E6 — Renditions thumb/feed/detail are available for any approved public asset; feed renders the `feed` rendition by default.

## F. Feed

- [ ] F1 — Home tabs are exactly Friends, Following, FYP — no category filter chips at the top.
- [ ] F2 — Friends feed shows only activity from accepted friends where visibility ∈ (friends, public).
- [ ] F3 — Following feed shows only public activity from followed users.
- [ ] F4 — FYP feed scores results by the formula in agentic context §11 (interest_match, engagement_velocity, taste_similarity, recency, diversity_bonus, minus seen_penalty and blocked_author_penalty) and the score is explainable per card in dev mode.
- [ ] F5 — Feed cards include rating posts, list posts, and accolade posts; rating cards with photos render a single large image / 2-up / 3+-with-`+N` overlay layout.
- [ ] F6 — Feed query enforces privacy server-side: a test viewer never sees `private` content and never sees `friends` content unless the viewer is an accepted friend.
- [ ] F7 — Pagination via opaque cursor; consecutive pages do not duplicate items.

## G. Post detail, comments, likes, saves

- [ ] G1 — Post detail shows full rating/review, item details, like count, who liked, friend ratings summary, save button, "rate it too" button.
- [ ] G2 — Like / comment / save are idempotent server-side: duplicate POSTs do not create extra rows.
- [ ] G3 — Comments are one level deep (replies allowed, replies-of-replies disallowed) and respect target visibility.
- [ ] G4 — Liking or commenting on someone else's content creates exactly one notification for the target user with the correct type.
- [ ] G5 — Saving an item from a friend's post records `source_user_id` and `source_activity_id` for later discovery-loop attribution.
- [ ] G6 — Each comment renders a heart toggle with the comment's reaction count; tapping creates/removes a `reactions` row targeting that comment and the count updates optimistically.

## H. Lists / rankings

- [ ] H1 — User can create a ranking with title, optional description, category, visibility, optional cover image, and an initial set of items.
- [ ] H2 — Drag-to-reorder updates `ranking_items.position` and `PATCH /rankings/:id/reorder` is transactional (positions remain unique within a ranking).
- [ ] H3 — List detail shows title, creator, description, save/comment/share counts, ranked items with notes, save-each-item action, comment thread, share sheet, and a primary "Make My Version" button.
- [ ] H4 — `POST /rankings/:id/make-my-version` clones the ranking under the viewer with `source_ranking_id` set; new ranking is independently editable.
- [ ] H5 — Lists hub tabs (Featured, Following, Trending, Friends) each return correctly scoped lists.
- [ ] H6 — List cover defaults to a generated collage from top item images when no cover is uploaded.
- [ ] H7 — Lists hub renders an editorial **Featured by Legible** rail above the algorithmic Featured rail; rail is populated from an admin-curated source (a `rankings.featured_by_legible` flag or equivalent) and is empty-state-safe.
- [ ] H8 — List Detail offers a **List · Map** segmented control; the Map view is enabled only when ≥ 2 items in the ranking have resolvable lat/lng, and the Map control is hidden otherwise.
- [ ] H9 — Map view pins all location-bearing items at their lat/lng with item title/cover thumbnail in the pin's bottom sheet; tapping a pin opens the item detail.

## I. Search

- [ ] I1 — Search tabs are exactly Top, People, Lists, Titles, Places.
- [ ] I2 — Top results mix people, lists, and items and surface People prominently (search must include people from day one).
- [ ] I3 — Trigram + full-text search returns results with relevance ordering; typos within edit distance ≤ 2 still hit common cases.
- [ ] I4 — External fallback hydrates items when local results are sparse (count < N for category) without blocking the local-result render.
- [ ] I5 — Search results respect viewer visibility — no private content surfaces; friends-only content surfaces only to accepted friends.

## J. Profile identity

- [ ] J1 — Profile shows header (avatar/display/username), stats (ratings/reviews/lists/followers/following or likes received), Top 5 cards, taste tags, featured lists, Top Genres/Categories, recent activity, accolades.
- [ ] J2 — Top 5 categories rendered are exactly **Movies, Albums, Books, Restaurants, Date Spots**; can be manually curated by the owner; default ordering uses highest-rated items in the category if user has not curated.
- [ ] J3 — Taste identity tags can be selected from a suggested set and persist on the profile.
- [ ] J4 — Profile tabs are exactly Top 5s, Lists, Activity, Accolades.
- [ ] J5 — Top Genres / Categories are displayed as percentage-weighted chips (e.g. Sci-Fi 89%); percentages are derived from the user's rating distribution per category, documented in the Profile phase scope, and stable enough that re-rendering does not jitter the numbers.

## K. Accolades

- [ ] K1 — Accolade definitions are seeded for at least: Movie Critic L1/L2, Book Worm L1, Food Connoisseur (a.k.a. Food Curator) L1, List Maker L1, Trusted Reviewer (a.k.a. Trusted Recommender) L1, Hidden Gem Finder L1; each definition declares a level table mapping `level → xp_threshold` and the rule's contributing requirements.
- [ ] K2 — On every rating/list/save event for the actor, the accolade engine recalculates the actor's XP progress synchronously and persists to `user_accolades` (`progress` = current XP, `threshold` = next-level XP target, `level` = current earned level).
- [ ] K3 — Hitting a level threshold writes `earned_at` (or bumps `level`), creates an `activity_events` row with verb `earned_accolade`, and creates an `accolade_earned` notification.
- [ ] K4 — Accolade detail screen shows level, current/next-level XP bar (e.g. 1,250 / 1,500 XP), a checklist of the rule's contributing requirements with x/y progress, Recent Milestones, and Next Level Reward.
- [ ] K5 — Accolades overview shows a total **Accolades Earned** counter equal to the sum of earned accolade levels across the user.
- [ ] K6 — Accolades overview shows the viewer's percentile rank as **Top X% Among All Users** and **Top Y% Among Friends**, computed from the user's earned-accolades count against the respective cohorts; the stat is hidden when the comparison cohort has fewer than 10 users with at least one earned accolade.

## L. Notifications

- [ ] L1 — Bell icon shows unread count; opening notifications marks visible items read.
- [ ] L2 — Tabs are exactly All, Likes, Comments, Follows, Lists, Accolades.
- [ ] L3 — Push notifications are sent for: comments on user's content, friend requests, accolade earned. No push for likes or saves in MVP.
- [ ] L4 — A user can disable push categories in Settings; preference persists server-side.

## M. Privacy, safety, moderation

- [ ] M1 — Every rating and ranking has a visibility setting; default for new ratings is `friends`, for new lists is `public`.
- [ ] M2 — Server-side privacy enforcement: a Postgres-level RLS policy plus edge function check rejects any read of content not visible to the requesting user.
- [ ] M3 — Block, mute, report, delete own account, delete own ratings/reviews/lists all work and the UI confirms destructive actions.
- [ ] M4 — Admin route in `apps/web` (auth-gated to admins) can view reported items, hide content, suspend users, hide media assets, merge duplicate items, recalculate accolades.
- [ ] M5 — User can export their own data (ratings + lists + media metadata as JSON) on request, even though full GDPR posture is post-MVP.

## N. Performance / scale (p95 SLOs)

- [ ] N1 — `GET /feed?tab=friends` p95 < 800 ms with 100-user seed, on a `db.t3.medium`-equivalent Supabase instance.
- [ ] N2 — `GET /feed?tab=following` p95 < 800 ms.
- [ ] N3 — `GET /feed?tab=fyp` p95 < 1000 ms.
- [ ] N4 — `GET /search?q=` p95 < 600 ms.
- [ ] N5 — `POST /ratings` (no media) p95 < 1200 ms.
- [ ] N6 — `GET /items/:id` (with friend + global score) p95 < 700 ms.
- [ ] N7 — `GET /profiles/:username` p95 < 700 ms.
- [ ] N8 — Rating flow (known item, no photo) cold→submit ≤ 10 s on iPhone 13-class simulator on Wi-Fi.
- [ ] N9 — Rating flow with one photo ≤ 20 s under the same conditions.
- [ ] N10 — Cold launch → Home feed first paint < 2 s on Wi-Fi.

## O. Observability

> **Rescope (2026-05-28):** O1 ownership moved from Phase 1 to Phase 12.
> Sentry + PostHog SDK install + init + smoke check are pre-launch
> instrumentation and only become useful at TestFlight cut. See
> `features/phase-1-technical-foundation/PLAN.md` "Mid-phase rescope" note
> and project SPEC §Observability "Wiring schedule" for context.

- [ ] O1 — Sentry is wired to mobile and edge functions; a synthetic test error appears in the dashboard. _(Phase 12)_
- [ ] O2 — PostHog activation events (account_created, profile_completed, first_friend_added, first_rating_created, first_list_created, first_item_saved) fire exactly once per user from the right surfaces.
- [ ] O3 — Engagement events (rating_created, list_created, feed_session_started, comment_created, like_created, save_created, search_executed, profile_viewed) fire with structured properties.
- [ ] O4 — Discovery-loop events (save_from_friend_activity, save_from_list, fyp_impression_to_save, list_view_to_make_my_version) fire and are usable in a PostHog funnel.

## P. Release readiness

- [ ] P1 — TestFlight internal build for iOS is produced by EAS Build and installable on a real device.
- [ ] P2 — App icon, splash, App Store metadata draft, privacy nutrition labels prepared.
- [ ] P3 — Privacy policy + ToS + UGC policy + data deletion flow are live and linked from Settings.
- [ ] P4 — Crash-free sessions ≥ 99% over the final 48 hours of internal beta.
- [ ] P5 — Seed content seed.sql has ≥ 20 items per main category so empty-state demos look real.
- [ ] P6 — Repo-wide tests (`pnpm run test`) pass; coverage on privacy, scoring, accolade rules, and feed visibility ≥ 80% lines.
