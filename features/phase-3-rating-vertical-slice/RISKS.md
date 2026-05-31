# RISKS: phase-3-rating-vertical-slice

Phase-scoped risks for the rating vertical. Inherits the project RISKS
([`../../project/RISKS.md`](../../project/RISKS.md)); the entries most relevant
here are "Ratings feel like homework", "External provider rate-limit or ToS",
"Google Places billing surprise", "Concurrent rating writes", and "SSRF on
external import".

## Risks

- **Ratings feel like homework, not delight** — likelihood: med — impact: high
  — **mitigation:** the rate path is one upsert + one event + a synchronous
  stats recompute (no extra round-trips); the < 10 s known-item budget (N8) is
  an explicit project acceptance item measured in Phase 12; `reviewText` and
  photos are optional; `experiencedAt` lets users backfill. Phase 3 keeps the
  write path lean so later UI can hit the budget.
- **External provider rate-limit or ToS breakage** — likelihood: med — impact:
  med — **mitigation:** the app DB is source of truth; providers only enrich on
  import; `create-custom` is always available as a fallback; imports upsert on
  `(source, source_id)` so a re-import is cheap and idempotent; the automated
  gate never calls a provider (fixtures only), so CI is immune to provider
  outages. ToS review for TMDB/Spotify/Places/Books is tracked pre-launch.
