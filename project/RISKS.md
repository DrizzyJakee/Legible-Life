# RISKS: Legible Life

## Risks

- **Scope sprawl across categories and surfaces** — likelihood: high — impact: high — **mitigation:** keep behavior universal via the unified `items` model; defer category-specific UX (e.g. maps, ticketing, where-to-watch) past MVP; gate per-phase scope on a working previous-phase vertical slice.
- **Empty social graph at launch (cold-start problem)** — likelihood: high — impact: high — **mitigation:** strong onboarding (interest selection → seeded creators to follow → contact-based friend discovery or invite links); seed FYP with curated public lists; ship beta with a primed cohort.
- **Ratings feel like homework, not delight** — likelihood: med — impact: high — **mitigation:** enforce the < 10 s known-item rating budget as an ACCEPTANCE item (§N8); review optional; "save now, rate later"; quick-action surfaces from feed cards ("rate it too").
- **Home feed noise from frequent low-context activity** — likelihood: med — impact: med — **mitigation:** rank ratings-with-reviews and new lists above plain ratings; downrank repetitive same-actor activity; explicit mute control per user.
- **Privacy bugs leak private/friends-only content** — likelihood: med — impact: very high — **mitigation:** server-side privacy enforcement is mandatory; Postgres RLS as a safety net; integration tests for every visibility mode on feed/search/profile/item endpoints; no direct client reads of `ratings` or `activity_events` for feed/search.
- **EXIF GPS leakage from user photos** — likelihood: med — impact: high — **mitigation:** strip EXIF server-side before any delivery; `exif_stripped` flag on `media_assets` and a test that public renditions of a GPS-tagged photo contain no GPS data.
- **External provider rate-limit or terms-of-service breaks** — likelihood: med — impact: med — **mitigation:** the app database is source of truth; external providers only enrich on import; user-created fallback always available; per-user quotas in edge functions; cache external responses; explicit ToS review for TMDB / Spotify / Google Places / Google Books before public launch.
- **Google Places billing surprise** — likelihood: med — impact: med — **mitigation:** wrap Places calls in an edge function with daily quota cap + per-user rate limit; default to local item search before falling out to Places; alert on monthly spend threshold.
- **FYP abuse / public timeline misuse** — likelihood: med — impact: med — **mitigation:** report/block visible on every public card; admin can hide content and suspend users; downrank reported content; rate limits on posting and follows; FYP behind a feature flag at first beta cut.
- **Supabase RLS regression on a future migration** — likelihood: med — impact: high — **mitigation:** baseline RLS policies live in migrations; tests assert a non-friend cannot read friends-only ratings; CI runs RLS tests on every migration PR.
- **Agentic build drifts from product decisions** — likelihood: med — impact: med — **mitigation:** locked navigation, locked feed tabs, no category filter chips, bell-not-tab for notifications, search-includes-people — all enforced by the RULES.md `Allowed files` discipline and by diff-reviewer; agent prompts reference this SPEC.
- **Media pipeline (upload → process → attach) becomes a quagmire** — likelihood: med — impact: med — **mitigation:** treat media as a first-class Phase 2 milestone; direct-to-storage uploads via signed URL; one well-documented state machine (`idle → selected → compressing → requesting_upload_url → uploading → completing → attached → failed`); retry/delete from failed states.
- **Accolade rule logic creeps and becomes opaque** — likelihood: low — impact: med — **mitigation:** rule-based engine driven by `accolades.rule` JSON; pure-function evaluator with unit tests for every seeded accolade; no implicit aggregation in the UI layer.
- **TestFlight reviewer rejects due to UGC moderation gaps** — likelihood: med — impact: high — **mitigation:** report/block from every social surface; admin route to hide content within < 24 hours; visible content guidelines; account deletion + content deletion flows; pending-moderation status on user-uploaded media for public posts when risk is high.
- **iOS Sign in with Apple compliance miss** — likelihood: low — impact: high — **mitigation:** wire SIWA alongside email/password before App Store submission; verify token exchange against Supabase Auth on device; test on a real iPhone.
- **Performance regression as data grows past MVP seed** — likelihood: med — impact: med — **mitigation:** all defined indexes from §10 land with the initial migrations; `EXPLAIN ANALYZE` snapshots committed for the seven SLO endpoints; k6 (or autocannon) p95 checks gated in CI for those endpoints; feed pull model documented as a temporary choice with a clean seam to fan-out.

## Edge cases

- Empty feed (no friends, no follows, no FYP supply) — show a curated set of seeded public lists and an onboarding nudge to follow creators.
- Empty search results — surface "Create item" CTA and route to the create-custom-item flow.
- Empty profile (zero ratings) — empty-states for each profile section (Top 5, lists, activity, accolades) that read as inviting, not broken.
- Re-rating an item: update existing row; do not create a duplicate; recompute item stats correctly (`item_stats.rating_count` unchanged, `rating_avg` recomputed).
- Concurrent rating writes from multiple devices for the same `(user_id, item_id)` — DB unique constraint plus upsert on the server.
- Reordering a ranking under concurrent edits — server-side transactional reorder; last-write-wins with a stable position recompute, not partial position assignment.
- Friend acceptance race (both users send a request simultaneously) — collapse into a single accepted `friendships` row; idempotent endpoint.
- Block in flight: viewer blocks actor mid-scroll — already-rendered cards remain visible until refresh; subsequent feed reads exclude blocked actor.
- Deleted rating that already has likes/comments — soft-tombstone on the activity event; comments thread still loads with a "this post was deleted" placeholder.
- Made-my-version of a now-deleted source ranking — keep `source_ranking_id` but resolve to a tombstone display ("based on a list that has been removed").
- HEIC upload from iOS Photos — convert to JPEG/WebP renditions; preserve the original privately.
- Photo upload fails mid-flow — let user retry that single photo without losing the rating draft; if user cancels the rating, orphaned `media_assets` are GC'd after 24 h.
- Very long titles / reviews / list names — wrap and truncate cleanly; test against the largest seeded values.
- Time zones — store `experienced_at` as timestamptz; display in user's local TZ; tests use a fixed TZ in CI.
- Unicode display names and emoji in usernames — usernames remain ASCII (`[a-z0-9_]+`), display names allow Unicode + emoji.
- Pagination cursor stability — cursor encodes `(created_at, id)` of last item; inserts during scroll do not yield duplicates or skips.

