import { EXTERNAL_PROVIDER_VALUES } from '@legible/types';
import { z } from 'zod';

import { CategorySchema } from './category.ts';

export const ItemSchema = z.object({
  id: z.string().uuid(),
  category: CategorySchema,
  title: z.string(),
  subtitle: z.string().nullable(),
  description: z.string().nullable(),
  image_url: z.string().nullable(),
  source: z.string().nullable(),
  source_id: z.string().nullable(),
  canonical_key: z.string().nullable(),
  location_lat: z.number().nullable(),
  location_lng: z.number().nullable(),
  city: z.string().nullable(),
  region: z.string().nullable(),
  country: z.string().nullable(),
  metadata: z.record(z.unknown()),
  created_by: z.string().nullable(),
  created_at: z.string(),
  updated_at: z.string(),
});

/** External metadata provider allowlist (project §17). */
export const ExternalProviderSchema = z.enum(EXTERNAL_PROVIDER_VALUES);

/**
 * `POST /items/import-external` body (§18). Only a known provider + external id
 * + category — never a raw URL — so the edge function builds the provider
 * request from an allowlisted base (SSRF guard).
 */
export const ImportExternalItemRequestSchema = z.object({
  provider: ExternalProviderSchema,
  externalId: z.string().min(1),
  category: CategorySchema,
});

/** `POST /items/create-custom` body (§18). */
export const CreateCustomItemRequestSchema = z.object({
  category: CategorySchema,
  title: z.string().min(1),
  subtitle: z.string().optional(),
  description: z.string().optional(),
  imageUrl: z.string().url().optional(),
  locationLat: z.number().optional(),
  locationLng: z.number().optional(),
  city: z.string().optional(),
  region: z.string().optional(),
  country: z.string().optional(),
  metadata: z.record(z.unknown()).optional(),
});

/** Minimal local item-search result (the item subset of §18 `SearchResult`). */
export const ItemSearchResultSchema = z.object({
  id: z.string().uuid(),
  category: CategorySchema,
  title: z.string(),
  subtitle: z.string().optional(),
  imageUrl: z.string().optional(),
});
