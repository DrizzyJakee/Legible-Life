# RISKS: phase-8-profile-identity

## Risks

- **Empty profile (zero ratings) looks broken.** A brand-new user — and the
  whole cohort at cold start — has no Top 5s, no taste tags, no Top Genres, no
  lists, no activity, no accolades. — likelihood: high — impact: med —
  **mitigation:** B5 is a first-class acceptance item (P8r): every section
  collapses or renders a deliberate empty state; an RNTL test asserts an empty
  other-user profile renders with no crash and no error. The Top 5 fallback and
  Top Genres both define explicit empty cases (no chips / empty cards), never a
  thrown error.

- **Profile read leaks `private` / `friends`-only content.** The rich read pulls
  another user's ratings (Top 5 fallback), activity, and lists — exactly the
  surfaces the project's headline privacy risk covers. — likelihood: med —
  impact: high — **mitigation:** every embedded list is filtered by
  `can_view(caller, owner, visibility)` server-side (reusing the Phase-4/5/7
  predicate); `test:profile-rls` proves a non-friend never receives friends-only
  ratings/lists in Top 5s / activity / lists and never receives private content;
  the gate blocks handoff.

- **Top Genres jitter / non-determinism (J5).** Percentages that wiggle between
  renders read as buggy and undermine the "identity" feel. — likelihood: med —
  impact: med — **mitigation:** the algorithm is a pure function of the user's
  rating data with a fixed tie-break (weight desc → name asc → id), documented in
  SPEC §Top Genres; `test:profile-genres` runs the same read twice and asserts
  byte-identical chips + percentages.

- **Agentic build drifts on locked surfaces.** The profile tab set (Top 5s /
  Lists / Activity / Accolades), the five Top 5 categories, and the Date Spots
  blend are locked and easy to "improve." — likelihood: med — impact: med —
  **mitigation:** tab order and the five-card set are explicit acceptance items
  (P8k, P8l) with RNTL assertions; scope decisions are recorded in SPEC §Scope
  decisions locked.

- **Phase 8 / Phase 9 accolade boundary blur.** It is tempting to build the
  total-earned counter, percentile stats, or detail screen now. — likelihood:
  med — impact: med — **mitigation:** scope decision 2 + P8p restrict Phase 8 to
  a read-only grid of existing `user_accolades`; the engine, percentiles
  (K5/K6), and detail (K4) are Phase 9 non-goals, called out in SPEC §Non-goals.

## Edge cases

- A user **curates** a Top 5 item they have not rated, or curates an item whose
  category doesn't match the surface (e.g. a `movie` in `restaurants`) — the
  write must validate surface membership (Date Spots accepts both `bar` and
  `restaurant`) and reject mismatches.
- A surface is **partially** curated (2 of 5) — the card shows the 2 curated, not
  a mix of curated + fallback (curated wins wholesale per surface).
- A curated Top 5 **item is deleted** — the FK cascade drops the row; the card
  re-collapses to the remaining curated rows (or fallback when none remain).
- The Date Spots **blend** double-counts a restaurant that also appears in the
  Restaurants card — intended (scope decision 4), but the fallback must not emit
  the same item twice within the Date Spots card itself.
- A user has **exactly 2** tagged ratings (below the `< 3` threshold) → category
  fallback; at the boundary the switch must be deterministic.
- All of a user's tags tie on weight → ordering falls through to name then id;
  the chip set must be stable.
- An **empty taste-tag** update (`tags: []`) is valid (clears tags); a set
  containing one non-suggested tag rejects the **whole** update atomically.
- A viewer who has **blocked** / is blocked by the profile owner — the read must
  respect the existing block semantics (no content surfaced).

## Security concerns

- **Authorization on writes.** `PATCH /me/top5` and `PATCH /me/taste-tags` mutate
  only the **caller's** rows — never accept a target user id from the client;
  derive owner from the auth token. `test:profile-rls` proves non-owner writes
  are rejected.
- **Input validation.** Taste tags must be members of `SUGGESTED_TASTE_TAGS`
  (reject arbitrary strings — prevents stored junk / injection into chip
  rendering); Top 5 `itemIds` capped at 5, de-duplicated, existence-checked.
- **No PII in analytics.** `profile_viewed` carries only `{ isOwnProfile }` — no
  username, no viewed user id, no profile content.
- **RLS as the safety net.** The new taste-tags column / `profile_top_items`
  table get RLS consistent with the rest of the schema (owner-writable;
  read-exposure only through the visibility-scoped edge read), so a direct
  PostgREST hit cannot bypass the edge checks.

## Performance concerns

- **First-paint N+1.** The rich `ProfileView` aggregates header + stats + 5 Top 5
  surfaces + Top Genres + featured lists + an activity page in one read — a naive
  implementation fans out into many queries. **Mitigation:** PLAN composes the
  derivations into a small number of set-based queries / `SECURITY DEFINER`
  functions; `GET /profiles/:username` has a project p95 SLO of < 700 ms (N7,
  budgeted in Phase 12) so the read must stay tight.
- **Top Genres / Top 5 fallback scans the user's ratings** — bounded by a single
  user's rating volume (MVP < 1k ratings/user) and served by existing rating
  indexes; acceptable at MVP scale.

## Operational concerns

- **Additive migration only** — no shape change to existing rows; reversible by
  dropping the new column/table/functions. No backfill required (uncurated Top 5s
  fall back automatically; absent taste tags default to empty).
- **Observability blind spot until Phase 12** — `profile_viewed` flows through
  the stub captor (structured log), not a live PostHog client, until the SDK
  lands in Phase 12; the emit helper is spy-tested here so the wiring is correct
  when the real client arrives.
- **Seed dependency for the live demo** — `M-profile-e2e` and the empty-state
  demo both need seed data (≥ 1 profile with curated Top 5s + taste tags +
  `rating_tags`, and ≥ 1 untouched profile); the seed addition is in the Allowed
  set so the round-trip has something real to render.