## Security concerns

- **Visibility enforcement:** all reads of `ratings`, `activity_events`, `media_attachments` must pass the viewer's relationship + target visibility check before returning rows. RLS policy + edge function check (defense in depth).
- **IDOR (insecure direct object reference):** any `:id` route validates that the caller can act on the target (own rating, own ranking, own media asset, etc.).
- **Media authorization:** signed URLs for private/friends-only media expire ≤ 5 minutes; permanent CDN URLs only for approved public media.
- **EXIF GPS leak:** strip metadata before display and write `exif_stripped = true`.
- **Predictable storage keys:** never use user-provided filenames as object keys; always UUID-based.
- **SSRF on external import:** edge functions normalize external URLs and only accept known provider domains; image URLs are re-fetched and re-hosted, not embedded.
- **Auth secret handling:** `EXPO_PUBLIC_*` variables never include service-role secrets; service role key lives only in edge function env; external provider keys (TMDB, Spotify, Google Places) live only in edge function env.
- **Rate limiting:** per-user rate limits on `POST /ratings`, `POST /comments`, `POST /reactions`, `POST /follows`, `POST /friends/request`, `POST /media/upload-url`.
- **Brute-force protection on auth:** Supabase Auth default rate limits + IP-based throttling at the edge.
- **Account deletion completeness:** delete should remove or anonymize `profiles`, cascade-delete owned content where appropriate, and revoke media URLs; export-on-delete option to satisfy user-trust expectations.
- **CSRF on web admin route:** session cookies with `SameSite=Lax`, CSRF token on state-changing requests.
- **Content moderation:** report/block from every public card; admin hide action takes effect within minutes (not hours).
- **App Store privacy:** disclose all SDKs (Supabase, Sentry, PostHog, Expo); accurate privacy nutrition labels; opt-in for analytics where required.

## Performance concerns

- **Feed queries** hit `activity_events` plus joins to `profiles`, `items`, `ratings`, `rankings`, `media_attachments`. Index plan from §10 plus a covering `(actor_id, created_at desc)` index on `activity_events` and a `visibility, created_at desc` partial index for FYP. `EXPLAIN ANALYZE` committed for each SLO endpoint.
- **N+1 risks** on rating/post detail loading: prefetch comments, likes, friend-ratings summary in a single query or two via `select ... join ...`; avoid client-loop fetches.
- **Search hot path** with trigram + full-text: precompute `tsvector` on `items.title || items.subtitle` via stored generated column; index it. Trigram is for typo/prefix fallback.
- **Media bandwidth on feed** — always serve the `feed` rendition (1080 max edge), never the original; lazy-load below the fold; use `expo-image` cache.
- **FYP scoring cost** — keep MVP scoring in SQL with a CTE over public activity from the last N days; cap the scoring window; precompute a `user_interests` materialization later if cost grows.
- **Accolade recalculation** runs synchronously after each relevant event for the actor only; this is bounded and cheap. Move to a queue once batch operations or backfills appear.
- **Notification fan-out** — single insert per recipient; never broadcast to all friends except for friend_request_accept, follow_back, and accolade_earned (where the recipient is exactly one user). No mass insertion paths.
- **Database connection pool** — Supabase pooler in transaction mode for edge functions; never open ad-hoc clients per request.

## Operational concerns

- **Environments:** separate `dev`, `staging`, `prod` Supabase projects + corresponding EAS profiles. Beta runs against `prod` Supabase but with a feature-flagged TestFlight build.
- **Migrations:** every schema change is a numbered SQL migration in `supabase/migrations/`; never edit committed migrations; never run destructive migrations in prod without a backup snapshot.
- **Backups:** Supabase point-in-time recovery enabled in `prod` before the first invite; daily logical export of `auth.users`, `profiles`, `ratings`, `rankings`, `items` to encrypted offsite storage.
- **Rollback plan:** the mobile client is feature-flagged per surface (Friends feed, Following, FYP, lists, accolades); a remote config flag can disable a surface without redeploying. Backend rollback is a tagged Supabase migration revert.
- **Observability blind spots:** edge functions ship logs to Supabase + Sentry breadcrumbs; ensure structured logging with request_id; ensure PostHog identify() runs on every authenticated session.
- **App Store review risk:** content moderation gap is the most likely rejection vector; ensure report-block-hide is live and documented in App Store metadata.
- **Cost ceilings:** Supabase project tier appropriate for closed beta (Pro tier likely); Google Places usage capped; Spotify is free within rate limits; Sentry + PostHog free tiers acceptable through beta.
- **Secrets rotation:** plan to rotate Supabase service role key, TMDB key, Spotify client secret, Google Places key after beta; document rotation procedure.
- **Admin access:** admin role gated by `profiles.is_admin` (add as a Phase 6 migration) plus auth-gated route in `apps/web`; do not ship admin endpoints to the mobile client.
- **Deletion completeness audit:** after Phase 6 ships, run a manual deletion test (account → all content gone, media URLs revoked, profile no longer searchable) and document evidence.
