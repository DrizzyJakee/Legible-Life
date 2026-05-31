# RISKS: phase-5-feed-and-post-detail

Phase-5 view of the project [`RISKS.md`](../../project/RISKS.md). The headline
project risk — *"Privacy bugs leak private/friends-only content"* — lands
squarely in this phase (the feed is the first multi-actor read surface), and the
*20-turn brake* is a first-class risk because the scope folds in the full
rate-compose flow (decision 1). Mitigations below are the binding ones for Phase
5; the project doc holds the rest.

## Risks

- **Privacy bugs leak private/friends-only content (headline).** — likelihood:
  med — impact: **very high** — **mitigation:** every feed / post-detail / comment
  / reaction read goes through Phase 4's `can_view(viewer, owner, visibility)` in
  the **edge function** *and* through **RLS** as a net (defense in depth). Phase 5
  closes the two baseline gaps: it makes the `comments` SELECT policy
  visibility-aware via `can_view_target` and **enables RLS on `reactions`** (which
  had none). `test:feed-rls` proves a non-friend never sees `friends`/`private`,
  a blocked author is excluded, and a comment is unreadable when its target is.
  No client ever reads `activity_events` / `comments` / `reactions` directly for
  the feed. `saves` stays owner-read-only; counts are aggregated server-side.
- **20-turn brake — largest phase yet.** — likelihood: **high** — impact: high —
  **mitigation:** Phase 5 spans two edge functions, the visibility-aware RLS
  rewrite + reactions-RLS + depth guard + notification mechanism + FYP scoring
  function, the cursor codec + DTOs + 5 analytics events, **and** the full feed /
  post-detail / comment / compose mobile UI. Sequence **backend-first** exactly as
  Phase 4 did: (1) DTOs + validators + analytics + cursor codec; (2) migrations +
  `db:assert-feed` + `test:feed-rls` + `test:fyp`; (3) `feed` + `engagement` edge
  functions; (4) feed + post-detail + comment UI; (5) the `+` rate-compose flow +
  "rate it too". Land the psql privacy/FYP gates before any UI. The **`+`-tab
  item-search entry is the trimmable tail** — "rate it too" (item already known)
  is the guaranteed G1 path; if the brake nears, ship "rate it too" + a basic `+`
  entry and record the polished item-search-from-`+` as a follow-up rather than
  failing the privacy/feed core.
- **Home feed noise from low-context activity.** — likelihood: med — impact: med —
  **mitigation:** apply the §11 feed ranking rules — rank ratings-with-reviews and
  new lists above plain ratings, downrank repetitive same-actor activity and
  muted users (the Phase 4 `mutes` table is honored in feed assembly). The
  `diversity_bonus` term and same-actor downrank are part of FYP scoring.
- **FYP abuse / public-timeline misuse.** — likelihood: med — impact: med —
  **mitigation:** FYP ships **behind a server-side feature flag** (default on in
  dev, off-able at the first beta cut) — the in-phase kill switch. Blocked authors
  are already excluded via `can_view`. Report/block-from-card + reported-content
  downranking + admin hide are **Phase 11**; Phase 5 does not open FYP to a real
  public cohort.
- **N+1 on feed / post detail.** — likelihood: med — impact: med — **mitigation:**
  assemble `counts` + `viewerState` + who-liked + friend-ratings in a **single
  round trip** (lateral joins / aggregate subqueries), never client-loop fetches;
  serve only the Phase 2 `feed` rendition; lazy-load below the fold; commit an
  `EXPLAIN ANALYZE` sanity note for `GET /feed` and `GET /posts/:id` (the formal
  N1–N3 p95 gate is Phase 12).
- **Pagination cursor instability.** — likelihood: med — impact: med —
  **mitigation:** opaque cursor encodes `(created_at, id)` of the last item;
  ordering is `(created_at desc, id desc)`; inserts during scroll never duplicate
  or skip. Vitest covers the codec round-trip + stability; `test:feed-rls` covers
  two pages with an insert between them.
- **FYP scoring cost grows with data.** — likelihood: low (100-user beta) —
  impact: med — **mitigation:** keep MVP scoring in a SQL CTE over a **capped
  recent window** of *public* activity only; the seven terms are bounded
  aggregates; document the clean seam to a materialized `user_interests` /
  `feed_entries` fan-out if cost grows past MVP.
- **Notification fan-out misuse.** — likelihood: low — impact: med —
  **mitigation:** **exactly one** `notifications` row per like/comment to the
  single target owner (server-created, never client-forgeable); none for
  self-actions; no mass insert; **no push** in Phase 5 (Phase 10 owns delivery).
  `test:feed-rls` asserts the one-row invariant.
- **Optimistic-update divergence from server truth.** — likelihood: med —
  impact: low — **mitigation:** TanStack Query optimistic mutate + rollback on
  error + invalidate-on-settle; the **idempotent** server (unique constraints +
  on-conflict, `clientToken` for comments) makes retries and double-taps safe.
