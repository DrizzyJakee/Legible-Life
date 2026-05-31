// Rankings API calls (the `rankings` edge function): the Lists Hub, List Detail,
// create / edit / delete / add-items / reorder / make-my-version. Plain async
// functions; screens wrap them with TanStack Query. The server enforces
// visibility + ownership (403/404); this layer only shapes the requests.

import type {
  AddRankingItemsRequest,
  CreateRankingRequest,
  ListsHubResponse,
  ListsHubTab,
  MakeMyVersionResponse,
  RankingDetail,
  UpdateRankingRequest,
} from '@legible/types';

import { apiFetch } from './client';

/** GET /rankings/hub?tab= — the tab's scoped lists + the editorial rail. */
export function getListsHub(token: string, tab: ListsHubTab): Promise<ListsHubResponse> {
  return apiFetch<ListsHubResponse>(token, `rankings/hub?tab=${tab}`);
}

/** GET /rankings/:id — full List Detail (visibility-scoped server-side). */
export function getRanking(token: string, id: string): Promise<RankingDetail> {
  return apiFetch<RankingDetail>(token, `rankings/${id}`);
}

/** POST /rankings — create a ranking; returns the new id. */
export function createRanking(
  token: string,
  body: CreateRankingRequest,
): Promise<{ rankingId: string }> {
  return apiFetch<{ rankingId: string }>(token, 'rankings', {
    method: 'POST',
    body: JSON.stringify(body),
  });
}

/** PATCH /rankings/:id — owner-only edit. */
export function updateRanking(
  token: string,
  id: string,
  body: UpdateRankingRequest,
): Promise<void> {
  return apiFetch<void>(token, `rankings/${id}`, { method: 'PATCH', body: JSON.stringify(body) });
}

/** DELETE /rankings/:id — owner-only. */
export function deleteRanking(token: string, id: string): Promise<void> {
  return apiFetch<void>(token, `rankings/${id}`, { method: 'DELETE' });
}

/** POST /rankings/:id/items — append items at the next positions. */
export function addRankingItems(
  token: string,
  id: string,
  body: AddRankingItemsRequest,
): Promise<void> {
  return apiFetch<void>(token, `rankings/${id}/items`, {
    method: 'POST',
    body: JSON.stringify(body),
  });
}

/** PATCH /rankings/:id/reorder — transactional full-order update. */
export function reorderRanking(token: string, id: string, itemIds: string[]): Promise<void> {
  return apiFetch<void>(token, `rankings/${id}/reorder`, {
    method: 'PATCH',
    body: JSON.stringify({ itemIds }),
  });
}

/** POST /rankings/:id/make-my-version — clone the list under the viewer. */
export function makeMyVersion(token: string, id: string): Promise<MakeMyVersionResponse> {
  return apiFetch<MakeMyVersionResponse>(token, `rankings/${id}/make-my-version`, {
    method: 'POST',
  });
}
