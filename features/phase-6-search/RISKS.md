# RISKS: phase-6-search

Phase-6 view of the project [`RISKS.md`](../../project/RISKS.md). Search is a
**new multi-entity read path**, so the headline project risk — *"Privacy bugs leak
private/friends-only content"* — applies again (Lists results carry `rankings`
visibility), and the **"Search hot path"** performance risk is in scope (relevance
ordering over growing tables). The external fallback adds a *non-blocking* + SSRF
surface that reuses the Phase 3 guards. Mitigations below are the binding ones for
Phase 6; the project doc holds the rest.

## Risks

- **Privacy regression in a new read path (headline).** — likelihood: med —
  impact: **very high** — **mitigation:** every Lists/Top result goes through Phase
  4's `can_view(viewer, rankings.user_id, rankings.visibility)` in the `search` SQL
  function (`SECURITY DEFINER` with a pinned `search_path`); blocked users are
  excluded in **both** directions via the `blocks` table; items/people are an
  explicit public catalog (no per-viewer visibility) so the scoping surface is
  precisely the rankings join. `test:search-rls` proves a non-friend never sees
  private/friends-only rankings, a blocked author/viewer disappears both ways, and
  muted users still appear (mute is feed-only, by design — scope decision 4). No
  client ever queries `profiles`/`rankings`/`items` directly for search.
- **Search hot path / relevance cost grows with data.** — likelihood: med —
  impact: med — **mitigation:** add **generated `tsvector` columns + GIN indexes**
  on `items`/`rankings`/`profiles` so relevance ordering is index-backed (the
  existing trigram GIN indexes stay for typo tolerance); cap results per tab and
  per Top section; one round trip per tab (preview items hydrated in the same
  query, no N+1); commit an `EXPLAIN ANALYZE` snapshot for each `search_*`
  function. The formal N4 `GET /search` p95 < 600 ms gate is **Phase 12**.
- **Typo tolerance is over- or under-tuned.** — likelihood: med — impact: med —
  **mitigation:** pin the `pg_trgm` similarity threshold in PLAN and prove it with
  a **deterministic seeded misspelled-vs-correct pair** in `test:search-relevance`
  (edit distance ≤ 2 still hits — P6g) plus an exact-outranks-fuzzy ordering
  assertion (P6h). Threshold lives in the SQL function, tunable without a client
  redeploy. Quality beyond the fixture is the manual `M-search-e2e`.
- **External fallback blocks the local render (defeats I4).** — likelihood: med —
  impact: med — **mitigation:** the first-pass `GET /search` **never awaits a
  provider call** — it returns local rows + a sparse signal; the external pass is a
  **separate request** the client fires only when `shouldFallBackExternal(count, N)`
  is true, appended under a "From the web" section. The non-blocking render order
  is RNTL-asserted (local rows before external) and the trigger is a pure
  Vitest-tested helper. Provider latency/error degrades gracefully (local results
  stay; no crash).
- **SSRF / abuse via the external search path.** — likelihood: low — impact: med —
  **mitigation:** reuse the Phase 3 guards — the **provider enum is the allowlist**
  (only known providers; the runtime builds each request URL from an allowlisted
  base, never caller input), and the per-invocation Google Places budget caps fan-
  out. Import still goes through the unchanged Phase 3 `POST /items/import-external`
  idempotent upsert. Provider keys stay server-side.
- **Raw query text leaks into analytics/logs (PII).** — likelihood: low — impact:
  med — **mitigation:** `search_executed` carries `{ tab, queryLength, resultCount
  }` only — **never the raw query string**; edge-function logs log query *length*,
  not text. Asserted by the `@legible/analytics` spy test (P6q).
- **Agentic build drifts from the locked tab set.** — likelihood: med — impact:
  med — **mitigation:** Search tabs are **exactly Top / People / Lists / Titles /
  Places** in order, no extra chips (I1), enforced by the RNTL test (P6a) and
  `diff-reviewer` against the Allowed-files table; People is never gated (search
  includes people from day one).
- **Scope creep into item-detail / Lists Hub.** — likelihood: med — impact: med —
  **mitigation:** scope decision 2 routes Title/Place taps into the **existing
  Phase 5 rate flow** (no new item-detail screen), Lists taps into the **Phase 7
  stub** (no list-detail build), and People taps into the **existing Phase 4
  minimal profile**. The phase adds no surface another phase owns.

