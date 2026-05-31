# SPEC: phase-8-profile-identity

Phase 8 of the Legible Life ROADMAP. Turns the profile from an
account-header-plus-counts screen into the app's **taste-identity surface**:
header + stats, **Top 5** cards for Movies / Albums / Books / Restaurants /
Date Spots (owner-curated with highest-rated fallback), selectable **taste
identity tags**, percentage-weighted **Top Genres / Categories** chips, a
**featured-lists** strip, and the locked profile tab set **Top 5s · Lists ·
Activity · Accolades** — and renders **other** users' profiles gracefully when
empty. Satisfies project ACCEPTANCE **B5, J1–J5** plus partial **O3**
(`profile_viewed`).

Depends on Phases 3 (items + ratings + `experienced_at` → the Top 5 / Top
Genres source data), 4 (`profiles` edge fn, `can_view` / social graph,
`PATCH /me/profile`, the minimal `GET /profiles/:username` this phase enriches,
the minimal other-user screen this phase upgrades), and 7 (rankings +
`is_featured_on_profile` + the Phase-7 list cards the Lists tab reuses).

## Problem

The profile is described in the design doc (§14) as "one of the most important
surfaces … the identity layer," but today it is the weakest screen in the app.
The own-profile tab (`app/(tabs)/profile.tsx`) shows only avatar / display name
/ username, a four-stat row, and Edit/Friends/Sign-out buttons; the other-user
screen (`app/profiles/[username].tsx`, the Phase-6 People-search tap target) is
a header + counts + follow button. The `profiles` edge function serves only
`GET /me`, `PATCH /me/profile`, and a **minimal** `GET /profiles/:username`
(header + `{friends, following, ratings, lists}` counts). None of the identity
content the SPEC promises exists: no Top 5s, no taste tags, no Top Genres, no
featured lists, no profile tabs, no per-profile activity. There is also **no
storage** for owner-curated Top 5s or taste tags, and **no read path** for a
user's activity scoped to an arbitrary viewer. This phase ships the full
profile-identity surface on top of the existing schema, ratings data, and
Phase-7 list plumbing.

## Goals

- A user opens their **own profile** and sees the full identity surface: header
  (avatar / display name / username), a stats row (Ratings / Reviews / Lists /
  Followers), **Top 5** cards, **taste tags**, **Top Genres** chips, and a
  **featured-lists** strip — replacing the minimal header-plus-counts screen.
- Profile tabs are exactly **Top 5s · Lists · Activity · Accolades** (locked
  order, no extra tabs).
- **Top 5** cards cover exactly **Movies, Albums, Books, Restaurants, Date
  Spots**; the owner can **curate** (pick + order up to 5 per surface) and an
  uncurated surface falls back to the owner's **highest-rated** items in that
  surface's categories.
- A user can pick **taste identity tags** from a suggested set; the selection
  persists and renders on their profile.
- **Top Genres / Categories** render as percentage-weighted chips derived from
  the user's own rating activity (tags weighted by rating value, with a
  category-distribution fallback), **documented here** and **deterministic** so
  re-rendering never jitters the numbers.
- Every profile read is **visibility-scoped server-side**: a viewer's Top 5s,
  activity, and lists for someone else never surface `private` content and only
  surface `friends` content to accepted friends.
- **Other users'** profiles render gracefully when empty — every section
  collapses or shows an empty state with no crash (B5).
- The **Accolades** tab renders a read-only grid of earned / in-progress
  accolades (the engine, percentile stats, and detail screen are Phase 9).
- `profile_viewed` fires server-side on a profile read with structured,
  PII-free properties.

## Non-goals

- **No accolades engine, XP recalc, percentile cohorts, total-earned counter, or
  accolade detail screen** — all Phase 9 (K1–K6). Phase 8 only renders the
  existing `user_accolades` rows read-only as a grid (J4 tab + B5 empty-collapse).
