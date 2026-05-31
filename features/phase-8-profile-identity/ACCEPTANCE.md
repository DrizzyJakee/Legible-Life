# ACCEPTANCE: phase-8-profile-identity

Every item is independently verifiable and gets a checkbox the `/goal` loop
ticks. Items map to project ACCEPTANCE **B5, J1–J5** and partial **O3**
(`profile_viewed`). The `(→ …)` tag names the project item(s) it satisfies;
the `[V:…]` tag names the VERIFY command(s) that prove it.

## Shared types & validators

- [ ] P8a — `@legible/types` + `@legible/validators` define the profile-identity
  DTOs (`ProfileView`, `Top5Card`, `Top5Item`, `TopGenreChip`,
  `ProfileAccolade`, `ProfileActivityPage`, `UpdateTop5Request`,
  `UpdateTasteTagsRequest`) and the `SUGGESTED_TASTE_TAGS` + `TOP5_SURFACES`
  constants; compile with no `any`; accept/reject tests cover valid payloads and
  rejects (unknown surface, taste tag outside the suggested set, over-max tags,
  > 5 itemIds in a Top 5 update). (→ A4 support for B5/J1–J5)
  `[V:validators-test, V:types-typecheck, V:repo-typecheck]`

## Storage (migration)

- [ ] P8b — A migration adds **taste-tags storage** (a `text[]` column or
  `profile_taste_tags` table) and **Top 5 curation storage**
  (`profile_top_items` or equivalent: per-user, per-surface, ordered `1..5`,
  unique position + unique item within a surface) additively; `db:reset` applies
  all migrations + seed cleanly with no shape change to existing rows.
  (→ J2/J3 storage) `[V:db-reset, V:db-assert-profile]`

## Rich profile read (backend)

- [ ] P8c — `GET /profiles/:username` (enriched) returns the full `ProfileView`
  for the caller: header (avatar/display/username), stats (ratings/reviews/lists/
  followers), Top 5 cards, taste tags, Top Genres chips, featured lists, a first
  activity page, and earned/in-progress accolades. (→ J1) `[V:test-profile-rls,
  V:functions-boot]`
- [ ] P8d — Top 5 cards cover exactly **Movies, Albums, Books, Restaurants, Date
  Spots**; an uncurated surface falls back to the owner's **highest-rated** items
  in the surface's categories (Date Spots = `bar` + `restaurant` blended), capped
  at 5, ordered `rating_value desc, experienced_at desc, item_id` deterministically.
  (→ J2 fallback) `[V:test-profile-genres]`
- [ ] P8e — `PATCH /me/top5` lets the **owner** set/replace + order up to 5
  curated items for a surface; curated rows take precedence over the fallback on
  the next read; a non-owner/unauthenticated caller is rejected (401/403) and no
  rows are written. (→ J2 curation) `[V:test-profile-rls]`
- [ ] P8f — `PATCH /me/taste-tags` persists the owner's taste tags chosen from
  `SUGGESTED_TASTE_TAGS`; the read surfaces them; a tag outside the suggested set
  or a set over the max count is rejected and nothing is written. (→ J3)
  `[V:test-profile-rls, V:validators-test]`
- [ ] P8g — Top Genres / Categories are percentage-weighted chips derived from
  `rating_tags` weighted by `rating_value`, normalized to the user's own peak,
  with the documented `< 3`-tagged-ratings **category-distribution fallback** and
  zero-rating empty case; the computation is **deterministic** — the same read
  run twice returns identical chips + percentages (no jitter). (→ J5)
  `[V:test-profile-genres]`
- [ ] P8h — The profile read is **visibility-scoped server-side**: for another
  user, embedded Top 5 items, activity, and lists are filtered by `can_view` — an
  authenticated **non-friend never receives `friends`-only ratings/lists** and
  never receives `private` content in any section; the owner sees their own full
  data. (→ B5/M2 cross-check, J1) `[V:test-profile-rls]`

## Analytics

- [ ] P8i — `profile_viewed` fires **server-side** on a profile read, exactly
  once per read, with `{ isOwnProfile }` and no username / viewed-id / PII in the
  properties. (→ O3 partial) `[V:analytics-test]`

