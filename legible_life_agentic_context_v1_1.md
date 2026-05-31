# Legible Life - Technical Design and Agentic Build Plan

Version: 1.1
Date: 2026-05-27
Prepared for: Jake Askin
Artifact purpose: product context, technical design, and agentic implementation plan for building Legible Life from prototype to final product.

---

## Table of Contents

1. [Executive Summary](#1-executive-summary)
2. [Product Definition](#2-product-definition)
3. [Finalized MVP Product Decisions](#3-finalized-mvp-product-decisions)
4. [Core User Loops](#4-core-user-loops)
5. [MVP Scope](#5-mvp-scope)
6. [Navigation and UX Requirements](#6-navigation-and-ux-requirements)
7. [Technical Architecture](#7-technical-architecture)
8. [Recommended Stack](#8-recommended-stack)
9. [Domain Model](#9-domain-model)
10. [Database Design](#10-database-design)
11. [Feed, Social Graph, and FYP Design](#11-feed-social-graph-and-fyp-design)
12. [Search and Discovery](#12-search-and-discovery)
13. [Ratings, Scores, and Rankings](#13-ratings-scores-and-rankings)
14. [Profiles and Accolades](#14-profiles-and-accolades)
15. [Notifications](#15-notifications)
16. [Privacy, Safety, and Moderation](#16-privacy-safety-and-moderation)
17. [External Integrations](#17-external-integrations)
18. [API and Function Contracts](#18-api-and-function-contracts)
19. [App Structure and Repo Plan](#19-app-structure-and-repo-plan)
20. [Agentic Coding Execution Plan](#20-agentic-coding-execution-plan)
21. [Phased Roadmap](#21-phased-roadmap)
22. [MVP Step-by-Step Build Plan](#22-mvp-step-by-step-build-plan)
23. [Testing, QA, and Release](#23-testing-qa-and-release)
24. [Analytics and Success Metrics](#24-analytics-and-success-metrics)
25. [Operational Necessities](#25-operational-necessities)
26. [Risks and Mitigations](#26-risks-and-mitigations)
27. [Final Product Roadmap](#27-final-product-roadmap)
28. [Agent Prompts and Working Agreements](#28-agent-prompts-and-working-agreements)
29. [MVP Definition of Done](#29-mvp-definition-of-done)
30. [Photo and Media Upload Architecture](#30-photo-and-media-upload-architecture)

---

## 1. Executive Summary

Legible Life is a social taste ledger where users rate, review, rank, share, and discover everything they watch, read, listen to, eat, drink, visit, and experience.

The product's core thesis:

> Every rating, review, and ranking should build a living taste profile.

The app should feel like the Legible Home brand extended from the home into personal life and culture. Legible Home is a living ledger for the home. Legible Life is a living ledger for taste, experiences, identity, and trusted recommendations.

The MVP should focus on five pillars:

1. **Rate** - quickly rate movies, shows, music, books, restaurants, bars, places, and events.
2. **Review** - optionally add short reviews, notes, tags, and context.
3. **Rank** - create custom shareable lists such as "Jake's Top NYC Date Spots" or "Top Movies of 2025".
4. **Discover** - see what friends, followed curators, and FYP recommendations are rating and ranking.
5. **Identify** - convert activity into a profile with Top 5s, lists, taste identity tags, stats, and accolades.

The MVP should not attempt to replace IMDb, Letterboxd, Google Reviews, Yelp, Goodreads, or Spotify at the feature level. The opportunity is to create the cross-category social identity layer above all of them.

The highest-priority user behavior is:

> I just experienced something. I rate it in seconds. My friends can see it, discuss it, save it, and it improves my profile.

The highest-priority design behavior is:

> Open the app and see a clean IG-like feed of what friends are rating, reviewing, ranking, and saving.

Pictures are an MVP requirement, not a later enhancement. Users must be able to add photos to ratings/reviews, list items, list covers, avatars, and profile surfaces. The photo system should use direct-to-storage uploads, client-side compression, thumbnails, EXIF stripping, CDN delivery, and visibility-aware access so that friends-only and private content remains protected.

---

## 2. Product Definition

### Product Name

**Legible Life**

### Core Positioning

**Your living ledger of taste.**

### Longer Positioning

Legible Life helps you track what you love, share it with friends, and discover what matters through people you trust.

### One-Sentence Product Spec

Build a mobile-first social taste ledger where users quickly rate experiences, create custom rankings, see friends' opinions and global scores, and turn everything they love into a living profile.

### Product Category

Legible Life is not just a review app. It is a social ledger and identity platform for taste.

### Core Categories

MVP categories:

- Movies
- TV shows
- Music/albums
- Books
- Restaurants
- Bars
- Places
- Events
- Lists/rankings
- People/creators

Later categories:

- Podcasts
- Games
- Travel
- Hotels
- Products
- Recipes
- Classes/workouts
- Museums/exhibits
- Sports games
- Personal experiences

### Brand and Visual Direction

Legible Life should follow the Legible Home visual system:

- Warm cream background.
- Charcoal typography.
- Terracotta/orange primary accent.
- Thin architectural line art.
- Soft cards and rounded corners.
- Understated grid/draft-line motifs.
- Clean editorial layouts.
- Human, tasteful, refined, not gamified chaos.

Suggested design tokens:

| Token | Suggested Value | Usage |
|---|---:|---|
| `color.background` | `#F8F1E6` | Main app background |
| `color.surface` | `#FFF9F0` | Cards and panels |
| `color.surfaceMuted` | `#F1E7D8` | Secondary cards |
| `color.text` | `#171A1D` | Primary text |
| `color.textMuted` | `#61666B` | Secondary text |
| `color.accent` | `#C9583C` | Buttons, active tabs, highlights |
| `color.accentDark` | `#A94731` | Pressed states |
| `color.border` | `#E4D8C8` | Dividers and card borders |
| `color.gold` | `#C78F2E` | Rating stars and accolades |

---

## 3. Finalized MVP Product Decisions

These decisions should guide all implementation work unless explicitly changed.

### Bottom Navigation

The bottom navigation should be:

1. **Home** - feed.
2. **Search** - search people, lists, titles, places, and categories.
3. **+** - primary rate/create action.
4. **Lists** - rankings hub.
5. **Profile** - user taste profile.

There should not be a separate bottom tab for Activity. Notifications live behind the bell icon in the top right.

### Home Feed Tabs

The Home feed uses three high-level tabs only:

1. **Friends** - mutual friends and close social graph.
2. **Following** - public creators, curators, critics, influencers, and non-mutual follows.
3. **FYP** - recommendations based on user interests, trending lists, taste similarity, saved items, and engagement.

Do not use category filters at the top of the Home feed. Category filters can become unwieldy as the app expands.

### Search Requirements

Search must support people from day one.

Search tabs:

- Top
- People
- Lists
- Titles
- Places

The default Top tab should mix people, lists, and rateable items.

### Notifications

Use a bell icon in the top-right of main screens. Notifications include:

- Likes
- Comments
- Follows
- Saves
- List activity
- Accolades
- Friend requests, if using mutual friends

### Profile Requirements

The profile is one of the most important surfaces. It should include:

- Avatar, display name, username.
- Rating count, review count, list count, likes/saves received.
- Follow/friend button.
- Top 5 cards.
- Taste identity tags.
- Featured lists.
- Top genres/categories.
- Recent activity.
- Accolades.

Profile tabs:

- Top 5s
- Lists
- Activity
- Accolades

### Lists Requirements

Custom rankings/lists are first-class social objects. They must support:

- Like.
- Comment.
- Save.
- Share.
- Make my version.
- Save individual items.
- Add items to user's own lists.

Examples:

- Jake's Top NYC Date Spots
- Jake's Top Movies of 2025
- Jake's Favorite Books All Time
- Best Pizza in NYC
- Hidden Cocktail Bars in Brooklyn
- Movies That Changed My Life

---

## 4. Core User Loops

### Loop 1: Rating Loop

1. User experiences something.
2. User taps `+`.
3. User searches/selects or creates the item.
4. User rates it.
5. User optionally reviews, adds photos, tags, adds to a list, and sets visibility.
6. The rating creates a post.
7. Friends can like, comment, save, view photos, and rate it too.
8. Profile, item score, and activity feed update.

### Loop 2: Feed Loop

1. User opens Home.
2. User sees Friends, Following, or FYP feed.
3. User reacts to a rating/review/list.
4. User comments or saves an item/list.
5. User later experiences the saved item and rates it.
6. New activity re-enters the feed.

### Loop 3: Ranking Loop

1. User creates a custom ranking.
2. User adds and orders items.
3. User publishes to friends or public.
4. Other users like, comment, save, share, or make their version.
5. The ranking appears on profile and in feeds.
6. Ranking saves and engagement contribute to accolades and status.

### Loop 4: Identity Loop

1. Ratings and rankings accumulate.
2. The user's profile becomes more expressive.
3. Accolades unlock based on behavior and influence.
4. The user shares profile, Top 5s, lists, or accolades.
5. New users enter through shared taste artifacts.

---

## 5. MVP Scope

### MVP Goal

Prove that users want to rate everyday culture and real-world experiences, see friends' activity, interact with lists, and maintain a living taste profile.

### MVP Must-Haves

| Area | Must-Have Features |
|---|---|
| Accounts | Sign up, sign in, username, avatar, profile basics |
| Social graph | Mutual friends and one-way follows |
| Home feed | Friends, Following, FYP tabs |
| Rating | Universal `+ Rate` flow |
| Reviews | Optional short text review |
| Photos/media | Add pictures to rating posts, reviews, lists, list covers, avatars, and profile surfaces |
| Comments | Comments on rating posts and lists |
| Likes | Like rating posts, comments, and lists |
| Saves | Save items and lists |
| Lists | Create, edit, reorder, publish, share rankings |
| Search | Search people, lists, titles, places |
| Profile | Top 5s, stats, taste tags, featured lists, recent activity, accolades |
| Item pages | Own score, friends' ratings, global score, reviews, save/rate action |
| Notifications | Bell-based notification center |
| Accolades | Rule-based badges with levels/progress |
| Privacy | Public, friends, private visibility controls |

### MVP Should-Haves

- Shareable web pages for public lists and profiles.
- Basic share cards for lists.
- Multi-photo post galleries with reorder/delete.
- Automatic thumbnails, blurred placeholders, and cover image selection.
- Seeded content for onboarding and demos.
- Contact-based friend discovery or invite links.
- Simple blocking and reporting.
- Push notifications, at least for comments and likes.

### MVP Deferrals

Do not include in the first build unless the core app is complete:

- Advanced AI recommendations.
- Reservations.
- Ticketing.
- Complex maps.
- Paid business pages.
- Creator monetization.
- Import from Letterboxd, Spotify, Goodreads, or Google Maps.
- Deep analytics for creators.
- Direct messages.
- Complex threaded comments beyond one-level replies.
- Full moderation tooling beyond report/block/admin review.

---

## 6. Navigation and UX Requirements

### Primary App Tabs

```text
Home     Search     +     Lists     Profile
```

### Screen Map

```text
Auth
  - Welcome
  - Sign up
  - Sign in
  - Username setup
  - Onboarding interests
  - Find friends

Home
  - Friends feed
  - Following feed
  - FYP feed
  - Post detail
  - Comments sheet

Search
  - Top results
  - People results
  - Lists results
  - Titles results
  - Places results
  - Item detail
  - Profile detail

Create (+)
  - Rate item
  - Attach photos
  - Create list
  - Create item if not found
  - Quick post review

Lists
  - Featured lists
  - Following lists
  - Trending lists
  - Friends' lists
  - List detail
  - Create/edit ranking
  - Make my version

Profile
  - Top 5s
  - Lists
  - Activity
  - Accolades
  - Edit profile
  - Avatar and profile cover photo upload
  - Settings

Notifications
  - All
  - Likes
  - Comments
  - Follows
  - Saves
  - Lists
  - Accolades
```

### Home Feed Card Types

The feed should feel like an IG-style social feed, but optimized for taste objects.

1. **Rating post**
   - Actor, item, category, rating, review snippet, item image.
   - Actions: like, comment, save, share, rate it too.

2. **List post**
   - Actor, list title, preview items, saves/comments/likes.
   - Actions: like, comment, save list, make my version, share.

3. **Accolade post**
   - Actor earned badge/level.
   - Actions: like, comment, view accolade.

4. **Profile milestone post**
   - Optional later: Top 5 changed, list reached saves, trend milestone.

### Post Detail Requirements

Post detail should include:

- Full rating/review.
- Item details.
- Likes count.
- Comments.
- Who liked it.
- Friend ratings summary.
- Save button.
- Rate it too button.

### List Detail Requirements

List detail should include:

- Title.
- Creator.
- Description.
- Visibility.
- Save count, comment count, share count.
- `Make My Version` primary action.
- Ranked items.
- Notes per item.
- Save each item.
- Comment thread.
- Share sheet.

---

## 7. Technical Architecture

### Architecture Principles

1. **Unified item model** - every movie, restaurant, book, album, bar, place, event, or custom object is an item.
2. **Activity-first social system** - ratings, lists, comments, saves, and accolades generate activity events.
3. **Privacy-aware reads** - every feed/search/profile query must respect visibility and social graph.
4. **MVP speed with scalable seams** - start with a managed backend, but keep service boundaries clear.
5. **Agent-friendly codebase** - TypeScript, generated types, small modules, strong conventions, seed data, automated checks.

### Logical Architecture

```text
Mobile App (Expo / React Native)
  -> Auth session
  -> API/Edge Functions
  -> Postgres database
  -> Object storage
  -> External metadata providers
  -> Notification service
  -> Analytics and crash reporting

Core services:
  - Auth/Profile service
  - Item/Search service
  - Rating/Post service
  - Feed service
  - Social graph service
  - List/Ranking service
  - Accolades service
  - Notification service
  - Share/deep link service
```

### MVP Data Flow: Rating a Movie

```text
User taps + Rate
  -> Search item
  -> Select item
  -> Create rating
  -> Upsert rating row
  -> Create activity_event row
  -> Update item_stats async/sync
  -> Recalculate user counters/accolade progress
  -> Create notifications for relevant interactions later
  -> Rating appears in Friends feed
  -> Rating appears on profile activity
  -> Rating appears on item page
```

---

## 8. Recommended Stack

### Recommended MVP Stack

| Layer | Recommendation | Reason |
|---|---|---|
| Mobile app | Expo + React Native + TypeScript | Fast MVP, strong agentic coding support, iOS polish, future Android optional |
| Navigation | Expo Router | File-based routing and predictable screen structure |
| UI | Custom design system using React Native components | Matches Legible brand and avoids generic UI kits |
| State/query | TanStack Query | Clean async state, caching, mutations, retries |
| Forms | React Hook Form + Zod | Typed validation and consistent form flows |
| Backend | Supabase | Auth, Postgres, storage, edge functions, good MVP speed |
| Database | Postgres | Relational model fits users, items, ratings, lists, comments, social graph |
| Server functions | Supabase Edge Functions or Node/Fastify | Feed/search/privacy logic should not live only in client code |
| Storage | Supabase Storage or S3-compatible storage | Avatars, list covers, post photos, user uploads, share images |
| Image pipeline | Supabase Storage transformations, imgproxy, Cloudflare Images, or server-side Sharp | Resize originals, create thumbnails, strip EXIF, generate blurhash placeholders, and keep feeds fast |
| Search MVP | Postgres full-text + trigram | Enough for first users and agent-friendly implementation |
| Search later | Meilisearch, Typesense, or OpenSearch | Better ranking, typo tolerance, facets, scale |
| Notifications | Expo Notifications + APNs | Mobile push and in-app notification handling |
| Analytics | PostHog or Amplitude | Product event tracking and funnels |
| Crash/error | Sentry | Mobile and backend error visibility |
| Web share pages | Next.js or Expo Router web | Public list/profile pages and SEO-ready entry points |

### Why Not Build Native SwiftUI First

SwiftUI can be a strong choice for a polished iOS-only final product. However, for this MVP, React Native/Expo is preferable because:

- Agentic coding tools are generally strongest with TypeScript apps.
- The app has many social/product flows that need fast iteration.
- Shared types can be used across mobile, backend functions, and web share pages.
- Future Android support remains possible.

If the Legible Home codebase is already SwiftUI and there is a strong reason to share native modules or brand components, this decision can be revisited. Otherwise, Expo/TypeScript is the recommended path.

---

## 9. Domain Model

### Core Entities

| Entity | Purpose |
|---|---|
| User | Account and identity |
| Profile | Public-facing profile metadata |
| Friendship | Mutual friend relationship |
| Follow | One-way following relationship |
| Item | Any rateable thing |
| MediaAsset | Uploaded image/video metadata and storage reference |
| MediaAttachment | Join model connecting media to posts, ratings, lists, profiles, or comments |
| Rating | User score and review for an item |
| Comment | Comment on post/list/comment |
| Reaction | Like/react to post/list/comment |
| Save | User saved item/list |
| Ranking | Custom list/ranking created by a user |
| RankingItem | Item within a ranking |
| ActivityEvent | Feed event generated by actions |
| Notification | In-app notification |
| Accolade | Badge definition |
| UserAccolade | User progress and earned badge |
| ItemStats | Aggregated global stats for item |
| UserStats | Aggregated profile stats |

### Item Categories

Use stable category values, but allow category-specific metadata through JSON.

```text
movie
show
album
song
book
restaurant
bar
place
event
podcast
game
other
```

Restaurants and bars can both be represented as places with subtypes, but keeping `restaurant` and `bar` category values is useful for UX and accolades.

### Visibility Values

```text
private
friends
public
```

Default visibility should be user-configurable. Recommended default for ratings: friends. Recommended default for public creator lists: public.

---

## 10. Database Design

The schema below is a practical MVP foundation. It should be implemented as migrations and evolved with generated TypeScript types.

### Extensions

```sql
create extension if not exists pgcrypto;
create extension if not exists pg_trgm;
```

### Users and Profiles

```sql
create table profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  username text unique not null,
  display_name text not null,
  bio text,
  avatar_url text,
  location_label text,
  default_visibility text not null default 'friends'
    check (default_visibility in ('private', 'friends', 'public')),
  is_creator boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index profiles_username_trgm_idx on profiles using gin (username gin_trgm_ops);
create index profiles_display_name_trgm_idx on profiles using gin (display_name gin_trgm_ops);
```

### Social Graph

```sql
create table friendships (
  id uuid primary key default gen_random_uuid(),
  requester_id uuid not null references profiles(id) on delete cascade,
  addressee_id uuid not null references profiles(id) on delete cascade,
  status text not null default 'pending'
    check (status in ('pending', 'accepted', 'rejected', 'blocked')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (requester_id, addressee_id)
);

create table follows (
  follower_id uuid not null references profiles(id) on delete cascade,
  following_id uuid not null references profiles(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (follower_id, following_id)
);

create index friendships_requester_idx on friendships(requester_id, status);
create index friendships_addressee_idx on friendships(addressee_id, status);
create index follows_following_idx on follows(following_id);
```

### Items

```sql
create table items (
  id uuid primary key default gen_random_uuid(),
  category text not null,
  title text not null,
  subtitle text,
  description text,
  image_url text,
  source text,
  source_id text,
  canonical_key text,
  location_lat numeric,
  location_lng numeric,
  city text,
  region text,
  country text,
  metadata jsonb not null default '{}'::jsonb,
  created_by uuid references profiles(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (source, source_id)
);

create index items_title_trgm_idx on items using gin (title gin_trgm_ops);
create index items_category_idx on items(category);
create index items_metadata_gin_idx on items using gin (metadata);
```


### Media Assets and Attachments

Images must be first-class records, not bare URLs stored on posts. Store original images privately, generate smaller public/signed renditions, and attach media through a generic attachment table.

```sql
create table media_assets (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references profiles(id) on delete cascade,
  storage_provider text not null default 'supabase',
  bucket text not null,
  object_key text not null,
  original_filename text,
  mime_type text not null,
  byte_size integer not null,
  width integer,
  height integer,
  blurhash text,
  dominant_color text,
  alt_text text,
  moderation_status text not null default 'pending'
    check (moderation_status in ('pending', 'approved', 'flagged', 'rejected')),
  exif_stripped boolean not null default false,
  created_at timestamptz not null default now(),
  deleted_at timestamptz,
  unique (bucket, object_key)
);

create table media_attachments (
  id uuid primary key default gen_random_uuid(),
  media_asset_id uuid not null references media_assets(id) on delete cascade,
  owner_id uuid not null references profiles(id) on delete cascade,
  target_type text not null
    check (target_type in ('profile', 'rating', 'ranking', 'ranking_item', 'comment', 'item')),
  target_id uuid not null,
  role text not null default 'gallery'
    check (role in ('avatar', 'cover', 'gallery', 'inline', 'thumbnail')),
  sort_order integer not null default 0,
  created_at timestamptz not null default now(),
  unique (target_type, target_id, role, sort_order)
);

create index media_assets_owner_idx on media_assets(owner_id, created_at desc);
create index media_attachments_target_idx on media_attachments(target_type, target_id, sort_order);
create index media_attachments_asset_idx on media_attachments(media_asset_id);
```

MVP media limits:

- Rating/review post: 0-6 photos.
- Ranking/list cover: 0-1 cover photo.
- Ranking item note: 0-3 photos later; not required for first MVP cut.
- Avatar: 1 image.
- Profile cover: optional; can be deferred if profile remains clean without it.

Security requirements:

- Strip EXIF metadata, especially GPS coordinates, before images become visible.
- Reject unsupported MIME types and enforce size limits before upload completion.
- Use signed URLs for private/friends-only assets or a proxy function that checks visibility.
- Public assets may use CDN URLs only after moderation status is approved or not required for the content class.

### Ratings and Reviews

```sql
create table ratings (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references profiles(id) on delete cascade,
  item_id uuid not null references items(id) on delete cascade,
  rating_value numeric(3,1) not null check (rating_value >= 0.5 and rating_value <= 5.0),
  review_text text,
  visibility text not null default 'friends'
    check (visibility in ('private', 'friends', 'public')),
  experienced_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (user_id, item_id)
);

create index ratings_user_created_idx on ratings(user_id, created_at desc);
create index ratings_item_idx on ratings(item_id);
create index ratings_visibility_idx on ratings(visibility);
```

### Tags

```sql
create table tags (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  category text,
  created_at timestamptz not null default now(),
  unique (name, category)
);

create table rating_tags (
  rating_id uuid not null references ratings(id) on delete cascade,
  tag_id uuid not null references tags(id) on delete cascade,
  primary key (rating_id, tag_id)
);
```

### Rankings and Lists

```sql
create table rankings (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references profiles(id) on delete cascade,
  title text not null,
  slug text,
  description text,
  category text,
  visibility text not null default 'public'
    check (visibility in ('private', 'friends', 'public')),
  cover_image_url text,
  is_featured_on_profile boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table ranking_items (
  id uuid primary key default gen_random_uuid(),
  ranking_id uuid not null references rankings(id) on delete cascade,
  item_id uuid not null references items(id) on delete cascade,
  position integer not null,
  note text,
  created_at timestamptz not null default now(),
  unique (ranking_id, item_id),
  unique (ranking_id, position)
);

create index rankings_user_created_idx on rankings(user_id, created_at desc);
create index rankings_title_trgm_idx on rankings using gin (title gin_trgm_ops);
create index ranking_items_ranking_position_idx on ranking_items(ranking_id, position);
```

### Activity Events

```sql
create table activity_events (
  id uuid primary key default gen_random_uuid(),
  actor_id uuid not null references profiles(id) on delete cascade,
  verb text not null,
  target_type text not null,
  target_id uuid not null,
  item_id uuid references items(id) on delete cascade,
  ranking_id uuid references rankings(id) on delete cascade,
  visibility text not null default 'friends'
    check (visibility in ('private', 'friends', 'public')),
  metadata jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

create index activity_actor_created_idx on activity_events(actor_id, created_at desc);
create index activity_visibility_created_idx on activity_events(visibility, created_at desc);
create index activity_item_idx on activity_events(item_id);
create index activity_ranking_idx on activity_events(ranking_id);
```

Suggested `verb` values:

```text
rated
reviewed
created_list
updated_list
earned_accolade
liked
commented
saved
followed
```

### Comments, Reactions, and Saves

```sql
create table comments (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references profiles(id) on delete cascade,
  target_type text not null check (target_type in ('rating', 'ranking', 'activity_event', 'comment')),
  target_id uuid not null,
  parent_comment_id uuid references comments(id) on delete cascade,
  body text not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz
);

create table reactions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references profiles(id) on delete cascade,
  target_type text not null check (target_type in ('rating', 'ranking', 'activity_event', 'comment')),
  target_id uuid not null,
  reaction_type text not null default 'like',
  created_at timestamptz not null default now(),
  unique (user_id, target_type, target_id, reaction_type)
);

create table saves (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references profiles(id) on delete cascade,
  target_type text not null check (target_type in ('item', 'ranking')),
  target_id uuid not null,
  source_user_id uuid references profiles(id) on delete set null,
  source_activity_id uuid references activity_events(id) on delete set null,
  created_at timestamptz not null default now(),
  unique (user_id, target_type, target_id)
);

create index comments_target_idx on comments(target_type, target_id, created_at);
create index reactions_target_idx on reactions(target_type, target_id);
create index saves_user_idx on saves(user_id, created_at desc);
```

### Stats

```sql
create table item_stats (
  item_id uuid primary key references items(id) on delete cascade,
  rating_count integer not null default 0,
  rating_avg numeric(3,2),
  review_count integer not null default 0,
  save_count integer not null default 0,
  list_count integer not null default 0,
  updated_at timestamptz not null default now()
);

create table user_stats (
  user_id uuid primary key references profiles(id) on delete cascade,
  rating_count integer not null default 0,
  review_count integer not null default 0,
  ranking_count integer not null default 0,
  likes_received_count integer not null default 0,
  saves_received_count integer not null default 0,
  comment_count integer not null default 0,
  updated_at timestamptz not null default now()
);
```

### Accolades

```sql
create table accolades (
  id uuid primary key default gen_random_uuid(),
  key text unique not null,
  name text not null,
  description text not null,
  category text,
  level integer not null default 1,
  rule jsonb not null,
  icon_key text,
  created_at timestamptz not null default now()
);

create table user_accolades (
  user_id uuid not null references profiles(id) on delete cascade,
  accolade_id uuid not null references accolades(id) on delete cascade,
  progress integer not null default 0,
  threshold integer not null default 1,
  level integer not null default 1,
  earned_at timestamptz,
  updated_at timestamptz not null default now(),
  primary key (user_id, accolade_id)
);
```

### Notifications

```sql
create table notifications (
  id uuid primary key default gen_random_uuid(),
  recipient_id uuid not null references profiles(id) on delete cascade,
  actor_id uuid references profiles(id) on delete set null,
  type text not null,
  target_type text,
  target_id uuid,
  metadata jsonb not null default '{}'::jsonb,
  read_at timestamptz,
  created_at timestamptz not null default now()
);

create index notifications_recipient_created_idx on notifications(recipient_id, created_at desc);
create index notifications_unread_idx on notifications(recipient_id, read_at) where read_at is null;
```

---

## 11. Feed, Social Graph, and FYP Design

### Social Graph Model

Use both mutual friends and one-way follows.

| Relationship | Meaning | Used In |
|---|---|---|
| Friendship | Mutual social relationship | Friends feed, friends-only visibility, friend score |
| Follow | One-way interest relationship | Following feed, creator discovery |

A user can follow a creator without being friends. A user can also be friends with someone and follow them implicitly.

### Feed Tabs

#### Friends

Includes activity from accepted mutual friends where visibility is either `friends` or `public`.

Primary content:

- Ratings with reviews.
- New lists.
- List updates.
- Accolades.
- Saved list activity, later.

#### Following

Includes public activity from accounts the user follows.

Primary content:

- Public ratings.
- Public lists.
- Creator recommendations.
- Accolades/milestones from creators.

#### FYP

Includes public activity and lists recommended by interest, trending status, and taste similarity.

MVP FYP should be simple and explainable. It does not require machine learning.

Suggested FYP score:

```text
score =
  0.35 * interest_match
+ 0.25 * engagement_velocity
+ 0.20 * taste_similarity
+ 0.10 * recency
+ 0.10 * diversity_bonus
- seen_penalty
- blocked_author_penalty
```

Signals:

- Categories the user rates most.
- Tags the user uses or saves.
- Lists the user saves.
- Creators the user follows.
- Items the user's friends liked or saved.
- Public lists with strong save/comment velocity.
- Similarity between user's ratings and the creator's ratings.

### Feed Generation Strategy

#### MVP Pull Model

For MVP, query `activity_events` at request time:

- Friends feed: actor in viewer's friend IDs.
- Following feed: actor in followed IDs and public visibility.
- FYP: public activity scored by query and app logic.

This is simpler and adequate for early users.

#### Later Fan-Out Model

At scale, introduce `feed_entries`:

```sql
create table feed_entries (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references profiles(id) on delete cascade,
  activity_event_id uuid not null references activity_events(id) on delete cascade,
  rank_score numeric not null default 0,
  feed_type text not null,
  seen_at timestamptz,
  created_at timestamptz not null default now(),
  unique (user_id, activity_event_id, feed_type)
);
```

Use background jobs to fan out friend/following activity and compute FYP entries.

### Feed Ranking Rules

Prioritize:

1. Ratings with review text.
2. New custom lists.
3. Commented-on posts.
4. Items with high friend engagement.
5. Accolades with meaningful level upgrades.
6. Plain ratings.

Downrank:

- Very frequent low-context activity from one user.
- Duplicate updates to the same list.
- Old activity unless highly engaged.
- Content from muted users.

---

## 12. Search and Discovery

### Search Must Cover

1. People.
2. Lists/rankings.
3. Titles/items.
4. Places.
5. Categories/tags.

### Search UX

Search screen tabs:

```text
Top | People | Lists | Titles | Places
```

Top results should mix the most relevant results across entities.

### MVP Search Backend

Use Postgres full-text and trigram search:

- `profiles.username`
- `profiles.display_name`
- `items.title`
- `items.subtitle`
- `rankings.title`
- `rankings.description`

Use external providers to hydrate missing items only when needed.

### Search Flow

```text
User types query
  -> local debounce
  -> search-unified function
  -> query app database first
  -> if not enough results, query external metadata APIs
  -> normalize results into item/search result DTOs
  -> user selects existing item or imports external result
```

### Create If Not Found

Every category needs a fallback create flow.

Example:

- A local event is not in external search.
- A private party should not be public globally.
- A small bar/restaurant is not found.

User-created items should default to `source = 'user_created'` and can later be merged/deduplicated by admins.

---

## 13. Ratings, Scores, and Rankings

### Rating Scale

Use a 5-star scale with half-star increments.

Internal value:

```text
0.5, 1.0, 1.5, ..., 5.0
```

Display:

```text
4.5 / 5
```

For Legible Score, convert to 10-point display if desired:

```text
rating_value * 2 = Legible Score out of 10
```

Example: 4.35 average becomes 8.7 Legible Score.

### Scores on Item Pages

Each item page should show:

1. User's own rating.
2. Friends' score.
3. Global score.

Friends' score is the differentiator and should appear before global score when available.

### Friend Score Calculation

For a viewer and item:

```sql
select avg(r.rating_value), count(*)
from ratings r
where r.item_id = :item_id
  and r.user_id in (:viewer_friend_ids)
  and r.visibility in ('friends', 'public');
```

### Global Score Calculation

Use public ratings by default:

```sql
select avg(rating_value), count(*)
from ratings
where item_id = :item_id
  and visibility = 'public';
```

Optionally include friends-only ratings in aggregate without exposing individual user data. For MVP, keep this simple and use public ratings for global score.

### Rankings

Rankings are custom ordered lists. They can be category-specific or mixed.

Examples:

- Top Movies of 2025.
- Favorite Books All Time.
- Top NYC Date Spots.
- Best Bars in Brooklyn.
- Favorite Things of the Year.

Ranking features:

- Add item.
- Reorder via drag and drop.
- Add note per item.
- Save individual item.
- Like list.
- Comment on list.
- Save list.
- Make my version.
- Share.

### Make My Version

This creates a copy of the list owned by the viewer.

Rules:

- Copy title with editable prefix, e.g. "Jake's Top NYC Date Spots" -> "My Top NYC Date Spots".
- Copy items and order.
- Preserve attribution to source ranking.
- Let user reorder, remove, and add items before publishing.

Schema addition for attribution:

```sql
alter table rankings add column source_ranking_id uuid references rankings(id) on delete set null;
```

---

## 14. Profiles and Accolades

### Profile Purpose

The profile is the identity layer. It should not look like a generic account page. It should answer:

- What does this person love?
- What are their strongest categories?
- What lists define their taste?
- How influential or trusted are they?
- What have they rated recently?

### Profile Sections

1. Header.
2. Stats.
3. Top 5 cards.
4. Taste identity tags.
5. Top genres/categories.
6. Featured lists.
7. Recent activity.
8. Accolades.

### Top 5 Cards

MVP Top 5s:

- Movies.
- Albums.
- Books.
- Restaurants.
- Bars/date spots.

Top 5 can be manually curated or generated from highest ratings. Manual curation should win because profile identity is expressive.

### Taste Identity Tags

Tags can be manually selected or suggested from behavior.

Examples:

- Thoughtful.
- Cinematic.
- Adventurous.
- NYC Native.
- Indie Leaning.
- Food Explorer.
- Nightlife Scout.

### Accolades Engine

Accolades should be rule-based in MVP.

Accolade dimensions:

- Category activity.
- Review volume.
- List creation.
- Saves received.
- Likes received.
- Friend rank.
- Creator influence.

MVP accolade examples:

| Accolade | Rule |
|---|---|
| Movie Critic Level 1 | Rate 25 movies |
| Movie Critic Level 2 | Rate 75 movies and write 10 movie reviews |
| Book Worm Level 1 | Rate 10 books |
| Food Curator Level 1 | Rate 10 restaurants or bars |
| List Maker Level 1 | Create 3 lists |
| Trusted Recommender Level 1 | Receive 10 saves from friends |
| Hidden Gem Finder Level 1 | Receive 5 saves on items with low global rating count |

### Accolade Recalculation

Accolades can be recalculated after relevant events:

- Rating created/updated.
- Review created/updated.
- Ranking created/updated.
- Save created.
- Like created.
- Comment created.

MVP approach:

- Synchronous recalculation for the acting user after the event.
- Later move to background jobs.

---

## 15. Notifications

### Notification Types

| Type | Trigger |
|---|---|
| like_rating | Someone likes user's rating post |
| comment_rating | Someone comments on user's rating post |
| like_list | Someone likes user's list |
| comment_list | Someone comments on user's list |
| save_item | Someone saves an item from user's activity/list |
| save_list | Someone saves user's list |
| follow | Someone follows user |
| friend_request | Someone sends friend request |
| friend_accept | Friend request accepted |
| accolade_earned | User earns badge or level |
| list_remix | Someone makes their version of user's list |

### Notification Center UX

Tabs:

```text
All | Likes | Comments | Follows | Lists | Accolades
```

### Push Notifications

MVP push should support:

- Comments on user's posts/lists.
- Friend requests.
- Accolade earned.

Do not overdo push early. The app should feel refined, not noisy.

---

## 16. Privacy, Safety, and Moderation

### Visibility Rules

Every rating and ranking has visibility:

- Private - only owner.
- Friends - owner and accepted friends.
- Public - everyone.

Search results should only show content visible to the viewer.

### Default Visibility

Recommended defaults:

- Ratings: friends.
- Lists: public, unless user profile default is private/friends.
- Comments: inherit target visibility.
- Saves: private by default unless shown as aggregate count.

### Privacy Necessities

- Hide exact real-time location behavior.
- Do not show "currently at" place behavior.
- Experiences should be historical or user-posted.
- Block users.
- Remove friends/followers.
- Mute users.
- Report content.
- Delete own account.
- Delete own ratings/reviews/lists.

### Moderation Necessities

MVP admin tooling can be simple:

- View reported comments/posts/lists.
- Hide content.
- Suspend user.
- Merge duplicate items.
- Remove offensive user-created items.

Do not launch public FYP without report/block/moderation basics.

---

## 17. External Integrations

External metadata is useful, but the app should not be blocked by it. The unified item model and create-if-not-found flow are more important.

### Metadata Provider Strategy

| Category | MVP Strategy | Later Strategy |
|---|---|---|
| Movies/TV | External movie/TV database API or seeded catalog | Rich provider integration, where-to-watch links |
| Music | External music metadata API or manual items | Spotify/Apple/MusicBrainz style integration |
| Books | External books API or manual items | Rich author/cover metadata |
| Restaurants/Bars | Places API or manual item creation | Maps, location, price, cuisine, hours |
| Events | User-created items first | Ticketing/event provider integrations |
| Images | External image URLs and user uploads | Moderated upload pipeline and CDN |

### Required Keys/Accounts for MVP

- Apple Developer account.
- Supabase project.
- External item metadata API keys.
- Places API key, if places are integrated in MVP.
- Analytics project.
- Sentry project.
- Object storage bucket.
- Push notification credentials.
- Domain for public share pages.

### Integration Rule

Every external result must be normalized into `items` before rating, listing, or saving.

---

## 18. API and Function Contracts

MVP can use Supabase Edge Functions or a Node/Fastify backend. The important rule is that privacy-sensitive queries should run server-side.

### Auth/Profile

```text
GET    /me
PATCH  /me/profile
GET    /profiles/:username
GET    /profiles/:id/activity
GET    /profiles/:id/lists
GET    /profiles/:id/accolades
```

### Social Graph

```text
POST   /friends/request
POST   /friends/accept
DELETE /friends/:id
POST   /follows/:userId
DELETE /follows/:userId
GET    /social/friends
GET    /social/following
GET    /social/suggestions
```

### Search

```text
GET /search?q=&tab=top|people|lists|titles|places
```

Response shape:

```ts
type SearchResult =
  | { type: 'person'; id: string; username: string; displayName: string; avatarUrl?: string }
  | { type: 'ranking'; id: string; title: string; creator: PublicProfile; previewItems: ItemPreview[] }
  | { type: 'item'; id: string; category: string; title: string; subtitle?: string; imageUrl?: string; score?: number }
  | { type: 'external_item'; provider: string; externalId: string; category: string; title: string; subtitle?: string; imageUrl?: string };
```

### Items

```text
GET    /items/:id
POST   /items/import-external
POST   /items/create-custom
GET    /items/:id/ratings
GET    /items/:id/friend-score
GET    /items/:id/global-score
```


### Media Uploads

Use direct-to-storage upload flow. The API creates a short-lived upload target, the client uploads directly to storage, then calls complete so the backend can validate, process, and create media records.

```text
POST   /media/upload-url
POST   /media/complete
GET    /media/:id
DELETE /media/:id
POST   /media/attachments
PATCH  /media/attachments/reorder
DELETE /media/attachments/:id
```

Upload URL request:

```ts
type CreateMediaUploadUrlRequest = {
  filename: string;
  mimeType: 'image/jpeg' | 'image/png' | 'image/webp' | 'image/heic';
  byteSize: number;
  intendedTargetType?: 'profile' | 'rating' | 'ranking' | 'ranking_item' | 'comment' | 'item';
};
```

Complete request:

```ts
type CompleteMediaUploadRequest = {
  bucket: string;
  objectKey: string;
  originalFilename?: string;
  mimeType: string;
  byteSize: number;
  width?: number;
  height?: number;
  blurhash?: string;
  altText?: string;
};
```

Attachment request:

```ts
type AttachMediaRequest = {
  mediaAssetId: string;
  targetType: 'profile' | 'rating' | 'ranking' | 'ranking_item' | 'comment' | 'item';
  targetId: string;
  role: 'avatar' | 'cover' | 'gallery' | 'inline' | 'thumbnail';
  sortOrder?: number;
};
```

### Ratings and Posts

```text
POST   /ratings
PATCH  /ratings/:id
DELETE /ratings/:id
GET    /posts/:activityEventId
```

Create rating request:

```ts
type CreateRatingRequest = {
  itemId: string;
  ratingValue: number;
  reviewText?: string;
  mediaAssetIds?: string[];
  tagIds?: string[];
  experiencedAt?: string;
  visibility: 'private' | 'friends' | 'public';
  addToRankingIds?: string[];
};
```

### Feed

```text
GET /feed?tab=friends|following|fyp&cursor=
```

Feed response:

```ts
type FeedItem = {
  id: string;
  type: 'rating' | 'ranking' | 'accolade';
  actor: PublicProfile;
  createdAt: string;
  visibility: 'friends' | 'public';
  payload: unknown;
  mediaPreview?: MediaAssetPreview[];
  counts: {
    likes: number;
    comments: number;
    saves: number;
  };
  viewerState: {
    liked: boolean;
    saved: boolean;
    commented: boolean;
  };
};

type MediaAssetPreview = {
  id: string;
  url: string;
  thumbnailUrl?: string;
  width?: number;
  height?: number;
  blurhash?: string;
  altText?: string;
};
```

### Lists/Rankings

```text
POST   /rankings
PATCH  /rankings/:id
DELETE /rankings/:id
GET    /rankings/:id
POST   /rankings/:id/items
PATCH  /rankings/:id/reorder
POST   /rankings/:id/make-my-version
GET    /rankings/hub?tab=featured|following|trending|friends
```

### Comments, Likes, Saves

```text
POST   /comments
DELETE /comments/:id
POST   /reactions
DELETE /reactions/:id
POST   /saves
DELETE /saves/:id
```

### Notifications

```text
GET   /notifications?tab=all|likes|comments|follows|lists|accolades
PATCH /notifications/:id/read
PATCH /notifications/read-all
```

### Accolades

```text
GET  /accolades/me
GET  /profiles/:id/accolades
POST /internal/accolades/recalculate
```

---

## 19. App Structure and Repo Plan

Recommended monorepo:

```text
legible-life/
  apps/
    mobile/
      app/
        (auth)/
        (tabs)/
          home/
          search/
          create/
          lists/
          profile/
        post/[id].tsx
        item/[id].tsx
        list/[id].tsx
        profile/[username].tsx
      src/
        components/
        features/
          feed/
          search/
          ratings/
          rankings/
          profile/
          accolades/
          notifications/
          social/
        hooks/
        lib/
        theme/
        types/
    web/
      app/
        list/[slug]/
        profile/[username]/
        share/[id]/
  packages/
    ui/
    types/
    validators/
    config/
  supabase/
    migrations/
    functions/
      search-unified/
      feed-home/
      create-rating/
      create-ranking/
      post-detail/
      profile-view/
      notifications-list/
      accolades-recalculate/
    seed.sql
  docs/
    agent-context.md
    product-spec.md
    design-system.md
    api-contracts.md
    testing-plan.md
```

### Feature Module Pattern

Each feature should include:

```text
features/feed/
  components/
  hooks/
  api.ts
  types.ts
  utils.ts
  __tests__/
```

### Code Standards

- TypeScript strict mode.
- Shared Zod schemas for request/response validation.
- Generated database types.
- No untyped API payloads.
- Keep UI components presentation-focused.
- Keep network logic in feature `api.ts` files.
- Keep business rules server-side when privacy-sensitive.
- Use seed data for repeatable demos and tests.

---

## 20. Agentic Coding Execution Plan

The build should be executed as a sequence of small agentic work packets. Each packet should have:

- Goal.
- Files to touch.
- Constraints.
- Acceptance criteria.
- Tests to add.
- Manual QA steps.

### Agentic Workflow

1. **Create source-of-truth docs**
   - Add this document to `/docs/agent-context.md`.
   - Add API contracts to `/docs/api-contracts.md`.
   - Add design tokens to `/docs/design-system.md`.

2. **Bootstrap repo**
   - Create mobile app.
   - Create Supabase project structure.
   - Add TypeScript, linting, formatting, testing.
   - Add theme tokens and base components.

3. **Build vertical slices, not isolated screens**
   - Example vertical slice: create rating -> feed card -> post detail -> comments -> profile activity.

4. **Use seed data early**
   - Seed users, items, ratings, lists, comments, accolades.
   - Mock API responses until backend is ready.
   - Replace mock with real function one endpoint at a time.

5. **Generate types from schemas**
   - Database types.
   - Zod validators.
   - API DTOs.

6. **Implement privacy before public sharing**
   - Do not ship feed or search until visibility rules are enforced.

7. **Ship MVP through TestFlight**
   - Build internal alpha with 10-25 users.
   - Track activation and feed engagement.
   - Iterate before adding advanced features.

### Agentic Guardrails

Coding agents should follow these rules:

- Do not change navigation without explicit approval.
- Do not add category filter chips to the Home feed.
- Search must include People.
- Activity is not a bottom tab; use top-right bell for notifications.
- Lists are first-class social objects.
- Every social action must create appropriate counters and notifications.
- Every feed read must respect visibility.
- Every external item must be normalized to the `items` table before use.
- Use Legible theme tokens, not arbitrary colors.
- Do not introduce large UI libraries that fight the brand system.
- Add tests for privacy, scoring, and accolade rules.

---

## 21. Phased Roadmap

### Phase 0 - Product and Design Foundation

Goal: lock scope and create build-ready artifacts.

Deliverables:

- Product requirements.
- Design system tokens.
- Clickable mockups.
- Data model.
- API contracts.
- Repo structure.
- Seed data plan.

Exit criteria:

- Agent can implement without asking basic product questions.
- MVP scope is frozen.

### Phase 1 - Technical Foundation

Goal: app and backend foundations compile and deploy.

Deliverables:

- Expo app shell.
- Supabase project.
- Auth.
- Profiles.
- Theme components.
- Base navigation.
- Database migrations.
- Seed users/items.

Exit criteria:

- User can sign up, create profile, and navigate all main tabs.

### Phase 2 - Rating Vertical Slice

Goal: users can rate an item and generate activity.

Deliverables:

- Search items.
- Import/create item.
- Create rating.
- Rating post.
- Item stats.
- Profile activity.

Exit criteria:

- User can rate a movie/restaurant/book and see it on their profile and feed.

### Phase 3 - Feed and Social Interactions

Goal: Home feed becomes useful and social.

Deliverables:

- Friends feed.
- Following feed.
- Basic FYP.
- Like posts.
- Comment posts.
- Save items.
- Post detail.

Exit criteria:

- Friend can see, like, comment, and save another user's rating.

### Phase 4 - Lists and Rankings

Goal: users can create and interact with custom rankings.

Deliverables:

- Lists hub.
- Create ranking.
- Reorder ranking items.
- List detail.
- Like/comment/save list.
- Make my version.
- Share page/card v1.

Exit criteria:

- User can create "Top NYC Date Spots", publish it, and another user can save or make their version.

### Phase 5 - Profile and Accolades

Goal: make identity layer feel strong.

Deliverables:

- Profile Top 5s.
- Taste identity tags.
- Featured lists.
- Stats.
- Accolades overview.
- Accolade detail/progress.

Exit criteria:

- Profile feels like a living taste identity page.

### Phase 6 - Notifications, Privacy, and Safety

Goal: prepare MVP for beta.

Deliverables:

- Notification center.
- Push notifications.
- Privacy controls.
- Block/report.
- Settings.
- Delete content.
- Admin moderation basics.

Exit criteria:

- User can control visibility and receive social notifications.

### Phase 7 - Beta Polish and TestFlight

Goal: ship usable MVP to real users.

Deliverables:

- Onboarding.
- Empty states.
- Loading states.
- Error states.
- Analytics.
- Crash reporting.
- QA pass.
- TestFlight build.

Exit criteria:

- Internal beta is ready for 25-100 users.

---

## 22. MVP Step-by-Step Build Plan

### Step 1 - Repo Bootstrap

Tasks:

- Create monorepo.
- Create Expo app.
- Add Expo Router.
- Add TypeScript strict.
- Add lint/format/test.
- Add design tokens.
- Add base components.

Acceptance:

- App runs on iOS simulator.
- Main tabs appear.
- Legible theme is visible.

### Step 2 - Supabase and Migrations

Tasks:

- Create Supabase project.
- Add migrations for core tables, including media assets and attachments.
- Configure storage buckets and upload policies.
- Add seed data.
- Generate database types.
- Add environment config.

Acceptance:

- Local or hosted database can seed demo users, items, ratings, lists.
- App can read seeded data.

### Step 3 - Auth and Profiles

Tasks:

- Sign up/sign in.
- Username setup.
- Profile edit.
- Avatar upload through the shared media service.
- Basic profile screen.

Acceptance:

- User can create account and view own profile.

### Step 4 - Unified Search

Tasks:

- Build search screen.
- Add Top/People/Lists/Titles/Places tabs.
- Implement `search-unified` function.
- Search seeded people, lists, and items.
- Add external item import stub.

Acceptance:

- User can search for a person, list, or item.

### Step 5 - Rating Flow

Tasks:

- Add `+` action menu.
- Rate item screen.
- Optional review.
- Photo picker and upload attachments.
- Visibility selector.
- Create rating API.
- Activity event creation.

Acceptance:

- Rating saves, photos attach correctly, and feed-ready activity event is created.

### Step 6 - Home Feed

Tasks:

- Build Home feed with Friends, Following, FYP tabs.
- Render rating cards with photo previews.
- Render list cards.
- Render accolade cards.
- Add pagination.

Acceptance:

- Seeded and real activity appears in correct feed tabs.

### Step 7 - Post Detail, Likes, Comments, Saves

Tasks:

- Post detail screen.
- Comments section.
- Like action.
- Save action.
- Notifications for interactions.

Acceptance:

- User can like/comment/save a friend's post and the actor receives notification.

### Step 8 - Lists and Rankings

Tasks:

- Lists hub.
- Create ranking.
- Add items.
- Reorder items.
- Publish ranking.
- Add or edit list cover photo.
- List detail.
- Make my version.

Acceptance:

- Ranking can be created, viewed, given a cover image, interacted with, copied, and shared.

### Step 9 - Profile Identity

Tasks:

- Top 5 cards.
- Featured lists.
- Taste identity tags.
- Stats.
- Recent activity.
- Public/friend profile view.

Acceptance:

- User profile shows taste identity, not just account info.

### Step 10 - Accolades

Tasks:

- Seed accolade definitions.
- Build rules engine.
- Award/update progress after rating/list/save actions.
- Accolades overview.
- Accolade detail screen.

Acceptance:

- User can earn Movie Critic/List Maker/Food Curator style accolades.

### Step 11 - Notifications and Settings

Tasks:

- Bell icon.
- Notification list.
- Mark read.
- Settings.
- Visibility default.
- Block/report.

Acceptance:

- User can view social notifications and change basic privacy settings.

### Step 12 - Beta Readiness

Tasks:

- Onboarding flow.
- Empty states.
- Loading skeletons.
- Error states.
- Analytics.
- Sentry.
- TestFlight setup.
- QA scripts.

Acceptance:

- App is ready for closed beta.

---

## 23. Testing, QA, and Release

### Unit Tests

Required tests:

- Rating validation.
- Score calculation.
- Visibility checks.
- Friend score calculation.
- FYP score function.
- Accolade rule evaluation.
- List reorder logic.

### Integration Tests

Required scenarios:

1. Create rating -> activity event -> feed display.
2. Friend likes rating -> notification created.
3. User comments on list -> creator notified.
4. User saves item from list -> save exists and list save count updates.
5. User makes version of list -> copied ranking with attribution.
6. Private rating does not appear in friend/global feed.
7. Friends-only rating appears to accepted friend only.

### E2E Tests

Required flows:

- Sign up and create profile.
- Search person and follow/friend.
- Search item and rate it.
- View Home feed.
- Like/comment/save post.
- Create ranking and share it.
- View profile and accolades.

### Manual QA Checklist

- Main tabs work on small and large iPhones.
- No category filter chips on Home feed.
- Search includes People results.
- Bell opens notifications.
- Visibility works across private/friends/public.
- Long list titles wrap cleanly.
- Long comments do not break layout.
- Empty states are friendly and useful.
- App handles missing images gracefully.

### Release Gates

Do not ship beta until:

- Auth is stable.
- Crash reporting is active.
- Database backups are enabled.
- Report/block is implemented.
- Basic privacy settings are implemented.
- At least 20 seed/demo items exist per main category.
- Analytics events are firing.

---

## 24. Analytics and Success Metrics

### Activation Metrics

- Account created.
- Profile completed.
- First friend/follow added.
- First rating created.
- First list created.
- First item saved.

### Engagement Metrics

- Ratings per user per week.
- Lists created per user.
- Feed sessions per user.
- Comments per feed session.
- Likes per feed session.
- Saves per feed session.
- Search queries per user.
- Profile views.

### Retention Metrics

- Day 1 retention.
- Day 7 retention.
- Day 30 retention.
- Weekly active users.
- % of users rating in multiple categories.
- % of users who return after a friend interaction.

### Discovery Loop Metrics

Most important:

- Save from friend activity -> later rating.
- Save from list -> later rating.
- FYP impression -> save.
- List view -> make my version.
- Profile view -> follow/friend.

### Social Graph Metrics

- Average friends per user.
- Average follows per user.
- Feed items seen per session.
- Friend posts with engagement.
- Creator posts with engagement.

---

## 25. Operational Necessities

### Accounts and Services Needed

- Apple Developer account.
- Supabase account/project.
- Domain for Legible Life.
- Email service for auth and transactional emails if not using built-in provider.
- Object storage.
- Analytics tool.
- Crash/error monitoring.
- Push notification setup.
- External metadata provider keys.
- Moderation/admin access.

### Legal and Policy Needs

- Privacy policy.
- Terms of service.
- User-generated content policy.
- Copyright/IP policy for user uploads.
- Data deletion flow.
- API terms review for external metadata providers.
- App Store review preparation.

### Admin Tools Needed

MVP admin can be simple but must exist:

- View users.
- View reported content.
- Hide/delete content.
- Suspend users.
- Merge duplicate items.
- View activity events.
- Recalculate stats/accolades.

### Environment Variables

```text
EXPO_PUBLIC_SUPABASE_URL=
EXPO_PUBLIC_SUPABASE_ANON_KEY=
SUPABASE_SERVICE_ROLE_KEY=
EXPO_PUBLIC_APP_ENV=
EXPO_PUBLIC_SENTRY_DSN=
EXPO_PUBLIC_ANALYTICS_KEY=
ITEM_METADATA_API_KEY=
PLACES_API_KEY=
PUSH_NOTIFICATION_KEY=
WEB_BASE_URL=
```

Use separate dev, staging, and production environments.

---

## 26. Risks and Mitigations

### Risk: Scope Gets Too Broad

Mitigation:

- Keep behavior universal.
- Build only a few deep flows first.
- Let generic item model support long tail.
- Defer advanced provider integrations.

### Risk: Social Graph Is Empty

Mitigation:

- Strong onboarding.
- Invite links.
- Shareable lists.
- Creator/following model.
- FYP seeded with high-quality public lists.

### Risk: Ratings Feel Like Homework

Mitigation:

- Rating flow under 10 seconds.
- Reviews optional.
- Quick actions from feed.
- Save first, rate later.

### Risk: Feed Becomes Noisy

Mitigation:

- Prioritize ratings with reviews and lists.
- Downrank repetitive plain ratings.
- Use Friends/Following/FYP tabs.
- Add mute controls.

### Risk: Privacy Bugs

Mitigation:

- Server-side visibility checks.
- Tests for every visibility mode.
- RLS baseline policies.
- No direct unfiltered client queries for feed/search.

### Risk: External Metadata Complexity

Mitigation:

- App database is source of truth.
- External APIs only import/augment items.
- User-created fallback always available.
- Admin merge tools later.

### Risk: Public FYP Abuse

Mitigation:

- Launch FYP cautiously.
- Report/block from every public card.
- Basic admin moderation.
- Rate limits.
- Downrank reported content.

---

## 27. Final Product Roadmap

### Post-MVP Phase A - Better Discovery

- Taste match between users.
- Recommended from friends.
- Friends score by category.
- Trending among friends.
- Better FYP ranking.
- Local recommendations.

### Post-MVP Phase B - Creator Mode

- Public creator profiles.
- Follower analytics.
- Featured lists.
- Creator categories.
- Verified critics/curators.
- Public web profiles.

### Post-MVP Phase C - Share and Growth

- Beautiful image share cards.
- IG Story templates.
- Deep links.
- Public list SEO pages.
- Yearly taste recap.
- Group taste pages.

### Post-MVP Phase D - Imports

- Letterboxd import.
- Goodreads import.
- Spotify listening context.
- Google Maps saved places import.
- Manual CSV import.

### Post-MVP Phase E - Intelligence

- AI-assisted list creation.
- AI taste summary.
- Personalized recommendations.
- Friend-group recommendations.
- Smart Top 5 suggestions.

### Post-MVP Phase F - Monetization

Potential models:

- Premium profile customization.
- Advanced analytics.
- Creator pages.
- Private lists/notes expansion.
- Affiliate links to books, tickets, reservations, streaming.

Important: do not compromise trust with paid placement in friend recommendations.

---

## 28. Agent Prompts and Working Agreements

### Initial Coding Agent Prompt

Use this prompt when starting a new agentic coding session:

```text
You are building Legible Life, a social taste ledger app. Read /docs/agent-context.md before making changes. The product is a mobile-first Expo/React Native + TypeScript app with Supabase/Postgres backend.

Core navigation is fixed: Home, Search, +, Lists, Profile. Home feed has only Friends, Following, and FYP tabs. Notifications live behind a top-right bell. Search must include People, Lists, Titles, and Places. Lists/rankings are first-class social objects. Every rating, review, list, comment, save, and accolade should contribute to the user's living taste profile.

Do not invent new product architecture. Implement the requested work packet only. Add or update tests. Preserve the Legible visual theme: cream background, charcoal text, terracotta accent, soft cards, refined editorial layout.
```

### Work Packet Template

```text
Goal:
Build [specific feature].

Context:
Use /docs/agent-context.md and /docs/api-contracts.md. This feature is part of Phase [N].

Files likely involved:
- [file paths]

Requirements:
- [requirement 1]
- [requirement 2]
- [requirement 3]

Constraints:
- Do not change bottom navigation.
- Use existing theme tokens.
- Respect visibility rules.
- Add tests for business logic.

Acceptance criteria:
- [clear acceptance]
- [clear acceptance]

Manual QA:
- [steps]
```

### Code Review Prompt

```text
Review this change against /docs/agent-context.md. Check for:
1. Product compliance.
2. Navigation compliance.
3. Privacy and visibility correctness.
4. Type safety.
5. Test coverage.
6. Visual consistency with Legible theme.
7. Avoided unnecessary scope expansion.

Return required fixes first, then optional improvements.
```

### Bug Fix Prompt

```text
Fix the bug described below. Do not refactor unrelated code. Add a regression test if the bug involves business logic, privacy, feed behavior, scoring, comments, saves, lists, or accolades.

Bug:
[describe bug]

Expected:
[describe expected behavior]
```

---

## 29. MVP Definition of Done

The MVP is complete when all of the following are true:

### Product

- Users can sign up and create a profile.
- Users can search people, lists, titles, and places.
- Users can rate an item with optional review and photos.
- Ratings create feed posts.
- Home feed supports Friends, Following, and FYP.
- Users can like, comment, save, and share posts.
- Users can create and edit custom rankings with optional cover photos.
- Users can like, comment, save, and make versions of lists.
- Users can view item pages with own score, friend score, and global score.
- Profiles show Top 5s, stats, lists, activity, taste tags, and accolades.
- Notifications appear through the bell icon.

### Technical

- Migrations are complete and documented.
- Seed data exists.
- API/functions validate input.
- Media uploads validate type, size, ownership, and target attachment permissions.
- EXIF metadata is stripped from user-uploaded photos before display.
- Privacy rules are enforced server-side.
- Core business logic has tests.
- Analytics and crash reporting are active.
- App builds for iOS.
- TestFlight build is ready.

### Safety

- Users can block and report.
- Users can delete their own content.
- Admin can view reports and hide content.
- Public content has basic moderation path.
- Uploaded photos can be reported and hidden by admins.

### Quality

- Rating flow takes under 10 seconds for a known item without photos and under 20 seconds with one photo on normal connectivity.
- Home feed feels social and clean.
- Profile feels like a taste identity page.
- Lists feel shareable and interactive.
- No major layout breakage on supported iPhone sizes.
- No critical privacy leaks.

---

## Final Build Principle

Do not build a generic review app.

Build a social identity system where every rating, review, ranking, save, comment, and accolade makes a person's taste more legible.


---

## 30. Photo and Media Upload Architecture

### Product Requirement

Pictures are part of the MVP. Legible Life is a social feed and taste profile product, so posts and lists need visual texture. Photos make restaurant visits, bars, events, personal lists, and profile identity feel real and shareable.

MVP photo support should include:

- Photos on rating/review posts.
- Cover photos on custom rankings/lists.
- User avatars.
- Optional profile cover photos if the profile design needs them.
- Photo previews in Home feed, Post Detail, List Detail, Profile, Search results, and Notifications where relevant.

Do not overbuild photo comments, video, filters, stories, or albums in MVP. The first product goal is simple: let a user add a few pictures when they rate something or create a list.

### UX Requirements

#### Rating Photo Flow

1. User taps `+`.
2. User selects or creates an item.
3. User adds rating and optional text review.
4. User taps `Add Photos`.
5. User chooses Camera or Photo Library.
6. User previews selected photos.
7. User can remove or reorder photos.
8. User posts.
9. Photos appear in the feed card and post detail.

MVP constraints:

- Allow up to 6 photos per rating post.
- Show the first photo as the card image; use a grid only when more than one photo exists.
- Upload should start as soon as the user selects images, but posting should wait until required uploads complete.
- Failed uploads should show retry/remove actions.

#### Ranking/List Photo Flow

1. User creates or edits a list.
2. User taps `Add Cover`.
3. User chooses from uploaded photos, item images, or camera/library.
4. Cover appears on the list card, list detail page, profile featured lists, and share card.

MVP constraints:

- One cover image per list.
- If no cover is selected, generate a collage from top list item images.
- User-selected cover overrides generated collage.

#### Profile Photo Flow

- Avatar upload is required.
- Profile cover image is optional.
- Avatars should be cropped to square/circle.
- Profile cover should be landscape and safe-cropped.

### Technical Architecture

#### Upload Pattern

Use direct-to-storage upload rather than routing image bytes through the application server.

```text
Client -> Request upload URL -> Storage -> Complete upload -> Image processing -> Media record -> Attach to target
```

Detailed flow:

1. Client compresses/resizes image locally enough to reduce huge camera originals.
2. Client requests a signed upload URL.
3. Backend validates intended MIME type, file size, and user authentication.
4. Client uploads image directly to storage.
5. Client calls `/media/complete`.
6. Backend creates `media_assets` row.
7. Image processor strips EXIF, creates renditions, calculates width/height, and optionally creates blurhash.
8. Client attaches the media asset to a rating, ranking, profile, or other target.
9. Feed and profile queries return media previews appropriate to viewer permissions.

#### Storage Buckets

Recommended buckets:

```text
media-originals-private
media-public-renditions
media-private-renditions
share-cards-public
```

Rules:

- Original uploads stay private.
- Public renditions can be CDN served only for public content.
- Friends-only/private content should use signed URLs or a media proxy that checks permission.
- Generated share cards can be public if the underlying profile/list is public.

#### Renditions

Generate at least these sizes:

```text
thumb: 256px max edge
feed: 1080px max edge
detail: 1600px max edge
original: private retained original or normalized original
```

Mobile should request the smallest usable rendition.

#### Image Formats

Accept:

- JPEG
- PNG
- HEIC from iOS
- WebP where supported

Store/display:

- JPEG or WebP for most renditions.
- PNG only when transparency matters, usually not needed for user photos.

#### Limits

MVP limits:

```text
Max original upload: 15 MB
Max photos per rating: 6
Max list cover photos: 1
Max avatar size after processing: 1024 x 1024
Max feed rendition edge: 1080px
```

### Database Requirements

The media system should keep uploads separate from attachments. A single uploaded asset may later be reused as a list cover or profile image.

Core tables:

- `media_assets` - storage object metadata.
- `media_attachments` - target relationship and display role.
- Optional later: `media_renditions` if renditions are not deterministic by object key.

Optional `media_renditions` table:

```sql
create table media_renditions (
  id uuid primary key default gen_random_uuid(),
  media_asset_id uuid not null references media_assets(id) on delete cascade,
  rendition text not null check (rendition in ('thumb', 'feed', 'detail', 'original')),
  bucket text not null,
  object_key text not null,
  width integer,
  height integer,
  byte_size integer,
  mime_type text not null,
  created_at timestamptz not null default now(),
  unique (media_asset_id, rendition)
);
```

Use this table if transformations are pre-generated. If using on-the-fly storage transformations, deterministic URLs may be enough.

### Permission Model

Media visibility should inherit from the target object:

- Rating photo inherits rating visibility.
- List cover inherits list visibility.
- Profile avatar is public or at least visible to users who can see profile previews.
- Private/friends-only photos should never be served through permanent public URLs.

Server-side checks must verify:

- User owns the media asset before attaching it.
- User can edit the target object.
- Viewer can access the target object before receiving signed media URLs.
- Deleted media attachments no longer appear in feeds or profiles.

### Privacy and Safety Requirements

Photos can accidentally reveal more than text ratings. These safeguards are required:

- Strip EXIF GPS data before display.
- Do not show upload-time location metadata.
- Allow users to delete photos from posts/lists/profiles.
- Allow users to report photo content.
- Allow admins to hide or reject media assets.
- Make private photos inaccessible by URL guessing.
- Use unpredictable object keys, not user-provided filenames.

### Moderation Requirements

MVP:

- `moderation_status` on media assets.
- Report flow can target a media asset or a post/list containing media.
- Admin can hide media asset.
- Public uploads can initially appear as `pending` and be hidden only if reported, or can be passed through a moderation provider depending on launch risk.

Later:

- Automated nudity/violence detection.
- Hash matching for repeat abuse.
- Rate limits per user.
- Creator/public-account stricter moderation.

### iOS/React Native Implementation Notes

Use Expo modules where possible:

- `expo-image-picker` for camera/library.
- `expo-image-manipulator` for client-side resizing/compression.
- `expo-file-system` for local file handling and upload progress.
- `expo-image` for performant cached image rendering.

Client components:

```text
MediaPicker
MediaPreviewGrid
UploadProgressTile
AvatarUploader
ListCoverPicker
PostPhotoCarousel
```

Upload state machine:

```text
idle -> selected -> compressing -> requesting_upload_url -> uploading -> completing -> attached -> failed
```

The app should support retry and deletion from failed states.

### Feed Rendering Requirements

Feed cards should stay clean and IG-like:

- Single photo: large rounded image below rating/review text.
- Two photos: side-by-side grid.
- Three or more photos: first large, remaining in grid with `+N` overlay.
- Rating metadata remains readable above or below the media.
- Interaction bar stays consistent: like, comment, save, share/rate.

The feed should not add category filter chips. The only top tabs should be:

```text
Friends | Following | FYP
```

### Search and Discovery Impact

Search should include people, lists, titles/items, and places. Media improves previews:

- People: avatar.
- Lists: cover image or item collage.
- Items: canonical item image or user-uploaded place/event image if no external image exists.
- Places/events: user photos can become a fallback visual after moderation.

### Share Card Impact

Public lists and profiles should generate share cards. Photos improve these cards:

- Ranking share card uses list cover or item collage.
- Rating share card uses item image or uploaded photo.
- Profile share card uses avatar and Top 5 images.

Generated share cards should be stored separately from source uploads.

### Agentic Implementation Tasks

Add a dedicated media milestone to the build plan.

#### Agent Task Group: Media Foundation

Prompt:

> Implement the Legible Life media foundation. Add media_assets and media_attachments migrations, storage bucket configuration, upload URL and upload completion functions, ownership checks, and generated TypeScript types. Include tests for user ownership, invalid MIME types, file size rejection, and attachment permission checks.

Acceptance:

- Migrations run cleanly.
- Storage buckets exist.
- Authenticated user can request upload URL.
- User cannot attach another user's media asset.
- Invalid files are rejected.
- Types are generated and imported by app.

#### Agent Task Group: Mobile Photo Upload UI

Prompt:

> Implement mobile photo upload UI for rating posts using Expo image picker. Add photo selection, compression, preview grid, upload progress, retry/remove states, and attach uploaded media IDs to CreateRatingRequest. Keep the Legible Life visual theme and make the flow usable within 20 seconds for one selected photo.

Acceptance:

- User can add one or more photos while rating.
- Upload progress is visible.
- Failed upload can retry or be removed.
- Created rating displays photos in feed and post detail.

#### Agent Task Group: List Covers and Profile Media

Prompt:

> Implement list cover image support and avatar upload through the shared media service. Add ListCoverPicker and AvatarUploader components. Make list covers appear in Lists Hub, List Detail, Profile Featured Lists, and public share pages.

Acceptance:

- User can set avatar.
- User can set list cover.
- Cover appears consistently across list surfaces.
- Removing cover falls back to generated item collage.

#### Agent Task Group: Media Privacy and EXIF

Prompt:

> Add media privacy enforcement and EXIF stripping. Ensure private/friends-only media is not served through permanent public URLs. Strip GPS and EXIF metadata before display. Add tests for viewer access to media attached to public, friends-only, and private ratings/lists.

Acceptance:

- Private media URLs are not publicly accessible.
- Friends-only media requires viewer authorization.
- EXIF stripped flag is set after processing.
- Tests cover unauthorized access.

### Media Definition of Done

Photo support is complete when:

- Users can add photos to rating posts.
- Users can add cover photos to lists.
- Users can upload avatars.
- Feed and post detail display uploaded photos cleanly.
- Search/profile/list surfaces use media previews.
- Uploads handle progress, retry, and deletion.
- EXIF metadata is stripped.
- Private/friends-only media access is protected.
- Uploaded photos can be reported and hidden.
- The app remains fast on image-heavy feeds.