- **Google Places billing surprise** — likelihood: med — impact: med —
  **mitigation:** Places calls live behind the edge function with a per-user
  quota + daily cap; local item search runs first and Places is only hit when
  the user explicitly imports a place; the automated gate never bills Places;
  spend alerting is an operational follow-up. (Cap location = SPEC §Open
  questions #6.)
- **Concurrent / duplicate rating writes** — likelihood: med — impact: med —
  **mitigation:** unique `(user_id, item_id)` + server-side upsert collapses
  simultaneous writes to one row; the SQL test asserts a re-rate leaves
  `rating_count` unchanged and recomputes `rating_avg`; no read-modify-write
  race in the count because stats are recomputed from the rows, not incremented
  blindly.
- **Stats / activity-event drift** (double-counted ratings, duplicate events,
  orphaned events on delete) — likelihood: med — impact: med — **mitigation:**
  one chosen mechanism (trigger *or* handler-in-transaction, SPEC §Open
  questions #2), never both; `test:ratings-rls` asserts exactly-one event per
  new rating, no second event on re-rate, event removal on delete, and stats
  values across the create → re-rate → delete lifecycle.
- **Analytics stub diverges from the eventual PostHog contract** — likelihood:
  low — impact: low — **mitigation:** `rating_created` is a typed event in
  `@legible/analytics` with a fixed property set; the handler depends on an
  injected captor (spy-tested); Phase 12 swaps the no-op sink for the real
  client without touching call sites.
- **Scope creep into feed / lists / search UI** — likelihood: med — impact: med
  — **mitigation:** `addToRankingIds` is accepted but a documented no-op until
  Phase 7; the search surface is local-trigram-only with the five-tab UI +
  external fallback explicitly deferred to Phase 6; no feed read path is built.
  `PLAN.md` Allowed Files + diff-reviewer enforce the boundary.

## Edge cases

- **Re-rating an item** — update the existing row; do not create a duplicate;
  `item_stats.rating_count` unchanged, `rating_avg` recomputed; the existing
  `activity_events` row is updated (verb `rated → reviewed` if a review is added),
  not duplicated.
- **Adding a review on re-rate** — verb transitions `rated → reviewed` on the
  single existing event; `user_stats.review_count` increments once.
- **Removing a review on re-rate** — verb transitions back `reviewed → rated`;
  `review_count` decrements; no orphaned event.
- **Deleting a rating** — remove the rating, its `activity_events` row,
  `rating_tags`, and gallery `media_attachments`; recompute stats. (The
  likes/comments soft-tombstone-with-placeholder behavior is Phase 5, where
  those interactions first exist — SPEC §Open questions #5.)
- **0 vs 6 vs 7 photos** — 0 photos is valid; exactly 6 is the max; 7 is
  rejected with no rating side effect.
- **Cross-owner photo attach** — attaching a `mediaAssetId` the caller does not
  own is rejected 403 (Phase 2 ownership-403) and the rating create fails
  cleanly with no partial attachments.
- **Half-step boundaries** — `0.5` and `5.0` accepted; `0.0`, `5.5`, `3.7`
  rejected.
- **Missing / unknown item** — `itemId` referencing a non-existent item is
  rejected (FK / 4xx) with no rating row.
- **Duplicate external import** — second import of the same `(source, source_id)`
  returns the existing item, not a duplicate.
- **Unknown provider / arbitrary URL in import** — rejected 4xx; the function
  builds the provider request from an allowlisted base, never from caller input.
- **Duplicate tag application** — re-applying the same tag to a rating is a
  no-op (PK `(rating_id, tag_id)`); reused tags share one `tags` row
  (unique `(name, category)`).
- **Very long title / review / subtitle** — wrap/truncate cleanly; schema
  length bounds validated; tested against the largest seeded values.
- **Time zones** — `experienced_at` stored `timestamptz`; tests fix the TZ.
- **Empty search query / no matches** — returns an empty result set (the
  "create item" CTA that routes to `create-custom` is a Phase 4+ UI concern).

## Security concerns

- **SSRF on external import** — `import-external` accepts a `provider` enum +
  `externalId` + `category`, never a raw URL; the edge function maps the
  provider to a fixed, allowlisted base URL. Provider image URLs are stored as
  metadata references (`items.image_url`), not re-fetched server-side from
  caller-supplied URLs.
- **IDOR on ratings** — `PATCH`/`DELETE /ratings/:id` validate the caller owns
  the rating (403 otherwise); enforced by the edge function and the baseline
  owner-only RLS modify policy.
- **Media authorization on attach** — a rating can only attach media assets the
  caller owns (Phase 2 `media_attachments` insert policy + ownership-403);
  Phase 3 does not weaken that.
- **Visibility on the new read path** — ratings and activity events written by
  Phase 3 are read under the Phase-1 baseline RLS (public-or-owner); friend-aware
  reads land in Phase 4. `test:ratings-rls` asserts a non-owner cannot read a
  private/friends rating or event under the baseline.
- **Secret handling** — `TMDB_API_KEY` / `GOOGLE_PLACES_API_KEY` /
  `SPOTIFY_CLIENT_ID` / `SPOTIFY_CLIENT_SECRET` live only in edge-function env,
  never `EXPO_PUBLIC_*`, never bundled, added to `.env.example` with empty
  values.
- **Rate limiting** — per-user rate limits on `POST /ratings` and
  `POST /media/upload-url` are a project-level concern; Phase 3 documents the
  hook point (edge function) and the Places quota cap is the in-phase control;
  full rate-limiting middleware is deferred.

## Performance concerns

- **Synchronous stats recompute** — recompute is bounded (one item, one user)
  and cheap at < 1k ratings/day; documented move-to-queue trigger if batch
  operations/backfills appear (matches project RISKS "Accolade recalculation").
- **Search hot path** — Phase 3 uses a trigram index on title/subtitle; the
  tsvector generated column + relevance ordering that the SLO (N4 < 600 ms)
  ultimately needs is Phase 6. Phase 3's minimal search is not load-gated.
- **N+1 on rating create** — the create handler does its rating upsert, tag
  upserts, attach inserts, event write, and stats recompute in one transaction;
  no client-loop fetches.
- **Provider fan-out** — `import-external` calls exactly one provider per
  request; no batch provider calls; results are cached as `items` rows.

## Operational concerns

- **Migrations** — Phase 3 adds a forward-only search-support index (and
  optionally stats/activity-event triggers); never edits committed migrations;
  `db:reset` reapplies the whole chain cleanly.
- **Provider key provisioning** — `M-provider-import` is gated on real keys
  being present; documented as `B-provider-keys` and surfaced at `/handoff`
  rather than blocking the automated gate.
- **Observability blind spot** — `rating_created` only reaches a no-op/console
  sink until Phase 12 wires the real PostHog client; the event name + properties
  are locked now so the Phase 12 sanity sweep can assert them.
- **Local stack dependency** — the SQL-backed verifier commands require
  `supabase start`; surfaced as `M-supabase-services-up`, carried over from
  Phase 1/2.
