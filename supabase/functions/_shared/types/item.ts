import type { Category } from './category.ts';

/**
 * Item row from the `items` table. Field shapes mirror §10 (`items`).
 *
 * `metadata` is an open-ended JSON map for category-specific attributes
 * (TMDB runtime, Google Places business hours, etc.).
 */
export interface Item {
  id: string;
  category: Category;
  title: string;
  subtitle: string | null;
  description: string | null;
  image_url: string | null;
  source: string | null;
  source_id: string | null;
  canonical_key: string | null;
  location_lat: number | null;
  location_lng: number | null;
  city: string | null;
  region: string | null;
  country: string | null;
  metadata: Record<string, unknown>;
  created_by: string | null;
  created_at: string;
  updated_at: string;
}

/**
 * External metadata providers an item can be imported from (project §17). The
 * single source of truth for the provider allowlist; `@legible/providers` and
 * the import DTO both consume these values.
 */
export const EXTERNAL_PROVIDER_VALUES = [
  'tmdb',
  'google_books',
  'google_places',
  'spotify',
] as const;

export type ExternalProvider = (typeof EXTERNAL_PROVIDER_VALUES)[number];

/**
 * `POST /items/import-external` body (§18). Carries a provider + external id +
 * category — never an arbitrary URL — so the edge function builds the provider
 * request from an allowlisted base (SSRF guard).
 */
export interface ImportExternalItemRequest {
  provider: ExternalProvider;
  externalId: string;
  category: Category;
}

/**
 * `POST /items/create-custom` body (§18). The always-available fallback when
 * external search misses; the item is stored with `source = 'user_created'`.
 */
export interface CreateCustomItemRequest {
  category: Category;
  title: string;
  subtitle?: string;
  description?: string;
  imageUrl?: string;
  locationLat?: number;
  locationLng?: number;
  city?: string;
  region?: string;
  country?: string;
  metadata?: Record<string, unknown>;
}

/**
 * Minimal local item-search result (the item subset of §18 `SearchResult`).
 * Phase 3 ships title/subtitle trigram lookup for the `+` flow; the full
 * five-tab Search surface lands in Phase 6.
 */
export interface ItemSearchResult {
  id: string;
  category: Category;
  title: string;
  subtitle?: string;
  imageUrl?: string;
}
