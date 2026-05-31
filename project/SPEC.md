# SPEC: Legible Life

Source-of-truth design lives in [`legible_life_agentic_context_v1_1.md`](../legible_life_agentic_context_v1_1.md) and [`legible_life_technical_design_agentic_build_plan_v1_1.pdf`](../legible_life_technical_design_agentic_build_plan_v1_1.pdf). This SPEC is the binding distillation; if the doc and this SPEC disagree, this SPEC wins and the doc gets updated.

## Problem

People rate, review, and rank things across many disconnected silos — Letterboxd for movies, Goodreads for books, Yelp/Google for restaurants, Spotify for music, Notes app for personal lists. None of these make a person's cross-category taste legible, shareable, or social with the people they actually trust. There is no "social identity layer" above these review verticals. Legible Life fills that gap: a mobile-first taste ledger where every rating, review, and ranking builds a living taste profile and feeds a clean IG-like social feed of what friends and trusted creators love.

## Goals

- Users sign up, build a profile, and friends/follows take less than two minutes from cold start.
- Users can rate any item (movie, show, album, book, restaurant, bar, place, event) in under 10 seconds for a known item; under 20 seconds with one photo attached.
- The Home feed (Friends, Following, FYP) feels like an editorial IG-style social feed of taste, not a generic activity log.
- Custom rankings/lists are first-class social objects with like, comment, save, share, and "make my version" interactions.
- Profile is a taste-identity surface: Top 5s, taste tags, featured lists, stats, accolades — not an account-settings page.
- Every feed, search, and profile read enforces visibility (private/friends/public) server-side.
- Photos are first-class on rating posts, list covers, and avatars from MVP day one, with EXIF stripping and visibility-aware delivery.
- App ships to an internal TestFlight beta with crash reporting, analytics, and basic admin moderation.

## Non-goals

- Replacing IMDb/Letterboxd/Goodreads/Yelp/Spotify at the feature level. Legible Life is the social identity layer above them.
- Direct messaging, threaded comments deeper than one reply level, or group chats.
- Maps, reservations, ticketing, paid business pages, or affiliate links in MVP.
- Imports from Letterboxd, Goodreads, Spotify, or Google Maps in MVP (deferred to post-MVP Phase D).
- Advanced ML recommendations. MVP FYP uses an explainable rule-based score, not a learned model.
- Video posts, stories, filters, or photo albums in MVP.
- Android client and a full web app in MVP. iOS-first with TestFlight beta; web is restricted to public share pages (lists, profiles, shareable cards) and not a primary surface.
- Creator monetization, paid subscriptions, or analytics dashboards.
- Detailed creator/business verification beyond a simple `is_creator` flag.

## Users and top journeys

### Primary personas

1. **The tastemaker (Jake / target user).** NYC-based, opinionated about movies, restaurants, bars, and books. Wants a clean place to log what they love, rank favorites, and have friends see and react to their taste.
2. **The friend.** Follows the tastemaker's recommendations. Cares more about what their actual friends think than about global scores. Uses the app to discover and save.
3. **The creator/curator.** Builds public lists (e.g. "Best Pizza in NYC"), gathers followers, and is the seed of FYP supply.

### Top journeys

- **Rate-and-post.** Open app → `+` → search title/place → tap stars → optional review and photos → set visibility → publish. Post lands in Friends feed and profile activity within seconds.
- **Browse Friends feed.** Open Home → Friends tab → scroll cards (rating posts, list posts, accolade posts) → like / comment / save / "rate it too" inline.
- **Build a custom ranking.** Lists tab → Create → title + description → add items in order → set cover image → publish. List card appears on profile and in Lists hub.
- **Discover via Following + FYP.** Following tab shows public creator activity; FYP surfaces trending public lists scored by interest/engagement/recency/taste similarity. The Lists hub additionally surfaces an editorial **Featured by Legible** rail above algorithmic Featured/Trending.
- **Profile as identity.** Tap profile → see Top 5s (Movies, Albums, Books, Restaurants, Date Spots), taste tags, percentage-weighted Top Genres/Categories, featured lists, recent activity, accolades with levels, XP, and percentile rank.
- **Make my version.** From a creator's list, tap "Make my version" → copy items + order with attribution → reorder/edit → publish.
- **Notifications.** Bell icon top-right → tabs (All / Likes / Comments / Follows / Lists / Accolades). Push only for high-signal events.
- **Browse a list as a map.** Lists with location-bearing items (places/restaurants/bars/date spots) toggle between **List** and **Map** views on List Detail.
- **React to comments.** Each comment shows a per-comment reaction count (heart + number); tapping toggles the viewer's reaction.

