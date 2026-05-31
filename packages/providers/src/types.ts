import type { Category, ExternalProvider } from '@legible/types';

export type { ExternalProvider } from '@legible/types';

/**
 * Normalized item an external import writes into the `items` table. A stable
 * `(source, sourceId)` makes re-imports idempotent against the table's
 * `unique (source, source_id)` constraint. Optional fields are omitted (never
 * set to `undefined`) to satisfy `exactOptionalPropertyTypes`.
 */
export interface NormalizedItem {
  category: Category;
  source: ExternalProvider;
  sourceId: string;
  title: string;
  subtitle?: string;
  description?: string;
  imageUrl?: string;
  locationLat?: number;
  locationLng?: number;
  city?: string;
  region?: string;
  country?: string;
  metadata: Record<string, unknown>;
}

/** Join non-empty string parts with the Legible subtitle separator. */
export function joinSubtitle(parts: ReadonlyArray<string | undefined>): string | undefined {
  const present = parts.filter((p): p is string => typeof p === 'string' && p.length > 0);
  return present.length > 0 ? present.join(' · ') : undefined;
}

/** Extract a 4-digit year from a provider date string (e.g. `2024-03-01`). */
export function yearOf(date: string | undefined | null): string | undefined {
  if (!date) return undefined;
  const year = date.slice(0, 4);
  return /^\d{4}$/.test(year) ? year : undefined;
}

/**
 * A not-yet-imported external search candidate — the `external_item` subset of
 * the §18 `SearchResult` union. The Phase 6 `search` edge function maps these
 * into `external_item` results; tapping one imports via the Phase 3
 * `POST /items/import-external` (provider + externalId + category). Optional
 * fields are omitted (never `undefined`) to satisfy `exactOptionalPropertyTypes`.
 */
export interface ExternalSearchHit {
  provider: ExternalProvider;
  externalId: string;
  category: Category;
  title: string;
  subtitle?: string;
  imageUrl?: string;
}

/**
 * Project a {@link NormalizedItem} (what the by-id normalizers produce, and what
 * the search-by-query normalizers reuse per element) down to the search-result
 * candidate shape. Reuse keeps the search normalizers a thin map over the proven
 * by-id ones.
 */
export function normalizedToHit(item: NormalizedItem): ExternalSearchHit {
  return {
    provider: item.source,
    externalId: item.sourceId,
    category: item.category,
    title: item.title,
    ...(item.subtitle !== undefined ? { subtitle: item.subtitle } : {}),
    ...(item.imageUrl !== undefined ? { imageUrl: item.imageUrl } : {}),
  };
}
