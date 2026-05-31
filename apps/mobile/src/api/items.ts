// Item search + create-custom API calls (the Phase 3 `items` edge function),
// reused by the `+` rate-compose flow (Step 13). No new item backend in Phase 5.

import type { CreateCustomItemRequest, Item, ItemSearchResult } from '@legible/types';

import { apiFetch } from './client';

export function searchItems(token: string, q: string): Promise<ItemSearchResult[]> {
  return apiFetch<ItemSearchResult[]>(token, `items/search?q=${encodeURIComponent(q)}`);
}

export function createCustomItem(token: string, input: CreateCustomItemRequest): Promise<Item> {
  return apiFetch<Item>(token, 'items/create-custom', {
    method: 'POST',
    body: JSON.stringify(input),
  });
}
