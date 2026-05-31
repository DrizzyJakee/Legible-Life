# RISKS: signup-identity-onboarding

## Risks

- **Overlap with the paused `ui-ux-design-refresh`** — likelihood: high — impact: med
  (merge churn) — **mitigation:** that feature also edits the auth screens +
  `FeedCard`/`ProfileIdentity`/`posts/[id]`/`CommentThread`/`SearchResults`. This feature
  owns **flow/identity + the "Name + @handle" rendering**; the refresh owns the **skin**.
  PLAN lists the shared files; **do not run the two `/goal` loops concurrently** (same
  rule that governed continuous-rating-scale ↔ the refresh on `StarRating`).
- **The "every time" perception is actually a profile-fetch bug** — likelihood: low/med —
  impact: med — **mitigation:** SI1 verifies a user *with* a profile skips the step. If
  `GET /me` returns no profile while one exists (so `hasProfile` is wrongly false), the
  gate re-prompts — fix the fetch/`refreshProfile` path as part of SI1, not just the UI.
- **Availability check fires per keystroke** — likelihood: high — impact: low —
  **mitigation:** debounce; use a **dedicated** endpoint that does **not** emit
  `profile_viewed`; it's UX-only (server 409 is the real guard).
- **Server default for an omitted display name** — likelihood: med — impact: low —
  **mitigation:** trim first; a whitespace-only display name is treated as omitted →
  `display_name = username`. Unit-test the default; never persist an empty string.
- **Handle taken between the "available" check and submit (race)** — likelihood: low —
  impact: low — **mitigation:** the server `usernameTaken` → 409 is authoritative; the
  step maps 409 to "taken" rather than a generic error (SI6).

## Edge cases

- Empty / whitespace-only display name → defaults to the handle.
- Apple provides **no** name (subsequent sign-ins, or user declined) → display name
  prefills to the handle.
- Apple name contains spaces / unicode → fine (display name is freeform); the handle is
  still `UsernameSchema`-constrained.
- Uppercase typed into `@handle` → lowercased (existing behavior); leading `@` stripped if
  the user types it.
- Editing the handle to one's **own current** handle → not a conflict (the
  `usernameTaken(username, userId)` excludes self).
- Existing/seeded profiles (already have both fields) → unaffected; no backfill.

## Security concerns

- **Username enumeration** via the availability endpoint inherently reveals taken/free —
  acceptable for a signup handle check (every social app exposes this); rate-limiting is a
  documented future item. No raw profile data is returned (just `{ available }`).
- No new auth surface; SIWA mechanics unchanged. Server-side uniqueness (409) + the
  `UsernameSchema` validation remain the guards; the client check is cosmetic.

## Performance concerns

- Debounced single-row availability lookup; negligible. No N+1; no new query on hot read
  paths (the display-consistency change is presentational over data already fetched).

## Operational concerns

- **No migration, no flag** → trivial deploy/rollback (revert + re-vendor `_shared`).
- The modified `profiles` handler must still boot (`test:functions-boot`) and keep the
  `_shared` vendor in sync (`check:vendor-sync`).
- Reviving the `handle_new_user` trigger is **out of scope** (it would collide with
  `seed.sql`/RLS scripts — the documented Phase-4 decision); profile creation stays
  server-side. The seed auth-user defect is tracked separately.
