# SPEC: search-discovery-redesign

## Problem
The Search tab currently behaves like a plain results screen: before a user types a query, it shows a generic empty state, and its tab strip reflects the backend-only search tabs. The provided target mockup calls for a discovery-first search page with a For You landing flow, category icons, suggested accounts, FYP picks, and recent searches while preserving the existing debounced search behavior after the user enters a query.

## Goals
- Match the provided Search page structure: title, notification action, pill search field, icon category tabs, Suggested for you, FYP picks, and Recent searches.
- Keep the existing backend search flow once the query is at least two characters: debounced Top/People/Lists/Titles/Places results, sparse external append, and existing tap routing.
- Add the Watches category as a visible discovery filter without changing the backend search contract in this UI-only pass.
- Preserve the locked bottom tab shell and the existing rate/profile/list navigation behavior.

## Non-goals
- No backend search API changes.
- No persisted recent-search storage.
- No recommendation service or personalization model changes.
- No new image asset pipeline.
- No full Watches catalog search backend; Watches maps to title search until the data model adds a watch category.

## User stories
- As a signed-in user, I want the Search tab to show personalized-looking discovery content before I type, so that the tab feels useful immediately.
- As a signed-in user, I want to type into the search field and still get the existing people, lists, title, and place search results.
- As a signed-in user, I want to tap a recent search chip and run that search quickly.

## Data model
No schema changes. The discovery content and recent searches are local UI seed data for this pass.

## Interface
- `apps/mobile/app/(tabs)/search.tsx` renders the discovery landing when the trimmed query length is below the existing minimum.
- Query length and debounce continue to use `isSearchQueryLongEnough` and the existing `searchTop`, `searchTab`, `searchExternal`, and `importExternalItem` functions.
- The visible Watches tab maps to the existing `titles` search tab while query results are shown.

## Dependencies
- Libraries: no new dependencies.
- Services: existing search and items APIs only.

## Observability
- No new logs or analytics. Existing server-side `search_executed` remains the source of search execution analytics.

## Deployment
- Feature flag: none.
- Migration: no.
- Rollback plan: revert the UI/test/icon changes in this feature.

## Out of scope / future work
- Replace local discovery seed data with real recommendation APIs.
- Add a true Watches backend category and search tab once the item model supports it.