## Mobile UI

- [ ] P8j — The own Profile tab (rewritten) renders the full identity surface:
  header, stats row (Ratings/Reviews/Lists/Followers), Top Genres chips, and the
  featured-lists strip — replacing the minimal header+counts screen, keeping
  Edit-Profile / Friends / Sign-out. (→ J1) `[V:mobile-test]`
- [ ] P8k — Profile tabs are exactly **Top 5s · Lists · Activity · Accolades**
  in that order (no extra tabs), on both the own and other-user profile.
  (→ J4) `[V:mobile-test]`
- [ ] P8l — The Top 5s tab shows the five cards (Movies/Albums/Books/Restaurants/
  Date Spots); the **owner** sees a curate/reorder affordance (pick via item
  search, up/down reorder, save → `PATCH /me/top5`); a visitor sees them
  read-only. (→ J2) `[V:mobile-test]`
- [ ] P8m — The taste-tag picker (owner) multi-selects chips from
  `SUGGESTED_TASTE_TAGS`, saves → `PATCH /me/taste-tags`, and the selection
  re-renders on the profile. (→ J3) `[V:mobile-test]`
- [ ] P8n — The Lists tab renders the user's lists (Phase-7 list cards) with the
  **featured-on-profile** strip driven by `rankings.is_featured_on_profile`, and
  is empty-state-safe. (→ J1 featured lists, B5) `[V:mobile-test]`
- [ ] P8o — The Activity tab renders the user's recent activity (rating / list /
  accolade events) reusing Phase-5 feed cards, scoped to what the viewer may see,
  and is empty-state-safe. (→ J1 recent activity, B5) `[V:mobile-test]`
- [ ] P8p — The Accolades tab renders a **read-only grid** of earned /
  in-progress accolades from `user_accolades` with a graceful empty state (no
  engine / percentile / detail — Phase 9). (→ J1 accolades, J4, B5)
  `[V:mobile-test]`
- [ ] P8q — Top Genres chips render with their percentages and stable ordering;
  the screen does not jitter percentages between renders on unchanged data.
  (→ J5) `[V:mobile-test]`
- [ ] P8r — **B5 graceful empty:** an other-user profile with zero ratings /
  lists / taste tags / accolades renders every section collapsed or empty-safe
  (no crash, no error) on the upgraded `app/profiles/[username]` screen — Top 5s
  empty, taste tags omitted, featured lists omitted, activity empty, accolades
  empty. (→ B5) `[V:mobile-test]`

## Coverage & sweep

- [ ] P8s — RNTL tests cover: tab order (P8k), the five Top-5-card set incl. the
  Date Spots blend + owner-vs-visitor curate affordance (P8l), taste-tag
  select/persist (P8m), Top Genres chips + no-jitter (P8q), the featured-lists
  strip (P8n), the Activity tab (P8o), the read-only Accolades grid (P8p), and
  the empty-profile collapse (P8r). (→ test coverage for B5/J1–J5)
  `[V:mobile-test]`
- [ ] P8t — psql proof scripts exist and pass: `db-assert-profile` (taste-tag +
  Top 5 storage shape; the rich-read / derivation functions present — called via
  the service-role client, no `grant execute`, per the Phase 5–7 convention) and
  `test-profile-rls` (visibility scoping on the read: non-friend can't see
  friends-only ratings/lists in Top 5s/activity/lists; private excluded; Top 5
  curation precedence + owner-only writes; taste-tag write) and
  `test-profile-genres` (Top Genres tag-weighting + category fallback +
  determinism; Top 5 highest-rated fallback ordering). (→ J2/J5/B5 proofs)
  `[V:db-assert-profile, V:test-profile-rls, V:test-profile-genres]`
- [ ] P8u — Completion sweep: every required automated command in VERIFY.md
  passes (repo install/list/lint/typecheck/format:check/test;
  validators/analytics/types/mobile; supabase typecheck/vendor-sync/db-reset/
  db-assert-profile/test-profile-rls/test-profile-genres/functions-boot), no
  prior-phase regression, and diff-reviewer returns PASS. (→ A5, gate)
  `[V:* all]`
