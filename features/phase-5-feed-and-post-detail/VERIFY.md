# VERIFY: phase-5-feed-and-post-detail

Every automated command below is parsed by the `verifier` subagent. A feature is
verified only when every required automated command exits 0. Manual checks are
recorded separately and surfaced by `/handoff` but not run automatically.

The automated set is intentionally **deterministic without network, a live
storage server, or a device** (scope decisions 1–4): feed / post / comment /
reaction / save DTOs + the opaque-cursor codec are unit-tested in
`@legible/validators`; the five engagement events are spy-tested in
`@legible/analytics`; feed privacy, FYP ordering + score breakdown, pagination
non-duplication, like/comment/save idempotency, comment depth + visibility,
exactly-one-notification, save attribution, and comment reactions are proven by
psql SQL tests against the local stack; the Home feed tabs, photo layouts, three
card types, post detail, comment thread + heart toggle, optimistic updates, the
FYP dev explainer, and the full `+` rate-compose flow + "rate it too" are tested
in `apps/mobile` with React Native Testing Library against a **mocked Supabase
client**. The live feed + compose + interaction round-trip on a device/served
stack is the manual check `M-feed-e2e`, and FYP ranking *quality* (a qualitative
read of the explainable score) is `M-fyp-tuning`.

> Prerequisite: the SQL-backed commands (`db:reset`, `db:assert-feed`,
> `test:feed-rls`, `test:fyp`) require the local Supabase stack to be up
> (`supabase start`), exactly as Phase 1/2/3/4 did (`M-supabase-services-up`).

## Automated Commands

| Command | Purpose | Required | Last result |
| --- | --- | --- | --- |
| `pnpm install --frozen-lockfile` | Workspace install resolves cleanly against the committed lockfile (no new runtime dep expected; any new package must be locked). Backs P5w. | yes | Not run |
| `pnpm -r list --depth -1` | Every workspace registers, including any new package. Backs P5w. | yes | Not run |
| `pnpm run lint` | ESLint passes repo-wide (new `feed`/`engagement` edge functions + feed/post-detail/compose mobile screens + package additions). Backs P5w. | yes | Not run |
| `pnpm run typecheck` | `tsc --noEmit` passes repo-wide; TS strict everywhere, no `any`. Backs P5w. | yes | Not run |
| `pnpm exec prettier --check .` | Prettier formatting check passes repo-wide. Backs P5w. | yes | Not run |
| `pnpm run test` | All workspace test scripts exit 0 (includes the new validators / analytics / mobile suites). Backs P5w. | yes | Not run |
| `pnpm --filter @legible/validators run test` | New DTO schemas (`FeedTab`, `FeedItem`/`FeedPage`, `FypScoreBreakdown`, `PostDetail`/`CommentNode`, `CreateCommentRequest`, `ReactionRequest`, `SaveRequest`) accept valid fixtures and reject invalids (bad tab, empty/over-length comment body, encodable reply-to-reply, bad save/reaction target type); the opaque-cursor codec round-trips and is stable. Backs P5r, P5g (codec), P5j (schema half). | yes | Not run |
| `pnpm --filter @legible/analytics run test` | The stub captor records `feed_session_started` / `like_created` / `comment_created` / `save_created` / `save_from_friend_activity` with structured properties via an injected spy and defaults to a no-op sink (alongside the existing events). Backs P5s. | yes | Not run |
| `pnpm --filter @legible/types run typecheck` | Shared types package (with the new feed/post/interaction DTOs) compiles in isolation. Backs P5r. | yes | Not run |
| `pnpm --filter mobile run test` | React Native Testing Library suite: Home tabs exactly Friends/Following/FYP with no category chips (P5a); rating/list/accolade cards + single/2-up/3+-with-`+N` photo layouts (P5e); FYP dev-mode per-card score explainer (P5d); post detail full fields incl. who-liked + friend-ratings + save + rate-it-too (P5h); comment thread one-level + per-comment heart toggle with optimistic count (P5m); the full `+` compose flow item-search→rate→publish (P5p) and "rate it too" item pre-fill (P5q). Backs P5a, P5d, P5e, P5h, P5m, P5p, P5q, P5v. | yes | Not run |
| `pnpm --filter supabase run typecheck` | Supabase edge-function workspace typechecks under its Deno tsconfig with the new `feed` (`GET /feed`, `GET /posts/:id`) and `engagement` (`POST/DELETE /comments`/`/reactions`/`/saves`) functions importing `@legible/types` / `@legible/validators` / `@legible/analytics`, no `any`. Backs P5n, P5o. | yes | Not run |
| `pnpm --filter supabase run db:reset` | Local stack applies every migration — incl. the visibility-aware `comments` SELECT rewrite, `reactions` RLS enable + policies, the `can_view_target` helper, the comment-depth guard, the like/comment notification mechanism, and the FYP scoring function + feature flag — cleanly and runs the extended `seed.sql` (with `created_list` + `earned_accolade` activity_events + seeded likes/comments/saves). Backs P5t. | yes | Not run |
| `pnpm --filter supabase run db:assert-feed` | SQL assertion: the `comments` SELECT policy is visibility-aware; `reactions` has RLS enabled + a visibility-aware SELECT + owner-modify; `saves` SELECT stays owner-only; `can_view_target` present; the comment-depth guard present; the like/comment notification mechanism present; the FYP scoring function + feature-flag mechanism present. Backs P5u, and the schema side of P5n/P5o. | yes | Not run |
| `pnpm --filter supabase run test:feed-rls` | psql SQL test across seeded users (`BEGIN…ROLLBACK`): Friends-feed scope (P5b) + Following-feed scope (P5c); feed privacy across friend/non-friend/owner/blocked viewers incl. blocked-author exclusion (P5f); opaque-cursor two-page non-duplication incl. an insert between pages (P5g); like/comment/save idempotency (P5i); comment one-level-deep guard + comment visibility scoping (P5j); exactly-one-notification per like/comment on others' content + none for self-actions (P5k); save `source_user_id`/`source_activity_id` attribution (P5l); per-comment reaction toggle create/remove (P5m). | yes | Not run |
| `pnpm --filter supabase run test:fyp` | psql SQL test: FYP scoring orders a seeded public-activity fixture in the expected order; every §11 term column is present and the per-term breakdown sums to the total (P5d); with the feature flag OFF the FYP query serves the recency-ordered fallback without error (P5u). | yes | Not run |