## Edge cases

- **Empty / below-min query** (`q` < 2 chars) — return empty results with **no DB
  hit**, render the empty-state (P6v); no provider call either.
- **No local results + provider sparse** — Titles/Places show an empty local list,
  the external pass appends "From the web" candidates (live) or an empty section
  (no keys); never a spinner that blocks local rows.
- **Plentiful local results** — `shouldFallBackExternal` returns false; no external
  candidates fetched (P6j).
- **Private / friends-only ranking** — never surfaced to a non-friend; surfaced to
  an accepted friend; owner sees own (P6m).
- **Blocked in either direction** — neither party's profile or lists appear to the
  other across any tab (P6n).
- **Muted user** — still appears in People/Lists search results (mute is feed-only
  — scope decision 4; P6o).
- **Typo within edit distance ≤ 2** — still hits (P6g); a wildly different string
  returns nothing (no false positives from too-low a threshold).
- **Unicode / accents / casing** — `tsvector` normalization + `pg_trgm` handle
  case/diacritics; the typo fixture covers a casing/accent variant.
- **Very long query** — truncate to a sane max before the query; no unbounded
  pattern.
- **Duplicate external_item import** — the Phase 3 idempotent upsert on `(source,
  source_id)` returns the existing item; no duplicate row.
- **External_item that is already local** — local result wins (dedup by
  `(source, source_id)` where possible); the same item is not shown twice (best-
  effort; admin merge is Phase 11).

## Security concerns

- **Visibility enforcement** on every Lists/Top result via `can_view` (rankings)
  and blocked-both-ways exclusion (people + rankings) inside the `SECURITY DEFINER`
  search functions; items/people are an explicit public catalog.
- **No raw query in logs/analytics** — length + counts only (PII minimization).
- **SSRF** — provider enum allowlist + allowlisted base URLs + per-invocation
  Places budget, reused from Phase 3; no caller-controlled fetch target.
- **No secrets client-side** — provider keys stay in edge-function env; the client
  only requests `tab=…` / the external pass and the server decides.
- **Auth required** — `GET /search` rejects unauthenticated callers (401), like the
  other privacy-sensitive reads.
- **Rate limiting** on `GET /search` + the external pass — Supabase defaults + the
  Phase 3 Places budget; full per-user hardening is Phase 11/12 (documented).

## Performance concerns

- **Relevance query** hits `items` / `rankings` / `profiles` via the new tsvector
  GIN indexes + the existing trigram GIN indexes; one round trip per tab; preview
  items + creator hydrated in the same query (no N+1). `EXPLAIN ANALYZE` snapshot
  committed; formal N4 p95 gate is Phase 12.
- **Top tab** runs the four entity queries (capped) — confirm a single aggregating
  function / round trip in PLAN, not four client calls.
- **External pass** is bounded (provider rate limits + per-invocation Places
  budget) and never on the local critical path.
- **Debounce** the client query so keystrokes don't fan out requests.

## Operational concerns

- **Migrations** are forward-only under `supabase/migrations/`; the tsvector
  columns + GIN indexes + `search_*` functions are additive; never edit a committed
  migration. Local rollback = `supabase db reset`.
- **No feature flag** — Search is foundational; the external fallback's de-facto
  kill switch is removing provider keys (local search still works).
- **No production users** — local rollback is `supabase db reset`; nothing to back
  up; Search ships behind the same EAS/dev build.
- **Observability blind spots** — edge functions log structured JSON (request id /
  route / tab / viewer / query length / result count / external-ran); the
  `search_executed` event name fires through the stub captor (real client + funnel
  are Phase 12); Sentry breadcrumbs via `console.error` until Phase 12.
- **Seed dependency** — relevance/typo/visibility tests depend on the extended
  `seed.sql` (the misspelled-vs-correct pair, rankings across visibilities, a
  blocked-author list, Titles + Places items); keep it deterministic so
  `test:search-relevance` / `test:search-rls` fixtures are stable across
  `db:reset`.
- **B-edge-fn-bundling (cross-cutting)** — the served `search` worker hits the same
  `@legible/*`-outside-the-mount 503 as Phase 5's feed; the automated gate does not
  serve a worker, so it is unaffected, but the live `M-search-e2e` is blocked until
  `features/edge-function-package-bundling` lands.
