import { SEARCH_TAB_VALUES } from '@legible/types';
import { z } from 'zod';

import { CategorySchema } from './category.ts';
import { ExternalProviderSchema } from './item.ts';
import { PublicProfileSchema } from './profile.ts';

/** Search tab query param (project I1) — exactly the five locked tabs. */
export const SearchTabSchema = z.enum(SEARCH_TAB_VALUES);

/**
 * Minimum trimmed query length before a search executes (project I4 edge /
 * P6v). Below this the server returns empty without a DB hit.
 */
export const MIN_SEARCH_QUERY_LENGTH = 2;

/** True when a trimmed query is long enough to execute (≥ {@link MIN_SEARCH_QUERY_LENGTH}). */
export function isSearchQueryLongEnough(q: string): boolean {
  return q.trim().length >= MIN_SEARCH_QUERY_LENGTH;
}

/**
 * Per-tab local-result thresholds below which the non-blocking external fallback
 * fires (project I4). Only the Titles and Places tabs hydrate external
 * candidates; People/Lists/Top never do.
 */
export const EXTERNAL_FALLBACK_THRESHOLDS = { titles: 5, places: 3 } as const;

/**
 * Whether to hydrate external candidates for a tab given the local result count
 * (project I4). Pure so both the `search` edge function and the mobile client
 * decide identically; the actual provider call is fired separately so the local
 * result render is never blocked.
 */
export function shouldFallBackExternal(
  localCount: number,
  tab: z.infer<typeof SearchTabSchema>,
): boolean {
  if (tab === 'titles') return localCount < EXTERNAL_FALLBACK_THRESHOLDS.titles;
  if (tab === 'places') return localCount < EXTERNAL_FALLBACK_THRESHOLDS.places;
  return false;
}

/** Minimal item preview inside a ranking result (§18 `ItemPreview`). */
export const ItemPreviewSchema = z.object({
  id: z.string().uuid(),
  title: z.string(),
  imageUrl: z.string().optional(),
});

/** §18 `SearchResult` `person`. */
export const PersonResultSchema = z.object({
  type: z.literal('person'),
  id: z.string().uuid(),
  username: z.string(),
  displayName: z.string(),
  avatarUrl: z.string().optional(),
});

/** §18 `SearchResult` `ranking`. */
export const RankingResultSchema = z.object({
  type: z.literal('ranking'),
  id: z.string().uuid(),
  title: z.string(),
  creator: PublicProfileSchema,
  previewItems: z.array(ItemPreviewSchema),
});

/** §18 `SearchResult` `item` (local catalog hit). */
export const SearchItemResultSchema = z.object({
  type: z.literal('item'),
  id: z.string().uuid(),
  category: CategorySchema,
  title: z.string(),
  subtitle: z.string().optional(),
  imageUrl: z.string().optional(),
  score: z.number().optional(),
});

/** §18 `SearchResult` `external_item` (a not-yet-imported provider candidate). */
export const ExternalItemResultSchema = z.object({
  type: z.literal('external_item'),
  provider: ExternalProviderSchema,
  externalId: z.string(),
  category: CategorySchema,
  title: z.string(),
  subtitle: z.string().optional(),
  imageUrl: z.string().optional(),
});

/** The §18 `SearchResult` union, discriminated by `type`. */
export const SearchResultSchema = z.discriminatedUnion('type', [
  PersonResultSchema,
  RankingResultSchema,
  SearchItemResultSchema,
  ExternalItemResultSchema,
]);

/** The sectioned **Top** body (scope decision 3 / project I2). */
export const SearchTopSectionsSchema = z.object({
  people: z.array(PersonResultSchema),
  lists: z.array(RankingResultSchema),
  titles: z.array(SearchItemResultSchema),
});

/** `GET /search?tab=top` body. */
export const SearchTopResponseSchema = z.object({
  sections: SearchTopSectionsSchema,
});

/** `GET /search?tab=people|lists|titles|places` body. */
export const SearchListResponseSchema = z.object({
  results: z.array(SearchResultSchema),
  sparse: z.boolean(),
});