Rules for this table:

- Put each executable command in backticks in the `Command` column.
- Replace blank rows before `/scope-feature` or `/plan-feature` finishes.
- Do not leave placeholder commands in this table.
- Keep optional or manual checks out of this table unless they are safe for the
  verifier to run.

> `db:assert-feed`, `test:feed-rls`, and `test:fyp` are concrete scripts added to
> `supabase/package.json` during `/goal` — the same established pattern Phase 1
> used for `db:assert-schema` / `db:assert-seed`, Phase 2 for `db:assert-media` /
> `test:media-rls`, Phase 3 for `db:assert-ratings` / `test:ratings-rls`, and
> Phase 4 for `db:assert-social` / `test:social-rls` (all listed at scope time and
> written during implementation). They are real commands, not placeholders. The
> `--filter` strings (`mobile`, `supabase`, `@legible/types`, `@legible/validators`,
> `@legible/analytics`) match the exact invocations that have already passed in
> Phases 1–4.

## Manual Checks

These cannot be automated deterministically and must be surfaced by `/handoff`.

- **M-feed-e2e.** With the local Supabase stack up (`supabase start`) and the
  `feed` + `engagement` + Phase 3 `ratings`/`items` functions served
  (`supabase functions serve`), run the live path with the real mobile build:
  scroll Friends / Following / FYP; like, comment (incl. one reply), heart a
  comment, and save from a friend's post; open a post's detail and confirm
  who-liked + friend-ratings + counts; tap **"rate it too"**, publish, and confirm
  the new post appears at the top of the Friends feed; create a post from `+` via
  item search → rate → photo. Confirm `feed_session_started` / `like_created` /
  `comment_created` / `save_created` / `save_from_friend_activity` log lines fire
  from the right surfaces. Backs full-confidence **F1–F7 / G1–G6 / O3 / O4** beyond
  the mocked-client + psql automated gate.
- **M-fyp-tuning.** On seeded data with FYP enabled, eyeball the FYP ranking and
  the per-card dev score explainer: the ordering and each term read sensibly
  (reviews/new-lists/high-engagement above plain old activity; muted/blocked
  excluded). Qualitative ranking *quality* is not deterministically automatable;
  the *formula correctness* is covered by `test:fyp`. Backs the explainable-FYP
  intent of **F4**.
- **M-supabase-services-up.** Before running the SQL-backed verifier commands,
  start the local stack via `supabase start` and confirm services are healthy
  (carried over from Phase 1/2/3/4).

## Open / Blocked

Prose blockers — **not** placeholder commands in the table above.

- **B-supabase-services-up.** The local stack must be up (`supabase start`)
  before `db:reset` / `db:assert-feed` / `test:feed-rls` / `test:fyp` run.
- **B-provider-keys-for-compose (soft).** A **live** external item import in the
  compose flow (TMDB / Google Books / Google Places / Spotify) needs the Phase 3
  provider keys in edge-function env. The automated gate (item search over seeded
  `items` + create-custom + the rate write path) and the rest of the phase do
  **not** depend on them; only the live-import half of `M-feed-e2e`'s `+` path
  does, exactly as Phase 3 documented.

Open scope questions handed to `/plan-feature` (see [`SPEC.md`](SPEC.md) §Open
questions): edge-function grouping; the `can_view_target` helper shape;
comment-depth + notification mechanism; comment idempotency mechanism; the feed
counts + viewerState single-round-trip query strategy; FYP term precision + flag
mechanism + window + `seen_penalty` proxy; the cursor-codec home; deleted-post
handling depth; the `+`-compose item-search entry; and list/accolade card tap
targets. `/plan-feature` resolves these and may normalize this table accordingly.

## Evidence Log

Newest first. The verifier or `/goal` updates this with exact commands, exit
codes, and relevant output excerpts.

### Not run yet

- No verification evidence recorded yet. Scope stage only.