## Data model

Postgres (Supabase) with these core tables. Full DDL lives in `legible_life_agentic_context_v1_1.md` §10 and is the migration source-of-truth.

| Entity | Purpose |
|---|---|
| `profiles` (extends `auth.users`) | username, display_name, bio, avatar_url, default_visibility, is_creator |
| `friendships` | mutual social graph (status: pending/accepted/rejected/blocked) |
| `follows` | one-way creator follows |
| `items` | universal rateable thing (category, title, source, source_id, location, metadata jsonb) |
| `ratings` | user_id, item_id, rating_value 0.5–5.0, review_text, visibility, experienced_at — unique (user_id, item_id) |
| `tags`, `rating_tags` | reusable tags applied to ratings |
| `rankings`, `ranking_items` | custom ordered lists with positions, notes, cover_image, source_ranking_id for "make my version" attribution |
| `comments` | polymorphic across rating/ranking/activity_event/comment (one level of replies) |
| `reactions` | polymorphic like/react across rating/ranking/activity_event/comment |
| `saves` | polymorphic saves across item/ranking with source attribution |
| `activity_events` | feed event ledger (verb: rated/reviewed/created_list/updated_list/earned_accolade/liked/commented/saved/followed) |
| `notifications` | recipient inbox with read_at |
| `accolades`, `user_accolades` | rule-based badges with levels, XP-based progress, threshold, and (derived) percentile rank against all users and viewer's friends |
| `item_stats`, `user_stats` | denormalized aggregate counters refreshed on relevant events |
| `media_assets`, `media_attachments` (+ optional `media_renditions`) | uploaded image metadata + polymorphic attachments to profile/rating/ranking/ranking_item/comment/item with role (avatar/cover/gallery/inline/thumbnail) |

### Categories

`movie`, `show`, `album`, `song`, `book`, `restaurant`, `bar`, `place`, `event`, `podcast`, `game`, `other`.

### Visibility

`private` | `friends` | `public`. Recommended defaults: ratings = `friends`, lists = `public`, comments inherit target, saves are private (only aggregate count is exposed).

### Rating scale

Internal: 0.5–5.0 in 0.5 increments. Display: stars out of 5 or "Legible Score" = rating × 2 out of 10 (e.g., 4.35 → 8.7).

### Storage buckets

`media-originals-private` | `media-public-renditions` | `media-private-renditions` | `share-cards-public`. Renditions: thumb 256 / feed 1080 / detail 1600 / original.

## Interface

### Mobile navigation (locked — agents must not change)

Bottom tabs: **Home · Search · + · Lists · Profile**. Notifications behind top-right bell. Home feed tabs: **Friends · Following · FYP** (no category filter chips). Search tabs: **Top · People · Lists · Titles · Places**. Profile tabs: **Top 5s · Lists · Activity · Accolades**. Lists Hub tabs: **Featured · Following · Trending**, with an editorial **Featured by Legible** rail above the algorithmic Featured rail. List Detail offers a **List · Map** view toggle when the ranking contains location-bearing items.

### Public API/function surface

Privacy-sensitive reads (feed, search, profile, item scores) run server-side as Supabase Edge Functions (or Node/Fastify if migrated). Full contracts in agentic context §18; binding endpoints:

```text
Auth/Profile
  GET    /me
  PATCH  /me/profile
  GET    /profiles/:username
  GET    /profiles/:id/activity
  GET    /profiles/:id/lists
  GET    /profiles/:id/accolades

Social graph
  POST   /friends/request
  POST   /friends/accept
  DELETE /friends/:id
  POST   /follows/:userId
  DELETE /follows/:userId
  GET    /social/friends
  GET    /social/following
  GET    /social/suggestions

Search
  GET    /search?q=&tab=top|people|lists|titles|places

Items
  GET    /items/:id
  POST   /items/import-external
  POST   /items/create-custom
  GET    /items/:id/ratings
  GET    /items/:id/friend-score
  GET    /items/:id/global-score

Media
  POST   /media/upload-url
  POST   /media/complete
  GET    /media/:id
  DELETE /media/:id
  POST   /media/attachments
  PATCH  /media/attachments/reorder
  DELETE /media/attachments/:id

Ratings/Posts
  POST   /ratings
  PATCH  /ratings/:id
  DELETE /ratings/:id
  GET    /posts/:activityEventId

Feed
  GET    /feed?tab=friends|following|fyp&cursor=

Lists/Rankings
  POST   /rankings
  PATCH  /rankings/:id
  DELETE /rankings/:id
  GET    /rankings/:id
  POST   /rankings/:id/items
  PATCH  /rankings/:id/reorder
  POST   /rankings/:id/make-my-version
  GET    /rankings/hub?tab=featured|following|trending|friends

Comments/Likes/Saves
  POST   /comments
  DELETE /comments/:id
  POST   /reactions
  DELETE /reactions/:id
  POST   /saves
  DELETE /saves/:id

Notifications
  GET    /notifications?tab=all|likes|comments|follows|lists|accolades
  PATCH  /notifications/:id/read
  PATCH  /notifications/read-all

Accolades
  GET    /accolades/me
  GET    /profiles/:id/accolades
  POST   /internal/accolades/recalculate
```

