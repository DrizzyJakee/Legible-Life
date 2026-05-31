// Runtime ports for the `items` edge function. Pure types so the handler logic
// (handlers.ts) typechecks under `tsc -p functions/tsconfig.json` (ACCEPTANCE
// P3p). The concrete Deno / supabase-js / provider-fetch implementations live
// in the tsc-excluded index.ts and runtime.ts.

import type { NormalizedItem } from '@legible/providers';
import type { Category, ExternalProvider, Item, ItemSearchResult } from '@legible/types';

export interface AuthedUser {
  id: string;
}

/**
 * Parsed create-custom input. Optionals are explicitly `| undefined` to match
 * the Zod schema's `z.infer` (which differs from the `exactOptionalPropertyTypes`
 * hand DTO in `@legible/types`); the handler passes `parsed.data` straight in.
 */
export interface CreateCustomItemInput {
  category: Category;
  title: string;
  subtitle?: string | undefined;
  description?: string | undefined;
  imageUrl?: string | undefined;
  locationLat?: number | undefined;
  locationLng?: number | undefined;
  city?: string | undefined;
  region?: string | undefined;
  country?: string | undefined;
  metadata?: Record<string, unknown> | undefined;
}

/** Fetches a raw payload from an external provider (allowlisted base URL only). */
export interface ProviderFetcher {
  fetchExternal(
    provider: ExternalProvider,
    externalId: string,
    category: Category,
  ): Promise<unknown>;
}

export interface ItemsDbGateway {
  /** Minimal trigram search over items.title / items.subtitle. */
  searchItems(query: string, limit: number): Promise<ItemSearchResult[]>;
  getItem(id: string): Promise<Item | null>;
  /** Upsert on the (source, source_id) unique key — idempotent re-import. */
  upsertExternalItem(item: NormalizedItem): Promise<Item>;
  insertCustomItem(input: CreateCustomItemInput, ownerId: string): Promise<Item>;
}

export interface ItemsContext {
  user: AuthedUser | null;
  db: ItemsDbGateway;
  providers: ProviderFetcher;
}
