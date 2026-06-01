# DECISIONS

ADR-lite log of architectural and design decisions. Append-only. `/handoff` adds entries.

Format per entry:

```
### YYYY-MM-DD — <short title>
**Context:** <what problem are we solving / what constraint forced a choice>
**Decision:** <what we chose>
**Alternatives considered:** <other options and why we didn't pick them>
**Consequences:** <what this commits us to, what it forecloses>
```

---

### 2026-05-31 — rating-precise-entry: reverse "two-decimal OUT" — drag snaps 0.1, typed entry allows 0.01; fix the drag via absolute pageX
**Context:** Two user reports on the just-shipped continuous rating input: (1) the star drag was glitchy — a slow drag "maxes in the 3s" and only a quick flick reached 5.0; (2) the `X/5` readout should be editable so a precise score like `4.82/5` can be typed. (2) directly reverses the `continuous-rating-scale` decision that two-decimal precision was out of scope.
**Decision:** **Keep the drag coarse (snaps to 0.1) and make the number the precise path (typed 0.01).** (a) **Drag fix:** compute the value from absolute `evt.nativeEvent.pageX` minus the row's measured window-left (`View.measureInWindow` cached in a ref on layout + responder grant, guarded by a `typeof` check so jest — which lacks the native method — falls back to left 0), instead of `evt.nativeEvent.locationX`, which RN reports relative to the star glyph under the finger (the bug). The pure `ratingFromX(localX, rowWidth, max)` is unchanged. (b) **Precision:** `RatingValueSchema` moves from a `0.1`-step to a **float-tolerant `0.01`-step** refine (`Math.abs(n*100 - Math.round(n*100)) < 1e-9`, message "multiple of 0.01"); re-vendoring `_shared` enforces it server-side with no edge-source change; the DB column widens `numeric(3,1)` → **`numeric(3,2)`** (lossless forward widening, existing CHECK `0 ≤ v ≤ 5` retained). (c) **Input:** the Rate readout becomes a `decimal-pad` `TextInput` (`maxLength={4}`, so 3-dp is structurally impossible) that parses → clamps `[0,5]` → rounds 2 dp; drag and field stay in sync; empty → unset. (d) **Display:** one shared `formatRating` (≥1 decimal, a 2nd only when non-zero — `5.0`/`4.8`/`4.82`) drives the `StarRating` label + a11y text, so the feed/post/Top-5 surfaces (which already pass `showValue`) gain precision **with no edits**, and every pre-existing one-decimal render stays byte-identical.
**Alternatives considered:** Continuous 0.01 on the drag too (rejected — a fine drag across ~5 small stars can't reliably land an exact value; coarse drag + precise typing is the better split). The `pointerEvents="none"` trick to make `locationX` row-relative (rejected as the primary fix — absolute `pageX` is correct regardless of which child is the touch target, so it's unambiguous). Display rule "trim to integer" (`5`, `4.8`, `4.82`) (rejected — would change existing `5.0`→`5` renders and churn feed/post/Top-5 tests; the ≥1-dp rule avoids that). Beli-style *derived* two-decimal scoring (still deferred — this is manual entry, not computed). Re-narrowing the column on rollback (rejected — leave it `numeric(3,2)`; re-narrowing would round/lose any 2-dp rows already written).
**Consequences:** Ratings are now `0.00–5.00` with 0.01 precision everywhere (validator, vendored server schema, DB column). The drag is fixed and unambiguous (absolute coordinates). Additive/widening at every layer → a client-only rollback is safe (an old client sends ≤1-dp values, still valid). `continuous-rating-scale`'s "two decimals structurally impossible / Beli-only" stance is explicitly superseded for *direct typed entry*. A future second precise-entry surface should reuse a `useRatingInput`-style hook (deferred).