All request/response shapes are Zod-validated and TypeScript types are generated from schema. See agentic context §18 for DTO shapes (`CreateRatingRequest`, `FeedItem`, `SearchResult`, media upload contracts, etc.).

### Profile surfaces (UI contract)

- **Top 5 cards** for the five MVP categories: **Movies, Albums, Books, Restaurants, Date Spots** (Date Spots is the user-facing label for the `bar` + `restaurant` blended Top 5 surface). Manually curated by the owner; falls back to highest-rated items in the category when uncurated.
- **Taste Identity tags** chosen by the user from a suggested set (Thoughtful, Cinematic, Adventurous, NYC Native, Indie Leaning, Food Explorer, Nightlife Scout, etc.).
- **Top Genres / Categories** displayed as percentage-weighted chips (e.g. Sci-Fi 89%, Thriller 87%, Indie 86%, Cocktails 91%, Hidden 88%). Percentages are derived from the user's rating distribution within each category, normalized to that user's own activity (not a global comparison). Algorithm and definition land in the Profile phase scope.
- **Stats row** above Top 5s: Ratings, Reviews, Lists, Followers (or Likes received on early profile builds, per mockup).
- **Featured Lists** strip below stats, populated by `rankings.is_featured_on_profile = true`.

### Accolades surfaces (UI contract)

- **Accolades Overview** screen shows a grid of earned/in-progress accolades, a total **Accolades Earned** count, and two percentile-rank stats: **Top X% Among All Users** and **Top Y% Among Friends**, calculated against the user's `accolades_earned` count (and surfaced only when the user has at least one earned accolade and the comparison cohort is non-trivial).
- **Accolade Detail** screen shows the badge, current Level / next Level, a current/next-level XP bar (e.g. 1,250 / 1,500 XP), a checklist of the rule's contributing requirements with x/y progress (e.g. "Rate 250 movies 250/250", "Write 50 reviews 42/50", "Get 150 saves from friends 112/150", "Add 25 movies to lists 25/25"), Recent Milestones, and a Next Level Reward description.
- **XP model:** each accolade definition declares a level table mapping `level → xp_threshold`. The accolade engine computes XP from the rule's contributing requirements; `user_accolades.progress` stores current XP, `threshold` stores the next-level XP target, `level` stores the current earned level.

### Comments surfaces (UI contract)

- Each comment displays a heart-shaped reaction toggle with the comment's reaction count. Tapping toggles the viewer's `reactions` row targeting that comment. Counts update optimistically.

### List Detail surfaces (UI contract)

- List Detail offers a **List · Map** segmented control. The Map view is enabled only when ≥ 1 item in the ranking has resolvable lat/lng (from `items.location_lat`/`items.location_lng`). When fewer than 2 items have location, the Map control is hidden.

## Tech stack and versions