- No new rate flow, feed scoring, search, or lists/rankings write paths (Phase 8
  **reads** rankings for the Lists/featured strip and **reads** activity_events
  for the Activity tab; it does not change them).
- No profile cover photo, no avatar change here (avatar already flows through
  `PATCH /me/profile` from Phase 4) — Phase 8 does not touch the avatar path.
- No taste-tag **auto-suggestion from behavior** (design doc "suggested from
  behavior") — Phase 8 ships a fixed suggested set the user picks from; inferred
  tags are future work.
- No "Top 5 changed" milestone feed post, no profile share card / `apps/web`
  public profile page (Phase 11), no follower/following list screens beyond the
  existing Friends screen.
- No genre enrichment of `items.metadata` from providers — Top Genres derives
  from existing `rating_tags` + `items.category` only (see the algorithm below).

## User stories

- As a tastemaker, I want my profile to lead with my Top 5 Movies / Albums /
  Books / Restaurants / Date Spots and my strongest genres, so it reads as an
  identity, not an account page.
- As an owner, I want to hand-pick and order my Top 5 in each category and pick
  taste tags that describe me, so my profile is expressive rather than purely
  algorithmic.
- As a visitor, I want to open someone's profile and browse their Top 5s, lists,
  recent activity, and accolades — seeing only what I'm allowed to see.
- As a new user with nothing rated yet, I want my (and others') empty profile to
  look intentional, not broken.

## Data model

The tables exist since Phase 1; Phase 8 is **additive** (one migration) plus
read-only derivations.

### Existing (read or reused, no shape change)

- `profiles(id, username, display_name, bio, avatar_url, location_label,
  default_visibility, is_creator, …)` — header source.
- `user_stats(user_id, rating_count, review_count, ranking_count,
  likes_received_count, saves_received_count, comment_count)` — stats row;
  `follows` supplies the **Followers** count.
- `ratings(user_id, item_id, rating_value, review_text, visibility,
  experienced_at)` + `items(category, title, image_url, …)` — Top 5 fallback +
  Top Genres source.
- `tags` + `rating_tags(rating_id, tag_id)` — Top Genres primary signal.
- `rankings(user_id, …, is_featured_on_profile, visibility)` — Lists tab +
  featured strip; `can_view`-scoped reads (Phase 7 RLS rewrite `0028`).
- `activity_events(actor_id, verb, target_type, target_id, visibility, …)` —
  Activity tab source (post verbs: `rated` / `reviewed` / `created_list` /
  `earned_accolade`); `can_view` predicate (Phase 4 `0022`).
- `accolades` + `user_accolades(user_id, accolade_id, progress, threshold,
  level, earned_at)` — Accolades tab (read-only grid).

### Changes this phase (one additive migration)

1. **Taste tags storage.** Persist the owner's selected taste tags. Lean choice:
   a `profiles.taste_tags text[] not null default '{}'` column validated against
   a fixed suggested-set constant + a max count (PLAN may instead pick a
   `profile_taste_tags` join table — locked: the read returns an ordered string
   list; values must be members of the suggested set).
2. **Top 5 curation storage.** Persist owner-curated Top 5 picks per surface.
   Proposed: `profile_top_items(user_id, surface, item_id, position)` with
   `surface ∈ ('movies','albums','books','restaurants','date_spots')`,
   `position ∈ 1..5`, `UNIQUE(user_id, surface, position)` and
   `UNIQUE(user_id, surface, item_id)`, FKs cascade on profile/item delete.
   Curated rows win; an uncurated `(user, surface)` falls back to highest-rated.
3. **Read derivations (functions or runtime queries).** The rich profile read,
   the Top 5 fallback, the Top Genres computation, the viewer-scoped activity
   read, and the viewer-scoped lists read — all `can_view`-aware. PLAN picks
   `SECURITY DEFINER` SQL functions vs. runtime queries (precedent: Phase 5/6/7
   used SQL functions for visibility-sensitive reads).

### Top 5 surface → category mapping (locked)

| Surface | Label | Source categories |
| --- | --- | --- |
| `movies` | Movies | `movie` |
| `albums` | Albums | `album` |
| `books` | Books | `book` |
| `restaurants` | Restaurants | `restaurant` |
| `date_spots` | Date Spots | `bar` + `restaurant` (**blended**) |

**Date Spots is the `bar` + `restaurant` blend** (scope decision 4): the Date
Spots fallback ranks the owner's highest-rated items across **both** `bar` and
`restaurant`, so a restaurant can appear in both the Restaurants and Date Spots
cards. Fallback ordering: `rating_value desc`, then `experienced_at desc`, then
`item_id` for a deterministic tie-break; capped at 5.

### Top Genres / Categories algorithm (J5 — documented here, deterministic)

Computed server-side at read time as a **pure function** of the user's rating
data, with a fixed tie-break so identical inputs yield byte-identical chips (no
jitter):

1. **Primary signal — tags.** For each tag the user has applied via
   `rating_tags`, `weight(tag) = Σ rating_value` over the user's ratings
   carrying that tag. Take the top **8** tags by weight.
2. **Percentage — normalized to the user's own peak.** `pct(tag) =
   round(100 × weight(tag) / maxWeight)`, where `maxWeight` is the top tag's
   weight. The strongest genre reads highest and the rest scale relative to it
   (a per-user, not global, normalization — matches the SPEC "normalized to that
   user's own activity" and the mockup's "Sci-Fi 89% / Thriller 87%" feel).
3. **Deterministic ordering.** Sort by `weight desc`, then `tag name asc`, then
   `tag id` — stable across renders.
4. **Fallback — category distribution.** When the user has fewer than **3**
   tagged ratings, derive chips from `items.category` instead:
   `weight(category) = count(ratings in category)`, same relative-to-peak
   percentage and tie-break (`count desc`, `category asc`). Guarantees a sensible
   non-empty Top Genres for tag-less-but-active users.
5. **Empty.** A user with **zero** ratings yields **no** chips; the section
   collapses (B5).

`test:profile-genres` proves: the tag-weighted path, the <3-tags category
fallback, the relative-to-peak percentages, and **determinism** (the same read
run twice returns identical chips + percentages).

## Interface

### Edge function — extend the existing `profiles` function (ports pattern: tsc-checked `types.ts` + `handlers.ts`; Deno-glue `index.ts` + `runtime.ts`; vendored into `_shared` via `vendor:shared`; boots under `test:functions-boot`)

```text
GET    /profiles/:username        ENRICHED → full ProfileView (header, stats, top5[], tasteTags[],
                                  topGenres[], featuredLists[], firstActivityPage, accolades[]),
                                  visibility-scoped to the caller; emits profile_viewed
GET    /profiles/:id/activity     viewer-scoped activity_events page (post verbs), opaque cursor
GET    /profiles/:id/lists        viewer-scoped rankings by user (is_featured_on_profile flagged)
PATCH  /me/top5                   owner-only: set/replace curated Top 5 for a surface { surface, itemIds[] }
PATCH  /me/taste-tags             owner-only: set taste tags { tags: string[] } (members of suggested set)
```

- **`GET /profiles/:username`** returns everything for first paint. Every
  embedded list (Top 5 fallback items, featured lists, activity page) is filtered
  by `can_view(caller, owner, visibility)` **server-side** — a non-friend never
  receives a `friends`-only rating/list in any section. Own-profile reads return
  the owner's full data. `profile_viewed` (O3) fires once per read with
  `{ isOwnProfile }` (no username / no PII).
- **Top 5** in the read: for each surface, return curated rows if any exist for
  `(owner, surface)`, else the highest-rated fallback. Each card item carries
  item preview (id, title, image, category) + the owner's `rating_value`.
- **`PATCH /me/top5`** replaces the curated set for one surface with the given
  ordered `itemIds` (≤ 5); validates the items exist and belong to the surface's
  categories; non-owner / unauthenticated → 401/403; persists positions `1..n`.
- **`PATCH /me/taste-tags`** replaces the owner's taste tags with the given set;
  rejects any tag not in `SUGGESTED_TASTE_TAGS` and any set over the max count.
- **`/activity`** and **`/lists`** back the Activity and Lists tabs with
  pagination; both reuse the `can_view` predicate (activity from
  `activity_events`; lists from `rankings`, surfacing `is_featured_on_profile`).

### DTOs (`@legible/types` + Zod in `@legible/validators`)

`ProfileView` (header fields + `PublicProfileCounts` + `followers` + `top5:
Top5Card[]` + `tasteTags: string[]` + `topGenres: TopGenreChip[]` +
`featuredLists: RankingSummary[]` + `accolades: ProfileAccolade[]` +
`isOwnProfile: boolean`), `Top5Card { surface, label, curated: boolean, items:
Top5Item[] }`, `Top5Item` (item preview + ratingValue + position),
`TopGenreChip { label, pct }`, `ProfileAccolade` (name, level, iconKey?,
earned: boolean), `ProfileActivityPage` (items reuse the Phase-5 feed-card
shape + opaque cursor), `UpdateTop5Request { surface, itemIds: string[] }`,
`UpdateTasteTagsRequest { tags: string[] }`, plus a `SUGGESTED_TASTE_TAGS`
constant and a `TOP5_SURFACES` constant. All Zod-validated, no `any`, with
accept/reject tests.

### Mobile surfaces (`apps/mobile`, Expo Router)

- **Own Profile tab** (`app/(tabs)/profile.tsx`, rewritten): header + stats row
  (Ratings / Reviews / Lists / Followers) + Top Genres chips + featured-lists
  strip + the **Top 5s · Lists · Activity · Accolades** tab bar; keeps
  Edit-Profile / Friends / Sign-out affordances.
- **Other-user profile** (`app/profiles/[username].tsx`, upgraded from the
  Phase-6 stub): the same identity surface + tabs, plus the existing Add-Friend /
  Follow actions, with B5 empty-state collapse.
- **Profile tabs** (locked order): **Top 5s** (five cards; owner gets a curate /
  reorder affordance, visitors read-only) · **Lists** (Phase-7 list cards +
  featured-on-profile strip) · **Activity** (Phase-5 feed cards for the user's
  recent posts) · **Accolades** (read-only earned/in-progress grid).
- **Top 5 curation UI** (owner): pick items via Phase-3 item search within a
  surface, up/down reorder (no drag lib — mirrors Phase-7 reorder UX), remove,
  save → `PATCH /me/top5`.
- **Taste-tag picker** (owner): multi-select chips from `SUGGESTED_TASTE_TAGS`,
  save → `PATCH /me/taste-tags`.
- **Routing:** People-search and feed author taps already resolve to
  `app/profiles/[username]`; this phase fills that screen in.

## Dependencies

- **No new external service / API key and no new runtime dependency expected** —
  Phase 8 is reads + one additive migration + mobile screens reusing existing
  components (`@legible/ui`, TanStack Query, Phase-5 `CommentThread`/feed cards,
  Phase-7 `ListCard`/`CollageCover`, Phase-3 item search). `pnpm install
  --frozen-lockfile` should pass unchanged.
- Existing: the vendored `_shared` import map, `@supabase/supabase-js`,
  `@legible/analytics` (new `profile_viewed` emit helper), `@legible/media`
  (avatar already wired — not re-touched).

## Observability

- **PostHog event name** via the stub captor (real client = Phase 12), emitted
  **server-side** from the `profiles` edge function to match the established
  pattern:
  - `profile_viewed` (O3) — `{ isOwnProfile: boolean }`. No username, no viewed
    user id, no raw profile content as properties (PII posture).
- **Logs:** edge function structured logs (Sentry breadcrumbs via `console.error`
  until Phase 12).

## Deployment

- **Feature flag:** none (profile is core). Top-Genres weights, the top-8 cap,
  and the <3-tags fallback threshold are constants in SQL/runtime, not flags.
- **Migration:** yes — additive (taste-tags storage + Top 5 curation table +
  read derivations). Forward-only per repo convention; reversible by dropping
  the new column/table/functions (no existing-row shape change).
- **Rollback plan:** the enriched profile read is additive on the existing
  `profiles` worker; reverting the handlers + migration restores the Phase-7
  minimal `GET /profiles/:username`. The only new write surfaces (`/me/top5`,
  `/me/taste-tags`) are isolated. No existing read path changes shape, so a
  revert cannot regress feed/search/lists.

## Scope decisions locked at `/scope-feature`

1. **Top Genres source = tags + category fallback** (J5). Chips derive from
   `rating_tags` weighted by `rating_value`, normalized to the user's own peak;
   fall back to `items.category` distribution when the user has < 3 tagged
   ratings; empty when zero ratings. Documented + deterministic (above).
2. **Accolades tab = read-only earned grid.** Phase 8 renders existing
   `user_accolades` as a grid with a graceful empty state (satisfies J4 tab +
   B5). The total-earned counter, **Top X% / Y%** percentiles, and the detail
   screen are Phase 9 (K5/K6/K4) — not built here.
3. **Top 5 = curate now, owner-editable.** Ship the curation storage + the owner
   editing UI (pick/order up to 5 per surface) **and** the highest-rated
   fallback — fully satisfying J2 this phase.
4. **Date Spots = bar + restaurant blended** (per the SPEC parenthetical). The
   Date Spots card ranks highest-rated across both `bar` and `restaurant`; the
   Restaurants card stays `restaurant`-only, so a restaurant may appear in both.
5. **Stats row = Ratings / Reviews / Lists / Followers** (the SPEC's primary
   wording; "Likes received" was the early-build fallback and is not used).

## Open questions for `/plan-feature`

- **Read implementation:** `SECURITY DEFINER` SQL functions (one rich
  `profile_view(viewer, target)` + `profile_top5` + `profile_top_genres` +
  viewer-scoped activity/lists) vs. runtime queries composing `can_view`. Pick
  the pattern that proves visibility + determinism in `test:profile-rls` /
  `test:profile-genres` and avoids N+1 on first paint.
- **Taste-tag storage shape:** `profiles.taste_tags text[]` (lean) vs. a
  `profile_taste_tags` join table — confirm the array column survives RLS +
  `PATCH /me/profile` interplay, or split it out.
- **Top 5 curation validation:** how strictly to enforce that a curated item's
  category matches the surface (and how Date Spots accepts both `bar` and
  `restaurant`); whether curating an item the user hasn't rated is allowed.
- **Activity / Lists endpoints:** new `/profiles/:id/activity` + `/lists`
  functions vs. folding the first page into `ProfileView` + reusing a generalized
  feed-by-actor query; cursor shape parity with the Phase-5 feed cursor.
- **Suggested taste-tag set:** finalize the exact `SUGGESTED_TASTE_TAGS` list
  and the max-selectable count.
- **Seed:** add curated Top 5s + taste tags + a few `rating_tags` to ≥ 1 seeded
  profile so `M-profile-e2e` and the empty-state demo (an untouched profile) both
  have something real to show.

## Out of scope / future work

- The accolades engine + overview percentiles + detail screen (Phase 9).
- Behavior-inferred taste tags, profile cover photo, "Top 5 changed" milestone
  posts, and AI taste summaries.
- Public `apps/web` profile pages + profile share cards (Phase 11).
- Follower/following list screens, profile-level blocking UI beyond the existing
  Phase-4 actions.