### 2026-05-31 — signup-identity-onboarding: keep `@handle` + display name (IG/Letterboxd model); collected once; additive server change
**Context:** User critiqued onboarding — "why set display name AND username every time; this should be one-time at sign-up, editable later; handles should be unique across the app like Instagram; make sign-in/up first-class." We web-compared single-username (Twitter-classic) vs. `@handle` + display name (Instagram / Letterboxd / Threads — Threads being a Supabase-backed example).
**Decision:** Keep **both** fields with distinct roles — a unique `@handle` (lowercase `a–z0–9_`, 3–20, `UsernameSchema`) plus a freeform, non-unique **display name** that **defaults to the handle**. Identity is collected **once** at a post-auth setup step (gated by the unchanged `route-target` `needs-profile` state), editable later from edit-profile. Availability runs through a dedicated `GET /me/username-available?u=<handle>` on the profiles fn — validates `UsernameSchema`, reuses `usernameTaken` (excludes self), returns `{available, valid}`, and **deliberately emits no `profile_viewed`** (it is not a profile read); mounted before the `/:username` catch-all. Clients debounce (350 ms) and map the create/update **409** → "That username is taken." Apple Sign-In's one-shot `fullName` is carried via a transient read-once holder (`pendingDisplayName`) to prefill the setup step.
**Alternatives considered:** Single-username teardown (rejected — would churn every name surface and drop human-readable names). A separate `usernames` table / DB-unique-on-insert only (rejected — the existing `username` column + `usernameTaken` port already enforce uniqueness; a read-only availability route gives debounced UX without a write). Emitting `profile_viewed` from the availability route (rejected — pollutes analytics; it's a validity check, not a view). A new migration / `_shared` re-vendor (unnecessary — schema already had both columns; change was guard-relaxation + a default).
**Consequences:** Handles are globally unique and validated everywhere; display names are cosmetic and collide freely. Read-surface consistency is owned by a new shared `PersonName` (name + `@handle`) wired into feed/post actor headers — layered cleanly atop the design refresh. The setup-step ↔ edit-profile availability logic is duplicated (LOW follow-up: extract a `useUsernameAvailability` hook). Manual gates remain: full onboarding e2e (email + Apple paths, returning-user skip).

### 2026-05-31 — ui-ux-design-refresh: design-system-first re-skin; primitives in the app (not the shared pkg); item-derived Rate category
**Context:** A presentation-only overhaul to match the marketing mockups, spanning every screen + shared component, without touching the data layer. Two open design questions surfaced at handoff: does the Create/Rate screen need a manual category selector, and how is the unplanned `+` Create Hub scoped.
**Decision:** Build the **design system first** then re-skin cluster-by-cluster. **New visual primitives live in `apps/mobile/src/ui/`, not `@legible/ui`** — only **tokens** change in the shared package, keeping it React-Native-free so it stays out of the `supabase/functions/_shared` vendor set (no edge-function impact). Brand font = **Inter** via `@expo-google-fonts/inter` (System fallback, splash held until loaded). `SegmentedControl` → `SegmentedTabs`. Google `SocialButton` is **inert** (real OAuth is a separate backend feature). **No hardcoded hex** in `apps/mobile` — all color/spacing/type flows through tokens, enforced by a new `check:design-tokens` grep guard. **U24:** the Create/Rate experience category is **derived from the item chosen in search** (read-only label + a functional "Edit" that routes back to the item picker), **not** a manual category selector — the item-first compose flow makes a separate selector redundant (reconciled at handoff). **U25:** the `+` **Create Hub** (Rate/List/Photo → shared `create-picker` item search → Rate pre-fill, incl. a photo-memory flow) was documented as planned scope.
**Alternatives considered:** Primitives in `@legible/ui` (rejected — would pull RN into the shared pkg + the `_shared` vendor set). Adopting mockup #4's "Top 5s as a section" profile layout (rejected — kept the locked 4-tab order). A literal manual category selector for U24 (rejected — redundant with item-first search; would also let category/item disagree). Trimming the Create Hub to satisfy the scope-creep finding (rejected — it's functional, tested UI; documented instead).
**Consequences:** The shared package + every edge function are untouched (presentation boundary U22). Visual fidelity is a manual gate (`M-visual-review`/`M-font-load`/`M-logo-illustration-render`). `PersonName`-style identity rendering + auth-flow changes are owned by the separate `signup-identity-onboarding`, which layers on these re-skinned components. The `check:design-tokens` guard is the standing regression fence for token/iconography drift.

### 2026-05-31 — continuous-rating-scale: 0–5 in 0.1 steps, float-tolerant validation, widening migration, server parity via re-vendor
**Context:** The user wanted finer, more expressive ratings ("anywhere 0 to 5", e.g. 4.7) than the existing 0.5–5.0 half-step scale. Web research (Letterboxd half-stars / IMDb 1–10 / Beli derived scores) showed direct-input decimals beyond one place (4.87) are only meaningful as *derived* scores (Beli-style), not direct user input.
**Decision:** Adopt **0.0–5.0 in 0.1 increments** as a direct drag/tap input; **0 is a valid published rating** ("unrated" = nothing published). Keep the `ratings.rating_value numeric(3,1)` column (one decimal already fits 4.7; two decimals are structurally impossible and the validator rejects them). The DB change is a **forward-only CHECK widening** `>= 0.5` → `>= 0.0` (superset → backward-compatible, no backfill; legacy .0/.5 rows stay valid). The tenth-step validator refine is **tolerance-based** (`Math.abs(n*10 - Math.round(n*10)) < 1e-9`), NOT exact equality, because tenths are not binary-exact (the old half-step `Math.round(n*2) === n*2` only worked because halves are). Server-side enforcement comes for free by **re-vendoring `_shared`** — the `ratings` edge fn already `safeParse`s the shared schema — so no edge source changed. Partial-fill stars use a width-clipped overlay (no new SVG glyph; `Icon.tsx` untouched); the Rate screen starts empty with Publish disabled until set.
**Alternatives considered:** Half-star (Letterboxd) — proven but doesn't give 4.7; **Beli-style derived/comparison scoring** — the only honest path to two-decimal scores but a whole different interaction model and big build (explicitly deferred); free two-decimal entry — no top app does it for direct input and `numeric(3,1)` truncates it.
**Consequences:** Aggregate math (`avg`/`round(avg,2)`) and the API DTO shape are unchanged — only the accepted range/precision widened. Rollback is safe by reverting app+validators and **leaving the DB constraint widened** (a harmless superset; it can't be re-tightened once a sub-0.5 row exists). Beli-style derived scoring remains the documented path if true two-decimal scores are wanted later.

### 2026-05-30 — Phase 10: push = at-most-once, pref-gated `claim_notification_pushes` drained best-effort at the originating edge path
**Context:** L3 requires push for exactly comment / friend_request / accolade_earned (never likes/saves), L4 a per-category off switch. Notifications are created by DB triggers/SQL (comment/like/accolade) and by the new Phase-10 producers — there is no single app-layer choke point to hang a push send on.
**Decision:** A `notifications.pushed_at` marker + a SECURITY-DEFINER `claim_notification_pushes(recipient)` that, in one statement, selects the recipient's push-eligible (`type in ('comment','friend_request','accolade_earned')`) unpushed rows whose category preference is on, stamps `pushed_at`, and returns them × the recipient's device tokens. A shared `dispatchPushes(client, recipient)` (in `notifications/runtime.ts`) claims → builds Expo messages with the pure `buildExpoPushMessages` (`@legible/validators`) → POSTs to Expo, swallowing all errors. Wired into the four runtimes that originate a push-eligible notification (`engagement` comment + accolade-drain, `social` friend-request, `ratings`/`rankings` accolade-drain) via a cross-function import (`../notifications/runtime.ts`), which the edge container's whole-`functions` mount resolves (proven by `test:functions-boot`).
**Alternatives considered:** (a) a `pg_net`/DB-webhook on notification insert — heavier infra, harder to test; (b) a polling worker — needs a scheduler; (c) per-runtime inline copies — duplication across 4 files. The claim/drain is idempotent + pref-gated so repeated drains are safe; live on-device receipt is deferred to `M-push-device` (needs an EAS dev build + APNs).
**Consequences:** Push is best-effort and never fails the primary write (the Phase 9 recalc-hook convention). A recipient with no device token is **not** stamped, so a later registration still delivers. Introduces the repo's first cross-function Deno import (see KNOWN_GOTCHAS).

### 2026-05-30 — Phase 10: new producers are DB triggers/SQL; tab routing by `(type, target_type)`
**Context:** Two locked inbox tabs (Follows, Lists) had no producer; `project/RISKS.md` mandates a single insert per recipient (no fan-out).
**Decision:** `friend_request`/`friend_accept` via a `notify_on_friendship` trigger on `friendships`; `follow` via `notify_on_follow` on `follows`; `list_remix` inside `make_my_version` v2 — each one insert to exactly one recipient, `actor <> recipient` guarded (mirrors `notify_on_comment`/`notify_on_reaction`). `notification_category(type, target_type)` routes a `comment`/`like` on a `ranking` to **Lists** and on an `activity_event` to **Comments/Likes**, so list-comments reuse the existing `comment` producer instead of a new `comment_list` type.
**Alternatives considered:** edge-runtime inserts (bypassable, not atomic with the social write); dedicated `comment_list`/`like_list`/`save_list` types (more producers for no L-item gain — saves are push-excluded).
**Consequences:** Enabling RLS on `notifications` now (recipient-only) closes the 0013 gap ahead of Phase 11's audit; service-role/DEFINER writes bypass it so existing producers are unaffected.

### 2026-05-30 — Phase 9: accolade engine = one SQL `recalculate_accolades` evaluator, synchronous, edge-invoked

**Context:** K1–K6 need a rule-based engine that recomputes XP/level on every rating/list/save and emits an `earned_accolade` activity + `accolade_earned` notification atomically, with per-rule unit coverage. The existing `accolades`/`user_accolades` schema already carried a `rule` JSON with `xp_threshold`.
**Decision:** The evaluator is a single `SECURITY DEFINER` SQL function `recalculate_accolades(p_user)` (not a TS package), invoked synchronously by the `ratings`/`rankings`/`engagement` edge runtimes after their write — for the rater, the creator (incl. the `make_my_version` clone), and the saved-content owner (`source_user_id`) respectively, best-effort so a recalc error never fails the primary write. Rules are **data-driven**: a uniform `accolades.rule` JSON `{ requirements: [{kind,…,threshold}…], xp_threshold }`; one generic `accolade_requirement_count` interprets the 6 kinds. A new `accolades.family` column anchors one `user_accolades` row per family on its L1 row. XP model: `xp_per_unit = L1 xp_threshold ÷ L1 primary threshold`; `level` = highest level whose **every** requirement is met (compound rules like Movie Critic L2 gate on all); total **Accolades Earned** = Σ earned levels. Level-up side effects are `not exists`-guarded → idempotent. Reads (`accolade_overview`/`accolade_detail`/`accolade_percentiles`) are public identity (counts/levels only); percentiles return null under the K6 <10-cohort floor.
**Alternatives considered:** A TS `packages/accolades` pure evaluator (rejected — the SQL form keeps recalc + the activity/notification side effects in one transaction and is psql-provable per rule, matching the Phase 3/5/7 write-path-in-SQL pattern). A DB trigger on ratings/rankings/saves (rejected — explicit edge invocation keeps recalc off the seed path and out of unrelated writes, and avoids per-write trigger recursion). Per-level `user_accolades` rows (rejected — a family-anchored row matches K2's "current level / next threshold" shape and the existing seed). Demoting on rating delete (rejected — earned accolades are sticky in MVP; no recalc on delete).
**Consequences:** Synchronous recalc adds a query to the rating/list/save path (the move-to-background-queue trigger when the write-path p95 nears the N5 budget is documented in RISKS; the Phase-12 budget gate enforces it). The same low-global friend-save counts toward **both** Trusted Reviewer and Hidden Gem Finder (distinct rules over the same saves). The new functions join Phase 11's RLS audit. The rule JSON is the seam future accolades extend; the mobile overview/detail read the three SQL reads via the new `accolades` worker.

### 2026-05-30 — Phase 8: profile reads = SECURITY DEFINER SQL fns + the locked privacy rule

**Context:** The profile-identity read aggregates header + stats + 5 Top-5 surfaces + Top Genres + featured/all lists + activity + accolades in one surface, and must enforce visibility server-side (the project's headline privacy risk) without first-paint N+1 (the `GET /profiles/:username` N7 budget is < 700 ms). It also raised a genuine question: does showing someone's Top 5 / Top Genres leak their private ratings?

**Decision:** Mirror the Phase 5/6/7 read pattern — four `SECURITY DEFINER`, `can_view`-scoped SQL functions (`profile_top5`, `profile_top_genres`, `profile_lists`, `profile_activity`); the edge runtime `rpc`s them and hydrates `RankingSummary`/`FeedItem`. Locked privacy rule: **curated** Top 5 picks (`profile_top_items`) are owner-chosen identity and always shown, but a curated pick's `rating_value` is `can_view`-gated to NULL for non-viewers; the **rating-derived** surfaces (Top 5 highest-rated fallback + Top Genres) and `profile_activity` / `profile_lists` are all `can_view(viewer, owner, visibility)`-scoped. So a non-friend never learns a private/friends rating (or its score) through any derived surface. Proven by `test-profile-rls` (stranger/friend/owner counts on fallback, activity, lists + a private-pick rating_value non-leak).

**Alternatives considered:**
- **Per-row runtime `can_view` checks** — N+1 against the < 700 ms budget; SQL functions do it set-based in one round trip.
- **Show Top 5 / Top Genres ungated** (treat the whole profile as public identity) — rejected; the fallback is rating-derived, so it would leak private-rated items / scores to strangers.

**Consequences:** Two viewers can see different Top 5 fallbacks / Top Genres for the same person (each sees only what they're permitted) — intended for the rating-derived surfaces; curated picks are stable across viewers. The four `profile_*` SECURITY DEFINER fns join Phase 11's RLS audit. `profile_activity` mirrors `feed_friends`' row shape so the runtime reuses the feed `FeedItem` hydration (single actor).

### 2026-05-30 — Phase 8: `ProfileViewSchema` in a composer module to avoid a runtime Zod cycle

**Context:** `ProfileView` embeds `RankingSummary` (featured/all lists). The Zod `RankingSummarySchema` lives in `validators/ranking.ts`, which imports `PublicProfileSchema` from `validators/profile.ts`. Putting `ProfileViewSchema` in `profile.ts` would make `profile.ts` import `ranking.ts` and vice-versa — a runtime cycle. Zod `const` schemas are evaluated (not hoisted) at module load, so on one eval order a schema reads an undefined imported binding (TDZ) and throws at import time.

**Decision:** Keep `validators/profile.ts` a **leaf** (the small profile schemas, no ranking import) and put `ProfileViewSchema` (which imports `RankingSummarySchema` + the leaf schemas) in a new `validators/profile-view.ts` composer above both. The `ProfileView` **type** stays in `types/profile.ts` — a type-only `import type` cycle is erased at compile and `import/no-cycle` is not configured, so it's harmless.

**Alternatives considered:** inline a duplicate ranking-summary schema in `profile.ts` (drift risk); `z.lazy` (doesn't fix the import-time binding access on the wrong eval order).

**Consequences:** One extra validators file (added to PLAN Allowed Files in `/goal` turn 1). The split is the general fix for any "leaf-DTO schema needs to embed an upward schema" case in this codebase.

### 2026-05-30 — Phase 8: taste tags = `text[]` column; Top Genres = tag-weighted with a category fallback

**Context:** No structured `genre` field exists (genres live only in free-text item subtitles). J5 needs percentage-weighted Top Genres chips that are deterministic (no jitter). J3 needs a persisted, selectable taste-tag set.

**Decision:** Top Genres derive from `rating_tags` weighted by `rating_value`, normalized to the user's own peak (`pct = round(100 × weight / maxWeight)`, top 8, tie-break weight → label → tag id), with a **category-distribution fallback** when the user has < 3 viewable tagged ratings, and empty under zero ratings — computed in SQL so determinism is psql-provable (`test-profile-genres`: same call twice → byte-identical). Taste tags = a lean `profiles.taste_tags text[]` validated edge-side against a fixed `SUGGESTED_TASTE_TAGS` constant + a max count, written by the service-role client (like `avatar_url`). Date Spots Top 5 = highest-rated across **bar + restaurant** blended (the SPEC parenthetical), with the Restaurants card staying restaurant-only.

**Alternatives considered:** category-distribution only (loses the "Sci-Fi 89%" feel); tags only (empty for tag-less users); a `profile_taste_tags` join table (heavier than a bounded array). The `profile_*` SQL fns get no explicit `grant execute` — they're called via the service-role client, matching the Phase 5–7 convention (no prior migration grants either).

**Consequences:** The Top Genres tag path needs `rating_tags` data (seed §10 adds some for Jake); tag-less-but-active users still get a sensible category fallback. Behavior-inferred tags remain future work.

### 2026-05-30 — Phase 7: list write path is DB triggers + SECURITY DEFINER SQL functions

**Context:** Lists/rankings need a feed event per create, a transactional reorder under a `unique(ranking_id, position)` constraint, a "Make My Version" clone with attribution + tombstone, four scoped hub tabs, and server-derived save attribution — all provable in SQL without a served function (the edge layer is only boot-tested + manual-e2e).

**Decision:** Put the invariant-bearing logic in the database. (1) `sync_ranking_activity` trigger keeps exactly one `created_list` `activity_events` row per ranking (parallels the Phase-3 `sync_rating_activity`), so the feed event + visibility hold regardless of which path writes the ranking — and the seed's manual `created_list` inserts were removed (the trigger owns them). (2) `reorder_ranking(p_viewer, p_ranking_id, p_item_ids[])` does an ownership + permutation check then a two-phase `+1000000` offset → renumber `1..n`; the offset band never overlaps the final range, so the non-deferrable unique constraint sees no transient collision — atomic with no constraint change. (3) `make_my_version()` clones under the viewer (can_view-gated) and `list_save_source()` derives save-from-list attribution (creator + the list's `created_list` event, or NULLs when not viewable). The `rankings`/`engagement` edge runtimes are thin wrappers that `rpc` these functions.

**Alternatives considered:**
- **Handler-written activity event / clone / attribution** — would not be provable by SQL alone (the runtime is tsc-excluded Deno with no unit harness), and the attribution version regressed into trusting the client (see below).
- **Deferrable `unique(ranking_id, position)` constraint for reorder** — works but alters an existing constraint; the offset trick needs no schema change.
- **Drag-reorder library on mobile** — deferred; chose up/down move controls (no native dep, RNTL-testable) per the locked scope decision.

**Consequences:** H1/H2/H4/H5 + the save-attribution path are all proven by `test-lists-rls` / `test-lists-reorder` psql gates; the edge functions stay thin. The `make_my_version`/`list_save_source` functions are SECURITY DEFINER (run regardless of caller RLS) — Phase 11's RLS audit should include them.

### 2026-05-30 — Phase 7: `rankings`/`ranking_items` RLS rewritten to `can_view`

**Context:** Baseline `0014` left `rankings`/`ranking_items` SELECT as **public-or-owner only**, so `friends`-visibility lists were unreadable by accepted friends via RLS — a latent gap exposed once the Lists Hub / List Detail / search-lists read paths went live.

**Decision:** Rewrite both SELECT policies to `can_view(auth.uid(), user_id, visibility)` (mirrors the Phase-4 rewrite of `ratings`/`activity_events`), gated by a dedicated `test-lists-rls` regression (a non-friend gets 0 rows for a friends/private list AND its items; a friend sees friends lists; the owner sees own private). This is the phase's headline privacy change.

**Alternatives considered:** Leave RLS public-or-owner and rely only on the edge function's `can_view_target` check — rejected; the project mandates RLS as the server-side safety net (M2), and search/feed/profile read `rankings` directly.

**Consequences:** Friends lists are now correctly visible to friends and hidden from non-friends at the DB layer. List Detail's like + comment thread hang off the list's `created_list` activity event (a new `RankingDetail.activityEventId` field) so they reuse the Phase-5 post/engagement machinery unchanged.

### 2026-05-30 — Phase 7: Map = `react-native-maps` (full native), pulling forward a dev build

**Context:** H8/H9 need a List·Map surface with real pins. The app boots in Expo Go today; EAS dev builds aren't set up until Phase 12.

**Decision:** Use full `react-native-maps@1.20.1` (Apple Maps on iOS, no key), isolated in one `ListMap` component and RNTL-mocked (`jest.setup`). The Map surface requires an **EAS development build** — the app no longer boots in Expo Go for that screen — so a new blocker **B-eas-dev-build** is recorded and `M-map-device` is a manual, device-only check. No `app.json` plugin/permission change was needed (Apple Maps autolinks for pins-only).

**Alternatives considered:** A lightweight Expo-Go-compatible map (WebView/Leaflet or static tiles) — keeps Expo Go working but lower fidelity; the user chose full native at scope time. A functional-minimal stub (toggle + gating only) — defers true pins.

**Consequences:** The List·Map enablement gating (≥2 geo items) + pin routing are RNTL-tested with the module mocked; the live map is verified only on a dev build. Phase 12's EAS work is partially pulled forward (the minimum to make `react-native-maps` resolve).

### 2026-05-28 — Defer Sentry + PostHog SDK install to Phase 12

**Context:** Original project SPEC put Sentry (crash reporting) and PostHog (product analytics) SDK install + init + a synthetic smoke check in Phase 1 (acceptance items P1z, P1aa, P1ab, P1ac, plus project item O1). With zero users in Phases 1–11, neither SDK is exercised by real events; standing them up early requires creating third-party accounts and populating live credentials that won't be used until pre-beta.

**Decision:** Move Sentry + PostHog SDK install + init + smoke check entirely to **Phase 12 (beta polish + TestFlight)**, when crash reporting and product analytics first matter. Drop Phase-1 acceptance items P1z / P1aa / P1ab / P1ac (Phase 1 acceptance total: 29 → 25). Reassign project item O1 to Phase 12.

**Alternatives considered:**
- **Keep SDK init in Phase 1 with placeholder/stub credentials** — leaves dormant unwired code in tree; smoke check still can't pass without real Sentry/PostHog projects.
- **Keep SDK init, mark P1ab/P1ac as deferred manual checks** — softer but leaves a misleading gate in ACCEPTANCE.
- **Keep as locked at scope-time, complete after user creates the third-party accounts** — pushed Phase 1 completion onto external account creation that delivers no Phase 1–11 value.

**Consequences:** Phases 3 / 5 / 7 / 8 emit PostHog event names from feature code via a no-op stub captor; the stub is replaced with the real PostHog client when Phase 12 lands the SDK. Sentry breadcrumbs go through `console.error` until Phase 12. Phase 12 inherits both the SDK install/init responsibility and the full event-emission sanity sweep against O1–O4.

### 2026-05-28 — Expo SDK 51 → 54 bumped during /handoff

**Context:** Phase 1 originally pinned Expo SDK 51 (conservative pick at scope time). User's Expo Go app on phone is SDK 54 (current stable as of May 2026); Expo Go iOS does not support older SDKs, so the manual P1g check could not be satisfied via phone. The alternative was the iOS simulator (which can use a sideloaded older Expo Go), but the user wanted the phone-Expo-Go workflow for ongoing dev.

**Decision:** Bump Expo to SDK 54 during the `/handoff` iteration (deliberate relaxation of the "do not modify application code" `/handoff` rule, with explicit user approval). Bumped expo to ~54.0.34, react to 19.1.0, react-native to 0.81.5, expo-router to ~6.0.23, all `expo-*` packages via `expo install --fix`. Dev deps bumped: `@types/react` 19.1.x, `typescript` 5.9.3, `jest-expo` 54.x, `react-test-renderer` 19, `@testing-library/react-native` 13. Added `@expo/metro-runtime` ~6.1.2 (required by expo-router 6).

**Alternatives considered:**
- **Use iOS simulator only** — works without code change but pushes the user away from the phone-Expo-Go workflow they prefer for ongoing dev.
- **Abort handoff, do the SDK bump in a fresh `/loop /goal` turn, then re-handoff** — procedurally cleaner but heavier; user was in flow.
- **Use a custom dev client + EAS Build** — heavyweight; appropriate for Phase 12, not Phase 1.

**Consequences:** Phase 1 ships on Expo SDK 54 / RN 0.81.5 / React 19 / expo-router 6 — current stable, which is what the project SPEC's "latest stable Expo SDK at scope time" guidance actually wanted. The locked tab-shell render test (P1f) still passes. Future phases inherit the React 19 + RN 0.81 baseline. Expo Go on phone is the supported dev workflow. The "no app code in /handoff" rule was relaxed for this single targeted version bump; precedent recorded so future handoffs don't treat this as a free pass.

### 2026-05-28 — `packages/*/src/**` uses extensionless relative imports (Bundler resolution)

**Context:** Initial Phase 1 source used NodeNext-style `.js` extensions on relative imports inside `packages/types`, `packages/ui`, `packages/validators` (e.g. `import { tokens } from './tokens.js'`). TypeScript's `moduleResolution: "Bundler"` (our chosen mode) accepts both extensionless and `.js`-suffixed imports. Jest worked via a `moduleNameMapper` that stripped `.js` → `.ts`. Metro (used by Expo at runtime) does NOT strip `.js` and bundled with `Unable to resolve "./tokens.js" from "packages/ui/src/index.ts"` once apps/mobile imported a workspace package.

**Decision:** Use **extensionless relative imports** across all `packages/*/src/**` (e.g. `import { tokens } from './tokens'`). With `moduleResolution: "Bundler"`, this is the portable form that works under tsc, Vitest, Jest, and Metro without any resolver shims.

**Alternatives considered:**
- **Configure Metro to strip `.js` extensions** — possible via a custom resolver but adds long-term maintenance.
- **Switch `moduleResolution` to `NodeNext`** — would require keeping `.js` extensions and break Metro entirely.
- **Build packages to `dist/` and point exports there** — adds a build step to the inner loop; slower dev.

**Consequences:** All shared packages consume each other (and are consumed by apps/mobile + supabase/functions) via extensionless imports. The Jest `moduleNameMapper` rule that strips `.js` is preserved as defensive (currently no-op) in case a future NodeNext-style file lands. Workspace consumers must follow the same convention.

### 2026-05-29 — Media delivery authorization centralized in one `media_visible_to()` predicate

**Context:** Phase 2 must enforce per-asset visibility (E4/E6): public-approved assets are CDN-served, friends-only/private assets only via short-lived signed URLs to authorized viewers. Re-implementing "can this viewer see this media?" in each endpoint (GET /media/:id, feed, profile, search in later phases) would drift and risk privacy leaks — the project's headline risk.

**Decision:** One Postgres function `media_visible_to(viewer uuid, media_asset_id uuid) returns boolean` (`SECURITY DEFINER SET search_path = public`) is the single authorization predicate. It returns true for the owner; else evaluates each attachment's effective visibility/owner (rating→ratings, ranking→rankings, ranking_item→parent ranking, profile/item/comment→public) and requires, for non-owners, `moderation_status not in ('rejected','flagged')` **and** (public+approved, or friends with an accepted `friendships` row, or private+owner). Both the SQL proof (`test-media-rls.sql`) and the edge function (`GET /media/:id` via RPC) call it. Public-destined assets auto-approve on `/media/complete` (MVP pass-through); admin flag/reject lands in Phase 11 and takes effect through this one predicate.

**Alternatives considered:**
- **Per-endpoint visibility checks in TypeScript** — fastest to write but guarantees drift across feed/search/profile/media; rejected (privacy is the headline risk).
- **RLS-only on media tables** — RLS can't easily express "viewer can see the *target object* this media is attached to" across polymorphic targets + the friend graph; and signed-URL minting needs the service role (which bypasses RLS) anyway.
- **Gate moderation only on the public branch** — was the initial implementation; the `/handoff` diff-reviewer caught that it left flagged/rejected assets visible to friends on friends/private targets, contradicting the SPEC. Fixed to gate all non-owner branches.

**Consequences:** Every later media read path (feed cards, profile avatars, search previews) routes authorization through this predicate; Phase 11's admin-hide is a `moderation_status` update with no delivery-code change. The predicate is `SECURITY DEFINER`, so future edits must keep `search_path` pinned and avoid leaking rows. RLS on `media_assets`/`media_attachments` stays owner-only as defense-in-depth; delivery is the edge function's job.

### 2026-05-29 — Media pipeline shape: sync processing, isomorphic `@legible/media`, edge fn split into tsc-checked vs Deno-glue

**Context:** EXIF stripping + rendition generation must be reliable and *testable*, and the edge function must typecheck under the repo's `tsc -p functions/tsconfig.json` gate — but it also needs Deno-only modules (`npm:@supabase/supabase-js`, an image library, `Deno.serve`) that tsc cannot resolve. The automated gate must stay deterministic without a live storage server (scope decision: live round-trip is the manual `M-media-e2e`).

**Decision:** (1) Process **synchronously** inside `POST /media/complete` (strip EXIF + generate thumb/feed/detail renditions before responding; `exif_stripped` is the readiness flag) — adequate at MVP volume. (2) Put all pure, runtime-agnostic logic (MIME/size validation, unpredictable key gen, EXIF byte-stripping, rendition sizing, role limits) in a new isomorphic **`@legible/media`** package, Vitest-tested, imported by both Node and the Deno edge runtime. (3) Split the edge function: `handlers.ts` + `types.ts` (pure logic + port interfaces, using the `@legible` packages and Web `Request`/`Response`) are **tsc-checked** (proves P2s); `index.ts`/`runtime.ts`/`image.ts` (Deno + supabase-js + ImageScript) are listed in the tsconfig `exclude` and exercised only by `M-media-e2e`. The EXIF strip is byte-segment surgery (no image lib), tested against a hand-constructed genuine-Exif+GPS JPEG so the headline guarantee is deterministic.

**Alternatives considered:**
- **On-the-fly Supabase image transforms** — fewer stored objects but a weaker EXIF-strip guarantee and worse local-test parity; rejected at scope.
- **Async/queue processing** — unnecessary at <1k ratings/day; documented as the move-to-async trigger if `/media/complete` p95 climbs.
- **Typecheck the whole edge function** — impossible while importing `npm:`/`https:` Deno specifiers; would force abandoning the `tsc` gate for edge functions.

**Consequences:** The deterministic gate (Vitest + psql + tsc) proves the security-critical behaviors without Docker-served functions; the live HTTP/storage round-trip is the manual `M-media-e2e` check, which additionally needs a Deno module-resolution step for the `@legible/*` extensionless imports under `supabase functions serve` (tracked as B-storage-parity). The `ImageProcessor` interface lets the pure code stay isomorphic while the concrete decoder is swappable (ImageScript chosen; HEIC handled by client transcode pre-upload, B-heic-decode). Later edge functions should follow the same tsc-checked-core / Deno-glue-excluded split.

### 2026-05-29 — Rating write path owned by Postgres triggers (stats + activity_events)

**Context:** A new rating must, synchronously (§5 data flow): write exactly one `activity_events` row (verb `rated`/`reviewed`, visibility mirroring the rating), recompute `item_stats` + `user_stats`, and survive re-rating (unique `(user_id, item_id)` upsert — count must not double, avg must recompute) and deletion (event removed, stats decremented). This logic could live in the `ratings` edge-function handler or in the database.

**Decision:** Own it in the **database** via migration `0019`: `recompute_item_stats(item_id)` and `recompute_user_stats(user_id)` (both `SECURITY DEFINER`, aggregate-from-rows upserts — never incremental deltas) plus a `sync_rating_activity()` trigger fired `AFTER INSERT OR UPDATE OR DELETE ON ratings FOR EACH ROW`. The `ratings` handler does only the upsert, the ownership-checked 0–6 gallery-photo attach, the tag apply, and the `rating_created` analytics emit — it never touches `activity_events` or the stats tables.

**Alternatives considered:**
- **Handler-side writes in one transaction** — keeps logic in TypeScript but (a) re-derives the invariant per write path (seed inserts, future admin tools, backfills would each need it), and (b) can't be proven without serving the function, defeating the deterministic SQL gate.
- **Incremental counter deltas in the trigger** — cheaper but fragile under re-rate/concurrent writes; aggregate-from-rows is correct-by-construction and bounded at MVP volume.

**Consequences:** The exactly-one-event, re-rate-idempotent, delete-cleanup, and stats invariants are guaranteed regardless of who writes a rating, and are proven by `test-ratings-rls.sql` alone (no served function). The seed's existing ratings now flow through the trigger (it inserts no `activity_events` and only zeroed stats via `on conflict do nothing`, so no duplication; `db-assert-seed` counts those tables only informationally). Move-to-async/queue is the documented escape hatch if synchronous recompute cost climbs (RISKS). Phase 9's accolade XP recalc will hook the same rating events.

### 2026-05-29 — External providers + analytics as isomorphic packages; minimal search seam for Phase 6

**Context:** Phase 3 must populate items from four external providers (TMDB / Google Books / Google Places / Spotify — D2) and emit the `rating_created` PostHog event (O3) — but providers need API keys/billing/OAuth (no good fit for the automated gate) and the real PostHog SDK is deferred to Phase 12. Phase 3 also needs item search for the `+` flow, while the full five-tab Search is Phase 6.

**Decision:** (1) Put provider **normalization** (payload → `NormalizedItem` with stable `(source, sourceId)`) in a pure, network-free `@legible/providers` package, fixture-tested; the live HTTP fetch + Spotify client-credentials + per-invocation Google Places cap live in the `tsc`-excluded `items/runtime.ts`, exercised only by the manual `M-provider-import`. SSRF is closed by a provider **enum allowlist** + fixed allowlisted base URLs + a provider/category compatibility guard (never a caller-supplied URL). (2) Emit `rating_created` through a tiny `@legible/analytics` stub captor (`emitRatingCreated` + `noopCaptor`); Phase 12 swaps the real PostHog client behind the same `Captor` interface. (3) Ship only `GET /items/search?q=` (title/subtitle trigram) under the `items` function; **Phase 6 owns the canonical `/search`** (five tabs, tsvector relevance, typo tolerance, non-blocking external fallback, visibility scoping).

**Alternatives considered:**
- **Live provider calls in the automated gate** — needs keys/billing in CI and couples the gate to provider uptime/ToS; rejected (fixtures + manual live check instead).
- **Emit nothing until Phase 12** — breaks the roadmap's emit-as-you-go plan and leaves Phase 12 to retrofit call sites.
- **Build the full `/search` now** — duplicates Phase 6 and pulls visibility-scoped multi-entity search forward prematurely.

**Consequences:** The automated gate is deterministic and key-free; D2's live confidence rides on `M-provider-import`. The `rating_created` event name + property set are locked now for the Phase 12 sanity sweep. Phase 6 **extends** item search rather than replacing a route. Edge ports consume the Zod-`z.infer` input shape (explicit `| undefined` optionals in `items/types.ts`) rather than the `exactOptionalPropertyTypes` hand DTOs — see KNOWN_GOTCHAS.

### 2026-05-29 — Friend-aware visibility via `can_view`/`are_friends` + RLS rewrite; profile rows created server-side (no `auth.users` trigger)

**Context:** Phase 4 introduces the friend graph, so the Phase-1 baseline RLS (public-or-owner only) must finally let accepted friends see `friends`-only content (unblocking Phase 5's feed privacy F2/F6) and must exclude blocked users from every read path. Separately, a new account needs a `profiles` row; the canonical Supabase pattern is a `handle_new_user` trigger on `auth.users`.

**Decision:** (1) Add `are_friends(a,b)` + `can_view(viewer, owner_id, vis)` (`STABLE SECURITY DEFINER SET search_path = public`, mirroring Phase-2 `media_visible_to`); `can_view` returns true for the owner, **false if a block exists in either direction** (checked before public/friends/private), else public→true / friends→`are_friends` / private→false. Rewrite the friends-sensitive SELECT policies on `ratings` + `activity_events` (`*_select_public_or_owner` → `*_select_visible` using `can_view`). (2) **Do NOT add a `handle_new_user` trigger** — create the `profiles` row server-side in `PATCH /me/profile` (upsert by `auth.uid()`) on first completion. `account_created` fires client-side on signup (Apple gated on "no profile yet" so returning users don't re-fire); `profile_completed` fires server-side on first creation.

**Alternatives considered:**
- **`handle_new_user` trigger (canonical Supabase pattern)** — auto-inserts a profile on every `auth.users` insert, which **collides with `seed.sql` and the Phase 2/3 RLS test scripts** that `insert into profiles` directly (duplicate-PK → breaks `db:reset` + `test:ratings-rls`/`test:media-rls`, which are out of Phase-4 scope to edit). Rejected.
- **Per-read visibility checks in edge functions instead of RLS** — drifts across feed/search/profile; rejected (privacy is the headline risk), same rationale as the Phase-2 `media_visible_to` decision.
- **Defer the RLS rewrite to Phase 11's audit** — would force Phase 5 to introduce friend-aware visibility from scratch; rejected.

**Consequences:** Phase 5's feed, Phase 6's search, and Phase 8's profile route friend/block visibility through this one predicate; Phase 11's RLS-regression CI gate guards it. Verified backward-compatible — the Phase-3 P3n stranger result still holds, and `test-social-rls` proves the friend/non-friend/owner/**blocked-viewer-via-authenticated-RLS** matrix. The server-side-profile-creation choice means there's a brief window (signed-in, no profile) handled by the `(auth)/username` gate; a returning user who abandoned onboarding could re-emit `account_created` (rare, accepted while the captor is a Phase-12 no-op).

### 2026-05-29 — Block/mute as dedicated directional tables; friendship race-collapse + block-cleanup enforced by DB triggers

**Context:** Block must hide content + remove edges + prevent re-friending (C4); mute is a one-way feed/suggestion filter with no edge change and no notification (C4); and simultaneous/crossed friend requests must collapse to one row (the "Friend acceptance race" RISK). The existing `friendships.unique(requester_id, addressee_id)` does not stop a crossed `A→B`+`B→A` duplicate, and the existing `friendships.status='blocked'` conflates block with the friendship row.

**Decision:** Dedicated **directional `blocks` + `mutes` tables** (not overloading `friendships`). Enforce the invariants in the DB (the Phase-3 trigger philosophy): a `least/greatest` **canonical-pair unique index** on `friendships` (crossed/concurrent request → unique_violation → handler treats as "already exists"); `enforce_block_cleanup` (`after insert on blocks`) deletes friendship+follow rows both ways; `reject_{friendship,follow}_when_blocked` (`before insert`) prevent new edges while a block stands. Mute is a plain row consulted only by `friend_suggestions` (and Phase 5's feed) — never notified, never edge-changing.

**Alternatives considered:**
- **Reuse `friendships.status='blocked'` for block** — symmetric row, awkward when no prior friendship exists, and entangles block with the friend lifecycle; rejected.
- **Handler-only enforcement** — re-derives the invariant per call site and can't be proven without serving the function; rejected for the same reason as the Phase-3 rating write-path triggers.
- **Block does NOT remove edges (defer cleanup to Phase 11)** — leaves a blocked user as a "friend" in the graph; rejected.

**Consequences:** Block edge-cleanup, block-prevents-edge, and race-collapse are guaranteed regardless of caller and proven by `test-social-rls` alone. `friend_suggestions` (FoF + followed-by-friends, mutual-count ranked, with a popular/recently-active cold-start fallback) excludes self/connected/pending/blocked/muted. The `social` edge function's blocked-pair friend-request currently returns a silent no-op rather than 409 (documented LOW follow-up; the trigger still blocks the edge).

### 2026-05-29 — Mobile auth architecture + RNTL testability seams (first user-facing surface)

**Context:** Phase 4 is the first phase with mobile UI. It must be verifiable by the repo's jest-expo + RNTL gate (`pnpm --filter mobile run test`) without a live Supabase/Apple backend, under strict TS + Expo Router `typedRoutes: true`.

**Decision:** Extract the verifiable logic into pure/injected seams so RNTL never needs the real backend: a pure `authGate`/`routeForGate` (the routing decision — unit-tested), a `signInWithApple(auth, requestCredential)` wrapper decoupled from both `expo-apple-authentication` and the concrete client (unit-tested with fakes), `SessionProvider`/`useSession` over `onAuthStateChange` (mocked in screen tests), and a `toHref()` single controlled cast in `src/routes.ts` to bridge Expo's stale generated typed-routes. Screen tests mock the api/`useSession`/`useAuth` modules + wrap in a `QueryClient`; `ConfirmDialog` early-returns null when hidden so it is deterministically testable. Add `--forceExit` to the mobile `test` script (React Query's gc-timer is a benign open handle).

**Alternatives considered:**
- **Test screens against a real/served backend** — non-deterministic, needs Docker/Apple in CI; rejected.
- **Hand-maintain `.expo/types/router.d.ts` for new routes** — brittle, fights a generated/gitignored file; the `toHref` bridge confines the cast to one place.
- **No `--forceExit`, clean every open handle in teardown** — possible but fragile across the React Query cache + native-module mocks; `--forceExit` fires only after all tests finish, so results are unaffected.

**Consequences:** P4o/P4b/P4d/P4p/P4q/P4r are proven by RNTL with mocked clients; live device SIWA + end-to-end are the manual checks `M-siwa-device`/`M-auth-e2e`/`M-block-mute-e2e` (gated on an Apple Developer account). Future mobile phases (Phase 5 feed UI onward) should follow the same pure-logic-seam + mocked-module RNTL pattern and route navigation through `toHref`.

### 2026-05-29 — Feed reads are SECURITY DEFINER SQL functions (MVP pull model); likes/comments are post-centric

**Context:** Phase 5 needed Friends/Following/FYP + post detail to enforce privacy server-side (headline RISK) and feel like one round trip (N+1 RISK), provably, without a served runtime in the automated gate.

**Decision:** All feed/post reads are SECURITY DEFINER SQL functions (`feed_friends`/`feed_following`/`feed_fyp`/`post_core`/`post_liked_by`/`post_friend_ratings`/`post_comments`, migration `0025`) computing counts + viewerState inline and delegating every visibility check to Phase-4 `can_view` (+ a new `can_view_target` for polymorphic comment/reaction targets). The `feed`/`engagement` edge `runtime.ts` only rpc-call these and hydrate profiles/payloads/media (the `social` "SQL returns ids, runtime hydrates" pattern). Likes/comments are **post-centric** (target the `activity_event`) so counts/viewerState are uniform across card types and the G4 notification points at the post; comment hearts target the `comment`; saves target `item`/`ranking` (G5). MVP uses the §11 **pull model** — no `feed_entries` fan-out, no persisted impressions table.

**Alternatives considered:** assemble the feed in the edge function with client joins (N+1, untestable without serving); fan-out now (premature for a 100-user beta). Rejected.

**Consequences:** privacy/scoping/pagination/idempotency/notifications are provable by `test:feed-rls`/`test:fyp` (psql) with no served function; the `runtime.ts` glue is exercised only by manual `M-feed-e2e`. Phases 7/9/10 read these functions without re-deriving visibility.

### 2026-05-29 — FYP: all seven §11 terms in SQL behind a feature flag; single scored window in MVP; interaction-RLS gaps closed

**Context:** F4 requires FYP scored by the §11 formula + explainable per card; RISKS wants FYP flag-gated; F7 wants stable cursor pagination.

**Decision:** `feed_fyp` computes all seven terms (interest_match, engagement_velocity, taste_similarity = shared-item rating overlap, recency, diversity_bonus, − seen_penalty [prior-interaction proxy, no impressions table], − blocked_author_penalty) over a 30-day public window + returns the per-term breakdown for the dev explainer; gated by a `feature_flags.fyp_ranking` row (psql-testable, recency fallback when off). **FYP is a single scored page in MVP** — the handler returns no `nextCursor` for FYP because a `(created_at, id)` keyset cannot paginate a score-ordered set; Friends/Following keep the keyset. Also closed two baseline interaction-RLS gaps: `reactions` had **no RLS at all** (`0014` created the table but never enabled it) and `comments` was world-readable → both rewritten to `can_view_target`; `saves` SELECT stays owner-only. Engagement notifications are DB-trigger-created, exactly-once, none-for-self.

**Alternatives considered:** a numeric score cursor for FYP (premature for a capped window); ML ranking (explicit non-goal). Rejected.

**Consequences:** explainable-FYP intent holds; F7 holds per-tab. **Follow-up (`B-save-attribution-server-derive`):** `engagement` `createSave` currently trusts the client's `source_user_id` (only the viewability of `source_activity_id` is enforced) — it must instead **derive** `source_user_id` server-side from the activity's actor (RISKS-invariant gap; integrity of the O4 attribution, not a leak). Fix in a fast-follow / the Phase 11 RLS-safety audit.

### 2026-05-29 — Edge functions consume shared packages via vendored `_shared` + Deno import map (resolves B-edge-fn-bundling / B-storage-parity)

**Context:** The Supabase edge-runtime container bind-mounts **only** `supabase/functions`, but every function imported `@legible/*` through a `deno.json` import map pointing at `../../packages/*/src` — outside the mount. So every *served* Deno worker 503'd on boot with `Module not found` / `InvalidWorkerCreation`. This was latent through Phases 1–5 because the automated gates (tsc + vitest + psql) never boot a worker and the live `M-*-e2e` checks were all left open; the KNOWN_GOTCHAS "tsc-Bundler vs Deno serve" note (`B-storage-parity`) had flagged it unresolved. It surfaced when the mobile app first called a served function on a device (the onboarding 503).

**Decision:** Vendor the shared package source the functions import into `supabase/functions/_shared/<pkg>/` (committed) and re-point the `deno.json` import map `@legible/*` entries at those in-mount copies (+ `zod` → `npm:zod@3.23.8`, the only external runtime dep). `supabase/scripts/vendor-shared.mjs` regenerates `_shared` from `packages/*/src` **and rewrites extensionless relative imports to `.ts`** (Deno's boot graph requires explicit extensions; the source packages use extensionless imports per the earlier Bundler-resolution decision). `check:vendor-sync` is the drift guard (in VERIFY). The 7 function `handlers.ts` got the same `.ts` treatment on their `import type … from './types'` (the last extensionless intra-function imports). `_shared` is excluded from `functions/tsconfig.json` (already typechecked at its source package; its `.ts`-ext imports would trip tsc) and `.prettierignore`'d. A `test:functions-boot` gate proves every deployable function boots (`supabase functions serve --no-verify-jwt` + a positive per-function `serving the request` log line).

**Alternatives considered:**
- **esbuild/deno bundle per function** — single source of truth (no duplicated `src`), but adds a build toolchain + bundle-freshness concern; vendoring is the canonical Supabase monorepo pattern with no new tooling.
- **Deno `sloppy-imports` (unstable)** for the extensionless imports — masks the issue, is inconsistent with the functions' own `index.ts`/`runtime.ts` (which already use `.ts`), and is an unstable feature; explicit `.ts` is the project-consistent, hosted-deploy-safe choice.
- **Mount the repo root into the edge runtime** — `supabase start` exposes no supported extra-mount config; a host symlink can't escape the bind mount.

**Consequences:** Every edge function now boots locally and (by the same mechanism) should boot under hosted deploy. `_shared` is generated + committed; contributors run `vendor:shared` after changing a vendored package, guarded by `check:vendor-sync` (no pre-serve/git hook yet — documented follow-up). The `zod` import-map pin must track `packages/validators`. The boot gate needs the local stack up (`M-supabase-services-up`). Any future shared package a function imports must be added to the vendor list + import map. This resolves `B-storage-parity` and unblocks the live `M-auth-e2e` / `M-feed-e2e` / `M-media-e2e` checks across all phases. The boot proof must be *positive* (a `serving the request` line), not merely absence-of-error — an absence-of-error check false-passed `_smoke` (an underscore-ignored stub the runtime never serves).

### 2026-05-29 — Search relevance: generated `tsvector` + `word_similarity`; per-entity SECURITY DEFINER functions; non-blocking external 2nd pass

**Context:** Phase 6 needed the full five-tab Search (Top/People/Lists/Titles/Places) with relevance ordering, typo tolerance within edit distance ≤ 2, a non-blocking external fallback, and server-side visibility scoping — over the existing Postgres (no managed search engine in MVP).

**Decision:**
- **Relevance backend** = stored generated `tsvector` columns (`to_tsvector('simple', …)`) + GIN on items/rankings/profiles, ranked by `ts_rank_cd` blended with trigram **`word_similarity(q, doc)`** (function form, threshold 0.4). The existing `pg_trgm` GIN indexes stay for the fuzzy path. `'simple'` config (no stemming) keeps relevance deterministic; typo tolerance is the trigram path, not the stemmer.
- **Four per-entity SECURITY DEFINER STABLE functions** `search_people/lists/titles/places(viewer,q,lim)` (the Phase-5 `feed_*` pattern, pinned `search_path`). **Top is aggregated in the edge runtime** (`Promise.all`, caps People 5 / Lists 3 / Titles 3), not a 5th SQL function.
- **External fallback** = a `?external=1` non-blocking second pass on the same `search` function; the first pass returns `{ results, sparse }` and never awaits a provider; provider search-by-query normalizers reuse the Phase-3 by-id normalizers; the pass degrades to `[]` without keys.
- **`search_executed`** emitted **server-side** with `{ tab, queryLength, resultCount }` — never the raw query text (PII).
- **Tap targets:** People → a new minimal `app/profiles/[username]` (rich identity surface = Phase 8); Lists → the `/lists` hub (Phase-7 list-detail stub); Title/Place → the Phase-5 rate flow pre-filled; external_item → import (Phase 3) → rate.

**Alternatives considered:**
- **`similarity()` / the `%` operator instead of `word_similarity`** — `similarity(title, q)` collapses for a single-word query against a multi-word title (the whole title dilutes the score); `word_similarity` scores against the best-matching word. `%` also depends on the session `pg_trgm.similarity_threshold` GUC (non-deterministic for the psql tests); the function form pins 0.4.
- **1-arg `to_tsvector(text)`** — STABLE, illegal in a GENERATED column; the explicit-config 2-arg form is IMMUTABLE.
- **A managed search engine (Meilisearch / Typesense)** — deferred post-MVP per SPEC; Postgres FTS + trigram is enough at 100-user scale.
- **A 5th `search_top` SQL union** — heterogeneous row shapes are awkward to return; the runtime `Promise.all` is simpler + cap-controlled.
- **Inline (blocking) external search in `/search`** — would blow the N4 p95 budget and violate I4's non-blocking requirement.

**Consequences:** The ts path is GIN-index-backed; the `word_similarity` refinement is a seq filter over the small candidate set (fine at MVP; the EXPLAIN budget gate is Phase 12). The four SQL functions + the runtime aggregation are the seam Phases 7/8 read. Provider keys stay server-side; the external pass is best-effort. A minimal other-user profile screen now exists (Phase 8 layers identity on top). The live external search + the live five-tab e2e are manual checks. The relevance psql test must use unique tokens (see KNOWN_GOTCHAS) because `search_*` scans the whole table.
