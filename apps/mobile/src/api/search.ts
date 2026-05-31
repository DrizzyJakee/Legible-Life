// Search API calls (the `search` edge function) + the external_item import
// (Phase 3 `items` function) used when a web result is tapped. Plain async
// functions; the screen wraps them with TanStack Query.

import type {
  ImportExternalItemRequest,
  Item,
  SearchListResponse,
  SearchTab,
  SearchTopResponse,
} from '@legible/types';

import { apiFetch } from './client';

/** GET /search?tab=top — the sectioned People-first Top body. */
export function searchTop(token: string, q: string): Promise<SearchTopResponse> {
  const qs = new URLSearchParams({ tab: 'top', q });
  return apiFetch<SearchTopResponse>(token, `search?${qs.toString()}`);
}

/** GET /search?tab=people|lists|titles|places — local results + the sparse flag. */
export function searchTab(
  token: string,
  tab: Exclude<SearchTab, 'top'>,
  q: string,
): Promise<SearchListResponse> {
  const qs = new URLSearchParams({ tab, q });
  return apiFetch<SearchListResponse>(token, `search?${qs.toString()}`);
}

/** GET /search?tab=titles|places&external=1 — the non-blocking provider 2nd pass. */
export function searchExternal(
  token: string,
  tab: 'titles' | 'places',
  q: string,
): Promise<SearchListResponse> {
  const qs = new URLSearchParams({ tab, q, external: '1' });
  return apiFetch<SearchListResponse>(token, `search?${qs.toString()}`);
}

/** Import a tapped external_item via the Phase 3 endpoint, then it can be rated. */
export function importExternalItem(token: string, body: ImportExternalItemRequest): Promise<Item> {
  return apiFetch<Item>(token, 'items/import-external', {
    method: 'POST',
    body: JSON.stringify(body),
  });
}