| Layer | Choice | Version target |
|---|---|---|
| Mobile | Expo + React Native + TypeScript (strict) | Expo SDK current stable at build start; RN per SDK; TS 5.4+ |
| Navigation | Expo Router | latest stable for chosen SDK |
| UI | Custom design system (Legible theme tokens, no Tailwind RN / no large UI kits) | n/a |
| State/query | TanStack Query | v5.x |
| Forms | React Hook Form + Zod | RHF 7.x, Zod 3.x |
| Backend | Supabase (Postgres + Auth + Storage + Edge Functions) | latest stable platform |
| Database | Postgres | 15.x (Supabase default) with `pgcrypto`, `pg_trgm` extensions |
| Server functions | Supabase Edge Functions (Deno) for privacy-sensitive logic | Deno runtime per Supabase |
| Storage | Supabase Storage with image transformations | latest |
| Search (MVP) | Postgres full-text + trigram | n/a |
| Search (later) | Meilisearch / Typesense / OpenSearch | deferred |
| Notifications | Expo Notifications + APNs | latest |
| Analytics | PostHog | latest |
| Crash/error | Sentry | latest |
| Web share pages | Next.js (under `apps/web`) | 14.x+ |
| Monorepo | **PNPM workspaces only** — no Turborepo / Nx in MVP | pnpm 9.x |
| Lint/format | ESLint + Prettier | latest |
| Tests | Vitest (logic), React Native Testing Library (components), Playwright (web share pages) | latest |
| Node | v20 LTS | n/a |
| Package manager | pnpm | 9.x |

## Repo structure

PNPM workspaces, single git repo:

```text
legible-life/
  apps/
    mobile/         # Expo + RN + Expo Router
    web/            # Next.js public share pages (list/profile/share)
  packages/
    ui/             # shared UI primitives, theme tokens
    types/          # shared TS types and Zod schemas
    validators/     # Zod request/response validators
    config/         # eslint, tsconfig, prettier shareable config
  supabase/
    migrations/
    functions/      # edge functions per privacy-sensitive endpoint
    seed.sql
  docs/
    agent-context.md       # copy of legible_life_agentic_context_v1_1.md
    api-contracts.md
    design-system.md
    testing-plan.md
  pnpm-workspace.yaml
  package.json
```

## Deployment target

- **Mobile:** Expo EAS Build → iOS TestFlight (internal + external testing). App Store submission post-beta.
- **Backend:** Supabase managed project — separate `dev`, `staging`, `prod` projects.
- **Web (share pages):** Vercel (or Cloudflare Pages) for `apps/web`.
- **Domain:** `legiblelife.com` (or chosen) for web share pages and deep-link host.

## Data sources and integrations

External metadata providers committed for MVP:

- **TMDB** — movies and TV. Free API key for non-commercial; commercial review when monetization lands.
- **Google Books** — books. Keyless public endpoint.
- **Google Places** — restaurants, bars, places. Billed usage; require usage caps + per-user quotas.
- **Spotify Web API** — albums and songs. Registered app + client credentials flow.

Every external result is normalized into the `items` table before rating/listing/saving. Users can always **create custom items** when external search misses (`source = 'user_created'`). Admin merge/dedupe is a later concern.

## Performance/scale targets (MVP)

**Feel targets:**

- Cold app launch to Home feed first paint: < 2 s on Wi-Fi, < 3.5 s on LTE.
- Rating a known item (no photo): < 10 s end-to-end (search → select → rate → publish).
- Rating with one photo: < 20 s end-to-end.

**API p95 SLOs (encoded in VERIFY load checks):**

| Endpoint | p95 target |
|---|---|
| `GET /feed?tab=friends` | < 800 ms |
| `GET /feed?tab=following` | < 800 ms |
| `GET /feed?tab=fyp` | < 1000 ms |
| `GET /search?q=` | < 600 ms |
| `POST /ratings` | < 1200 ms |
| `GET /items/:id` (with friend + global score) | < 700 ms |
| `GET /profiles/:username` | < 700 ms |

**Capacity assumption for MVP:** up to 100 closed-beta concurrent users, < 1k ratings/day total. Indexes (defined in §10 DDL) profile cleanly with `EXPLAIN ANALYZE` before TestFlight cut. Feed uses pull model in MVP (query `activity_events` at request time); fan-out (`feed_entries`) deferred.

## Security/compliance constraints

- **Privacy enforcement is server-side.** No client-side trust for visibility filtering. Every feed/search/profile/item endpoint filters by viewer relationship and target visibility before returning rows.
- **Row Level Security (RLS) baseline.** Supabase RLS policies on `ratings`, `rankings`, `activity_events`, `comments`, `saves`, `media_assets`, `media_attachments` enforce visibility at the database layer as a safety net.
- **Media safety.** Reject non-image MIME types and oversized files. Strip EXIF (especially GPS) before display. Use unpredictable object keys (UUIDs). Serve private/friends-only media via signed URLs or a media proxy that re-checks visibility.
- **Account safety.** Block, mute, report, delete own account, delete own content. Admin can hide content, suspend users, hide media assets.
- **Auth.** Supabase Auth with email + password (and Apple Sign-In before App Store submission). Session refresh handled by Supabase SDK.
- **Secrets.** No secrets in `EXPO_PUBLIC_*`. Service role key is server-only. API keys for TMDB / Spotify / Google Places live in edge function env, never bundled.
- **Compliance posture (MVP):** US-based beta, not targeting EU/UK launch. COPPA boundary: age-gate to 13+. Privacy policy + ToS + UGC policy + data deletion flow required pre-TestFlight. GDPR-ready data export/delete is a Phase 7 concern, not a launch blocker for the closed US beta.
- **App Store readiness.** Privacy nutrition labels, third-party SDK disclosure, Sign in with Apple parity, content moderation pipeline minimum.