- **Agentic build drifts from locked navigation.** — likelihood: med — impact:
  med — **mitigation:** Home tabs are exactly Friends / Following / FYP with **no
  category chips** (F1), enforced by the RNTL test and `diff-reviewer` against the
  Allowed-files table; the bell stays out of Phase 5 (Phase 10).

## Edge cases

- **Empty feed** (no friends, no follows, no FYP supply) — show an inviting
  empty-state + the public/FYP fallback; full onboarding (seeded creators / invite
  links) is Phase 12.
- **Deleted post that already has likes/comments** — `GET /posts/:id` of a removed
  `activity_event` returns a 404 / minimal tombstone and the comment thread still
  loads; the full delete-own-content UI + tombstone polish is Phase 11.
- **Block in flight mid-scroll** — already-rendered cards remain until refresh;
  the next feed read excludes the blocked actor (via `can_view`).
- **Re-rating an item** — the Phase 3 trigger updates the single existing
  `activity_events` row; the feed shows the updated post, never a duplicate.
- **Reply-to-a-reply** — rejected by the one-level depth guard (G3).
- **Self-like / self-comment** — allowed, but write **no** notification (G4).
- **Double-tap like / save** — one row only (on-conflict); duplicate comment with
  the same `clientToken` — one row only (G2).
- **Photo count 0/1/2/3..6** — single-large / 2-up / 3+-with-`+N`-overlay layout;
  exercised in RNTL with each count (F5).
- **Muted actor** — excluded from Friends/Following/FYP (Phase 4 `mutes`).
- **FYP flag OFF** — the FYP tab serves the recency-ordered public fallback, no
  crash (P5u / `test:fyp`).
- **Cursor at end of feed** — `nextCursor` is null; an empty page renders the
  end-of-feed state.
- **Very long review / comment** — wrap and truncate cleanly; test against the
  largest seeded values.
- **Time zones** — `created_at` / `experienced_at` are `timestamptz`; the cursor
  compares in UTC; CI uses a fixed TZ.

## Security concerns

- **Visibility enforcement** on every feed / post / comment / reaction read via
  `can_view` (edge) + RLS (net). The Phase 5 RLS rewrite closes the `comments`
  read-anything policy and the missing-`reactions`-RLS gap.
- **IDOR** — `DELETE /comments|/reactions|/saves/:id` validate the caller owns the
  row; `POST` validates the caller `can_view` the target before attaching an
  interaction; `GET /posts/:id` is `can_view`-scoped.
- **Notification integrity** — notification rows are **server-created** by the
  trigger/handler, never accepted from the client; no way to spoof a `like` /
  `comment` notification.
- **Save attribution validation** — `source_activity_id` must be an activity the
  saver `can_view`; `source_user_id` is derived from it server-side, not trusted
  from the client.
- **Compose flow** reuses the Phase 3 validated `POST /ratings` (0.5-step value,
  visibility, `item_id`, media-ownership via Phase 2) and the Phase 3 item-import
  SSRF/domain guards — no new external read path on the feed.
- **No secrets client-side** — the FYP feature flag is **server-side**; the client
  only requests `tab=fyp` and the server decides. Provider keys for compose import
  stay in edge-function env.
- **Rate limiting** on `POST /comments|/reactions|/saves|/ratings` — Supabase
  defaults + a documented per-user follow-up; full hardening is Phase 11/12.

## Performance concerns

- **Feed query** hits `activity_events` + joins to `profiles` / `items` /
  `ratings` / `rankings` / `media_attachments`, using the existing
  `activity_actor_created_idx (actor_id, created_at desc)` and
  `activity_visibility_created_idx (visibility, created_at desc)` indexes; counts
  via `comments_target_idx` / `reactions_target_idx` aggregates and the
  owner-scoped `saves` aggregate (SECURITY DEFINER). Single round trip; no N+1.
- **Post detail** prefetches comments + likes + who-liked + friend-ratings in one
  or two queries via joins, not client loops.
- **FYP** scores in a capped-window SQL CTE over public activity only; bounded
  aggregates; `EXPLAIN ANALYZE` snapshot committed (formal p95 gate is Phase 12).
- **Media bandwidth** — always the `feed` rendition (1080 max edge), never the
  original; `expo-image` cache; below-the-fold lazy-load.

## Operational concerns

- **Migrations** are forward-only under `supabase/migrations/`; the RLS changes
  drop-and-recreate the named SELECT policies in a new migration; never edit a
  committed migration.
- **Feature flag** — FYP is toggleable server-side without a migration or a client
  redeploy; the mobile feed surface is flag-aware (the RISKS rollback plan's
  per-surface kill switch).
- **No production users** — local rollback is `supabase db reset`; nothing to
  back up; the feed ships behind the same EAS/dev build.
- **Observability blind spots** — edge functions log structured JSON with a
  request id / route / tab / viewer; the five PostHog event *names* fire through
  the stub captor (real client + sanity sweep + `fyp_impression_to_save` funnel
  are Phase 12); Sentry breadcrumbs via `console.error` until Phase 12.
- **Seed dependency** — the feed's three-card-type rendering and FYP both depend
  on the extended `seed.sql`; keep the seed deterministic so `test:feed-rls` /
  `test:fyp` fixtures are stable across `db:reset`.
