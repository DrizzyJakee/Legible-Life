# ROADMAP

Ordered phase plan for Legible Life. Populated by `/plan-project` on 2026-05-28 from the locked project docs under [`project/`](project/). Update the Status column as `/handoff` completes each phase.

The source-of-truth for phase ordering decisions is the `phase-scoper` report; the rationale for splits (media as its own phase, search split, profile/accolades split, notifications/privacy split) is captured below in [Phasing Decisions](#phasing-decisions).

## Phase Index

| # | Slug | Goal | Deps | Effort | Acceptance items satisfied | Status |
| --- | --- | --- | --- | --- | --- | --- |
| 1 | [phase-1-technical-foundation](features/phase-1-technical-foundation/) | Bootstrap monorepo, Supabase, theme, base nav shell; walking-skeleton boots end-to-end. (Observability SDKs **moved to Phase 12** per 2026-05-28 rescope.) | none | M | A1, A2, A3, A4, A5 | **done 2026-05-28** |
| 2 | [phase-2-media-foundation](features/phase-2-media-foundation/) | Upload → EXIF strip → renditions → polymorphic attachments → visibility-aware delivery, as a standalone vertical. | 1 | M | E1, E2, E3, E4, E5, E6 | **done 2026-05-29** |
| 3 | [phase-3-rating-vertical-slice](features/phase-3-rating-vertical-slice/) | Items + minimal item-search + external-provider import + rate → activity_event → profile activity row, with photo attachments via Phase 2. | 1, 2 | M | D1, D2, D3, D4, D5, D6, D7; partial O3 (`rating_created`). **B1 "avatar via media" partial moved to Phase 4** (no profile-edit surface until then). | **done 2026-05-29** |
| 4 | [phase-4-accounts-and-social-graph](features/phase-4-accounts-and-social-graph/) | Sign-up + Sign in with Apple + profile edit + friend graph + follow + block + mute + suggestions. | 1, 3 | M | B1 (finish), B2, B3, B4, C1, C2, C3, C4; partial O2 (`account_created`, `profile_completed`, `first_friend_added`) | **done 2026-05-29** |
| 5 | [phase-5-feed-and-post-detail](features/phase-5-feed-and-post-detail/) | Friends/Following/FYP feed tabs with server-side privacy, scoring formula, photo cards, post detail, comments, likes, saves, per-comment reactions. | 3, 4 | M | F1, F2, F3, F4, F5, F6, F7, G1, G2, G3, G4, G5, G6; partial O3/O4 (`comment_created`, `like_created`, `save_created`, `feed_session_started`, `save_from_friend_activity`) | **done 2026-05-29** |
| 6 | [phase-6-search](features/phase-6-search/) | Full five-tab Search (Top/People/Lists/Titles/Places) with trigram + tsvector, fuzz tolerance, external fallback non-blocking, visibility scoping. | 3, 4, 5 | S/M | I1, I2, I3, I4, I5; partial O3 (`search_executed`) | **done 2026-05-29** |
| 7 | [phase-7-lists-and-rankings](features/phase-7-lists-and-rankings/) | Create/reorder/edit rankings, list detail with Make My Version, Lists Hub (Featured/Following/Trending/Friends + Featured-by-Legible rail), generated-collage cover, List/Map toggle. | 3, 4, 5, 6 | M | H1, H2, H3, H4, H5, H6, H7, H8, H9; partial O2/O3/O4 (`first_list_created`, `list_created`, `list_view_to_make_my_version`, `save_from_list`) | **done 2026-05-30** |
| 8 | [phase-8-profile-identity](features/phase-8-profile-identity/) | Profile-as-identity surface: stats, Top 5s for Movies/Albums/Books/Restaurants/Date Spots, taste tags, percentage-weighted Top Genres, featured lists, Activity tab; other-user profiles render gracefully. | 3, 4, 7 | M | B5, J1, J2, J3, J4, J5; partial O3 (`profile_viewed`) | **done 2026-05-30** |
| 9 | [phase-9-accolades-engine](features/phase-9-accolades-engine/) | Seed 6 accolade definitions with level tables, XP recalc on every relevant event, earned activity event + notification, overview + detail UI, percentile rank. | 3, 5, 7, 8 | M | K1, K2, K3, K4, K5, K6 | **done 2026-05-30** |
| 10 | [phase-10-notifications](features/phase-10-notifications/) | Bell + unread badge + tabs (All/Likes/Comments/Follows/Lists/Accolades) + push categories + Settings push prefs. | 4, 5, 9 | S/M | L1, L2, L3, L4 | **done 2026-05-30** |
| 11 | [phase-11-privacy-safety-moderation](features/phase-11-privacy-safety-moderation/) | Block/mute/report/delete-own-account, RLS audit, `apps/web` Next.js scaffold + admin route (hide/suspend/hide-media/merge/recalc), data export. | 3 – 10 | M | M1, M2, M3, M4, M5 | not started |
| 12 | [phase-12-beta-polish-and-testflight](features/phase-12-beta-polish-and-testflight/) | Onboarding, empty/loading/error states, p95 SLO budget gates, **Sentry + PostHog SDK install + init + synthetic smoke** (rescoped here from Phase 1 on 2026-05-28), PostHog event sanity sweep, crash-free ≥ 99%, EAS TestFlight build, App Store metadata + policies. | 1 – 11 | M | N1–N10; **O1 (rescoped from Phase 1)**, O2/O3/O4 (full sweep); P1–P6 | not started |

## Phasing Decisions

These are the structural decisions the `phase-scoper` made and the user confirmed during `/plan-project`. They override the indicative ordering in [`project/SPEC.md`](project/SPEC.md) §Phasing summary and in `legible_life_agentic_context_v1_1.md` §21.

1. **Media foundation is its own Phase 2**, not folded into the rating phase. ACCEPTANCE E1–E6 plus the upload state machine plus RISKS "Media pipeline becomes a quagmire" make this large enough to deserve isolation; the rating phase then consumes a stable media surface.
2. **Search is split.** Phase 3 ships a minimal local item-search (trigram on `items.title || subtitle` plus external-provider import) good enough for the `+` rate flow. Phase 6 ships the full five-tab Search UI (Top/People/Lists/Titles/Places) with tsvector + relevance ordering, fuzz tolerance within edit distance ≤ 2, non-blocking external fallback, and visibility scoping.
3. **Profile and Accolades are separate phases.** The original Phase 5 in the design doc combined them; the accolades engine alone (rule evaluator + 6 seeded definitions + XP recalc + percentile cohorts + overview + detail UI) is comparable in size to Profile.
4. **Notifications and Privacy/Safety/Moderation are separate phases.** Notifications are a contained surface; privacy/safety/moderation is large enough on its own (RLS audit + block/mute/report/delete + `apps/web` admin route + data export).
5. **The `apps/web` Next.js scaffold lands inside Phase 11**, bootstrapped for the admin route. Public share pages (lists, profiles, share cards) lean on the same scaffold and are picked up post-MVP.
6. **Observability is woven into every phase**, not a dedicated phase. ~~SDK init lands in Phase 1~~ **Rescope (2026-05-28):** SDK install + init + smoke check moved entirely to Phase 12. Phases 3 / 5 / 7 / 8 still emit PostHog event _names_ via a stub captor that becomes a real client at Phase 12 cut. Sentry breadcrumbs go through `console.error` until Phase 12. Phase 12 runs the cold-install sanity sweep that exercises every event in O1 + O2 + O3 + O4.

## Phase Details

### Phase 1 — `phase-1-technical-foundation`

- **Goal.** PNPM workspace (no Turborepo), Expo + RN + TS strict mobile shell, Supabase project + initial migrations (`profiles`, `items`, `media_assets`/`media_attachments` skeleton, all indexes from SPEC §10), five-tab navigation with bell, Legible theme tokens, `packages/types` + `packages/validators` with Zod, ESLint/Prettier/typecheck/test plumbing, `seed.sql` populating ≥ 5 demo profiles, ≥ 40 items across all MVP categories, ≥ 25 ratings, ≥ 5 rankings, ≥ 3 accolade definitions. **Sentry + PostHog SDK init moved to Phase 12 per 2026-05-28 rescope.**
- **Inputs / preconditions.** Locked stack (Expo SDK current, RN per SDK, TS 5.4+, pnpm 9, Postgres 15, Sentry, PostHog).
- **Outputs / artifacts.** Booting iOS-simulator app with the five-tab shell; `pnpm install` / `lint` / `typecheck` / `test` all green; `supabase db reset` applies cleanly; Sentry shows a synthetic error; PostHog shows a synthetic event.
- **Risks (from RISKS.md).** "Performance regression as data grows" (land all SPEC §10 indexes in initial migrations), "Agentic build drifts" (Allowed-files discipline starts here), "Supabase RLS regression" (baseline RLS policies introduced even if tables are mostly empty).

### Phase 2 — `phase-2-media-foundation`

- **Goal.** Implement the entire media pipeline as a self-contained vertical. `POST /media/upload-url` (signed URL, MIME + size gating), `POST /media/complete` (create `media_assets`, kick off EXIF strip, set `exif_stripped = true`), renditions (thumb 256 / feed 1080 / detail 1600 / original), polymorphic `media_attachments` (POST, reorder, DELETE), ownership-403 enforcement, signed-URL delivery for private/friends-only, public CDN for approved public assets, the four buckets (`media-originals-private`, `media-public-renditions`, `media-private-renditions`, `share-cards-public`), unpredictable UUID object keys.
- **Inputs / preconditions.** Phase 1.
- **Outputs / artifacts.** Working `/media/*` endpoints, RLS on `media_assets`/`media_attachments`, integration test that uploads a GPS-tagged photo and asserts no GPS in delivered renditions, ownership-403 regression.
- **Risks (from RISKS.md).** "Media pipeline becomes a quagmire" (this phase exists to prevent it), "EXIF GPS leakage", "Predictable storage keys", "SSRF on external import" (cross-cuts with Phase 3).

### Phase 3 — `phase-3-rating-vertical-slice`

- **Goal.** Rate-and-post happy path end-to-end. Items population (TMDB / Google Books / Google Places / Spotify import + `create-custom`), minimal local item search (trigram on `items.title || subtitle` good enough for the `+` flow), `POST/PATCH/DELETE /ratings` with 0.5-step validation, unique `(user_id, item_id)` upsert, optional review/photos (0–6 via Phase 2)/tags/visibility/`experienced_at`, the activity_event row with verb `rated` or `reviewed`, profile-activity surface.
- **Inputs / preconditions.** Phase 1, Phase 2.
- **Outputs / artifacts.** Rating-flow ≤ 10 s on simulator (preliminary; final timing in Phase 12), activity_events row visible in profile Activity, normalization tests for each external provider, `rating_created` PostHog event firing.
- **Risks (from RISKS.md).** "Ratings feel like homework", "External provider rate-limit or ToS", "Google Places billing surprise", "Concurrent rating writes".

### Phase 4 — `phase-4-accounts-and-social-graph`

- **Goal.** Finish accounts and add the full social graph. Sign-up (email/password) + Sign in with Apple parity verified on device, unique username validation (3–20 chars, `[a-z0-9_]+`, server-side), profile edit (display_name, bio, avatar via Phase 2, default_visibility), friend request/accept/reject/cancel/idempotent-race-collapse, follow/unfollow, friend suggestions (≤ 25 candidates, excludes blocked/connected), block + mute. Activation PostHog events fire here.
- **Inputs / preconditions.** Phase 1, Phase 3.
- **Outputs / artifacts.** SIWA token exchange tested on real device, mutual-`friendships` row collapses on simultaneous requests, block/mute integration tests.
- **Risks (from RISKS.md).** "Empty social graph at launch / cold-start", "iOS SIWA compliance miss", "Friend acceptance race", "Brute-force protection on auth".

### Phase 5 — `phase-5-feed-and-post-detail`

- **Goal.** Friends/Following/FYP tabs with SPEC §11 scoring formula, server-side privacy enforcement, photo card layouts (single large / 2-up / 3+-with-`+N`), feed cards for rating + list + accolade posts, post detail (full rating/review, item details, likes-list, friend-ratings summary, save, "rate it too"), comments one-level-deep, likes/saves idempotency, per-comment heart reaction toggle, opaque-cursor pagination. Save records `source_user_id` and `source_activity_id`.
- **Inputs / preconditions.** Phase 3, Phase 4.
- **Outputs / artifacts.** Privacy regression suite (test viewer never sees private; never sees friends-only unless accepted), idempotency tests on POST like/comment/save/react, cursor stability test under inserts, dev-mode FYP score-explainer per card.
- **Risks (from RISKS.md).** "Privacy bugs leak private/friends-only content" (headline risk), "Home feed noise", "FYP abuse" (feature flag), "N+1 risks on post detail", "Pagination cursor stability".

### Phase 6 — `phase-6-search`

- **Goal.** Full Search surface. Five tabs exactly (Top / People / Lists / Titles / Places — search-includes-people from day one is locked), tsvector + trigram with relevance ordering, typo tolerance within edit distance ≤ 2 for common cases, external fallback that hydrates items when local count < N for a category *without blocking* the local-result render, visibility scoping. `search_executed` PostHog event.
- **Inputs / preconditions.** Phase 3, Phase 4, Phase 5.
- **Outputs / artifacts.** k6 / autocannon stub for `/search` p95 < 600 ms (final budget gate in Phase 12), fuzz-tolerance fixtures, visibility regression in search.
- **Risks (from RISKS.md).** "Search hot path" (generated-column tsvector + trigram index), privacy regression in a new read path.

### Phase 7 — `phase-7-lists-and-rankings`

- **Goal.** Custom rankings end-to-end. Create (title, optional description, category, visibility, optional cover via Phase 2, initial items), drag-to-reorder with transactional position update, list detail (title, creator, description, save/comment/share counts, ranked items with notes, save-each-item, comment thread, share sheet, primary "Make My Version" button), `make-my-version` cloning with `source_ranking_id` attribution (and tombstone if source deleted), Lists Hub four tabs + editorial "Featured by Legible" rail above algorithmic Featured, generated-collage cover fallback, **List · Map** segmented control (Map enabled only when ≥ 2 items have lat/lng).
- **Inputs / preconditions.** Phase 3, Phase 4, Phase 5, Phase 6.
- **Outputs / artifacts.** Transactional reorder integration test, make-my-version attribution test, Lists Hub scoping tests, `featured_by_legible` flag in migration, Map view pin → item detail.
- **Risks (from RISKS.md).** "Reordering a ranking under concurrent edits", "Made-my-version of a now-deleted source", "Scope sprawl" (Map is the only category-specific surface).

### Phase 8 — `phase-8-profile-identity`

- **Goal.** Profile-as-identity surface. Header (avatar / display name / username), stats (Ratings / Reviews / Lists / Followers/Likes), Top 5 cards for exactly **Movies, Albums, Books, Restaurants, Date Spots** with manual curation by owner and fallback to highest-rated, taste identity tags from a suggested set, Top Genres / Categories as percentage-weighted chips (algorithm documented in phase scope, stable so re-render does not jitter), featured-lists strip driven by `rankings.is_featured_on_profile`, profile tabs exactly Top 5s / Lists / Activity / Accolades, empty-states. Other users' profiles render gracefully when empty.
- **Inputs / preconditions.** Phase 3, Phase 4, Phase 7.
- **Outputs / artifacts.** Top 5 fallback algorithm doc, Top Genres percentage-weighting algorithm doc, jitter-stability test, B5 graceful-empty rendering test, `profile_viewed` PostHog event.
- **Risks (from RISKS.md).** "Empty profile (zero ratings)", "Agentic build drifts" (locked tab order + locked Top 5 categories).

### Phase 9 — `phase-9-accolades-engine`

- **Goal.** Full accolades vertical. Seed Movie Critic L1/L2, Book Worm L1, Food Connoisseur L1, List Maker L1, Trusted Reviewer L1, Hidden Gem Finder L1, each with a level table (`level → xp_threshold`) and contributing requirements. Pure-function rule evaluator with per-rule unit tests. Synchronous recalc on every rating/list/save event for the actor only. Threshold hit writes `earned_at` / bumps `level`, creates `activity_events` row verb `earned_accolade`, creates `accolade_earned` notification. Overview UI (grid, total Earned counter, Top X% Among All Users + Top Y% Among Friends — hidden when cohort < 10), detail UI (badge, current/next level, XP bar, requirement checklist with x/y progress, Recent Milestones, Next Level Reward).
- **Inputs / preconditions.** Phase 3, Phase 5, Phase 7, Phase 8.
- **Outputs / artifacts.** Per-accolade unit test, synchronous-recalc integration test, percentile cohort-floor guard test.
- **Risks (from RISKS.md).** "Accolade rule logic creeps and becomes opaque" (rule-based engine + pure evaluator), accolade recalculation performance (document the move-to-queue trigger).

### Phase 10 — `phase-10-notifications`

- **Goal.** Inbox + push. Bell icon with unread count (clears on open for visible items), exact tab set All / Likes / Comments / Follows / Lists / Accolades, push (Expo Notifications + APNs) for exactly: comments on user's content, friend requests, accolade earned (no push for likes or saves in MVP), Settings per-category push prefs persisted server-side. `PATCH /notifications/:id/read`, `PATCH /notifications/read-all`.
- **Inputs / preconditions.** Phase 4, Phase 5, Phase 9.
- **Outputs / artifacts.** Push-registration smoke on device, per-category preference persistence test, exactly-one-notification-per-event test.
- **Risks (from RISKS.md).** "Notification fan-out" (single insert per recipient — never mass insertion).

### Phase 11 — `phase-11-privacy-safety-moderation`

- **Goal.** Lock down safety. Defaults: ratings = `friends`, lists = `public`. RLS audit across `ratings`, `rankings`, `activity_events`, `comments`, `saves`, `media_assets`, `media_attachments` (CI test: non-friend cannot read friends-only ratings — survives every future migration). Block / mute / report / delete-own-account / delete-own-content with destructive-action confirmations. `apps/web` Next.js scaffold + auth-gated admin route (`profiles.is_admin` migration added here) that can view reported items, hide content, suspend users, hide media assets, merge duplicate items, recalculate accolades. Data export (ratings + lists + media metadata as JSON). Defensive duplicate-test sweep on every visibility surface from Phases 5/6/7/8.
- **Inputs / preconditions.** Phases 3 – 10.
- **Outputs / artifacts.** RLS regression suite gating every migration PR, admin-route auth test, data-export integration test, manual deletion-completeness audit doc.
- **Risks (from RISKS.md).** "Supabase RLS regression on a future migration" (this phase formalizes the test gate), "TestFlight reviewer rejects due to UGC moderation gaps", "Account deletion completeness", "CSRF on web admin route".

### Phase 12 — `phase-12-beta-polish-and-testflight`

- **Goal.** Polish and ship. Onboarding (interest selection → seeded creators to follow → contact-based friend discovery / invite links — directly mitigates the cold-start risk), empty/loading/error states audit across all surfaces, k6 or autocannon performance scripts gating N1–N7 p95 SLOs in CI, simulator measurements for N8 (≤ 10 s known-item rating), N9 (≤ 20 s with one photo), N10 (cold-launch < 2 s Wi-Fi), **Sentry + PostHog SDK install + init + headless smoke check (rescoped from Phase 1 on 2026-05-28; satisfies O1)**, full PostHog event-emission sanity sweep (every event in O2/O3/O4 fires exactly when expected from the right surface), Sentry crash-free ≥ 99% over the final 48 h of internal beta, EAS Build → TestFlight internal installable on real device, app icon + splash + App Store metadata draft + privacy nutrition labels, Privacy Policy + ToS + UGC policy + data-deletion flow live and linked from Settings, `seed.sql` expanded to ≥ 20 items per main category, `pnpm run test` green with ≥ 80% line coverage on privacy / scoring / accolade rules / feed visibility.
- **Inputs / preconditions.** All prior phases.
- **Outputs / artifacts.** TestFlight build, performance budget CI job, App Store readiness checklist.
- **Risks (from RISKS.md).** "Performance regression as data grows" (budget gate), "TestFlight reviewer rejects due to UGC moderation gaps" (final pass), "App Store privacy" (nutrition labels).

## Coverage check

Every ACCEPTANCE item A1 – P6 in [`project/ACCEPTANCE.md`](project/ACCEPTANCE.md) is owned by at least one phase above. No orphaned items.

| Item | Phase | Item | Phase |
| --- | --- | --- | --- |
| A1 | 1 | H1 | 7 |
| A2 | 1 | H2 | 7 |
| A3 | 1 (initial) + 12 (≥ 20-per-category expansion for P5) | H3 | 7 |
| A4 | 1 | H4 | 7 |
| A5 | 1 | H5 | 7 |
| B1 | 3 (avatar via Phase 2) + 4 (sign-up + < 90 s budget) | H6 | 7 |
| B2 | 4 | H7 | 7 |
| B3 | 4 | H8 | 7 |
| B4 | 4 | H9 | 7 |
| B5 | 8 | I1 | 6 |
| C1 | 4 | I2 | 6 |
| C2 | 4 | I3 | 6 |
| C3 | 4 | I4 | 6 |
| C4 | 4 | I5 | 6 |
| D1 | 3 (item search adequate for rate flow; full Search UI in Phase 6) | J1 | 8 |
| D2 | 3 | J2 | 8 |
| D3 | 3 | J3 | 8 |
| D4 | 3 | J4 | 8 |
| D5 | 3 | J5 | 8 |
| D6 | 3 | K1 | 9 |
| D7 | 3 | K2 | 9 |
| E1 | 2 | K3 | 9 |
| E2 | 2 | K4 | 9 |
| E3 | 2 | K5 | 9 |
| E4 | 2 | K6 | 9 |
| E5 | 2 | L1 | 10 |
| E6 | 2 | L2 | 10 |
| F1 | 5 | L3 | 10 |
| F2 | 5 | L4 | 10 |
| F3 | 5 | M1 | 11 |
| F4 | 5 | M2 | 11 |
| F5 | 5 | M3 | 11 |
| F6 | 5 | M4 | 11 |
| F7 | 5 | M5 | 11 |
| G1 | 5 | N1 | 12 |
| G2 | 5 | N2 | 12 |
| G3 | 5 | N3 | 12 |
| G4 | 5 | N4 | 12 |
| G5 | 5 | N5 | 12 |
| G6 | 5 | N6 | 12 |
| O1 | 12 (rescoped from 1 on 2026-05-28) | N7 | 12 |
| O2 | 4 + 5 + 7 (emit) and 12 (sanity sweep) | N8 | 12 |
| O3 | 3 + 5 + 6 + 7 + 8 (emit) and 12 (sanity sweep) | N9 | 12 |
| O4 | 5 + 7 (emit) and 12 (funnel verification) | N10 | 12 |
| P1 | 12 | P4 | 12 |
| P2 | 12 | P5 | 12 (Phase 1 seeds smaller fixtures; Phase 12 expands to ≥ 20 per category) |
| P3 | 12 | P6 | 12 (tests run continuously; the coverage gate fires here) |

---

## How To Work A Phase

For each row above, run the standard per-feature pipeline against its folder:

```text
/scope-feature features/phase-N-slug
/plan-feature features/phase-N-slug/SPEC.md
/loop /goal features/phase-N-slug/ACCEPTANCE.md is fully satisfied, all required automated commands in features/phase-N-slug/VERIFY.md pass, no files outside features/phase-N-slug/PLAN.md Allowed Files are modified, diff-reviewer returns PASS, and NEXT_SESSION.md is updated with evidence or stop after 20 turns
/handoff features/phase-N-slug
```

When `/handoff` finishes a phase, update the Status column in the index above to `done` and start the next phase.