## Observability

- **Logs:** Edge function structured logs to Supabase (and forwarded to Sentry breadcrumbs on errors once Sentry is wired in Phase 12). Mobile client logs locally; ships error context to Sentry once wired.
- **Metrics (PostHog product events):** activation funnel (account_created, profile_completed, first_friend_added, first_rating_created, first_list_created, first_item_saved); engagement (rating_created, list_created, feed_session_started, comment_created, like_created, save_created, search_executed, profile_viewed); discovery loop (save_from_friend_activity, save_from_list, fyp_impression_to_save, list_view_to_make_my_version).
- **Crash/error:** Sentry on mobile and edge functions. Crash-free sessions target ≥ 99% before App Store submission.
- **Wiring schedule (rescope 2026-05-28):** Sentry + PostHog SDK installation, init, env vars, and the synthetic smoke check were originally scoped to Phase 1. User direction during Phase 1 turn 5 moved this work entirely into **Phase 12 (beta polish + TestFlight)** since neither SDK is exercised by Phases 1–11 (zero users, no real events). Phases 3 / 5 / 7 / 8 emit PostHog event _names_ from their feature code via a stub captor that is wired to the real PostHog client when Phase 12 lands the SDK; Sentry breadcrumbs go through `console.error` until Phase 12.
- **Admin dashboards (MVP-minimum):** Supabase Studio for ad-hoc; a tiny admin route in `apps/web` to view reported content, hide content, suspend users, merge duplicate items, recalc accolades.
- **Alerts (MVP):** Sentry alerts on new issue groups; Supabase database CPU + connection pool soft alerts. No PagerDuty in MVP.

## Success metrics

MVP is successful when, in a 100-user closed beta, all of the following hold over 28 days:

- ≥ 60% of invited users complete account creation and at least one rating (activation).
- ≥ 40% Day-7 retention; ≥ 25% Day-30 retention.
- Median ratings per active user per week ≥ 3.
- ≥ 50% of weekly actives interact (like / comment / save) on at least one friend's post per week.
- ≥ 30% of weekly actives have created at least one list by Day 30.
- "Save from friend activity → later rating" conversion ≥ 15% within 14 days of save.
- Crash-free sessions ≥ 99%.
- No privacy incidents (private/friends content visible to unauthorized viewer).

## Phasing summary

Phases land in `ROADMAP.md` after `/plan-project`. Source-of-truth ordering from agentic context §21:

1. Phase 0 — Product/design foundation (this scope work).
2. Phase 1 — Technical foundation (repo bootstrap, Supabase, auth, theme, base nav).
3. Phase 2 — Rating vertical slice (search → rate → activity event → profile).
4. Phase 3 — Feed + social interactions (Friends/Following/FYP, like/comment/save, post detail).
5. Phase 4 — Lists & rankings (create, reorder, list detail, make my version, share v1).
6. Phase 5 — Profile & accolades (Top 5s, taste tags, featured lists, stats, accolades engine).
7. Phase 6 — Notifications, privacy, safety (bell, push, block/report, admin moderation basics).
8. Phase 7 — Beta polish & TestFlight (onboarding, empty/loading/error states, analytics, crash reporting, TestFlight build).

Media foundation is a cross-cutting concern that lands inside Phase 2 (asset/attachment migrations, upload URL, EXIF strip, ownership checks) and is reused by Phases 4–5.

## Out of scope / future work

Tracked in agentic context §27. Headline items deferred past MVP:

- Imports from Letterboxd / Goodreads / Spotify / Google Maps.
- AI-assisted list creation and taste summaries.
- Beautiful share cards beyond v1.
- Yearly taste recap.
- Creator analytics, verified critic badges, paid features.
- Reservations, ticketing, affiliate links.
- Direct messages, group taste pages.
- Android client validation and full web app.
