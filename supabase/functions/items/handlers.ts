// `items` edge-function handler logic. Pure with respect to the runtime: it uses
// the shared @legible packages and the ports in ./types, and returns Web
// `Response` objects. Typechecked by `tsc -p functions/tsconfig.json`
// (ACCEPTANCE P3p) — no `any`, no Deno-only imports.

import {
  normalizeGoogleBooks,
  normalizeGooglePlaces,
  normalizeSpotify,
  normalizeTmdb,
} from '@legible/providers';
import type {
  GoogleBooksVolume,
  GooglePlace,
  NormalizedItem,
  SpotifyPayload,
  TmdbPayload,
} from '@legible/providers';
import type { Category, ExternalProvider } from '@legible/types';
import {
  CreateCustomItemRequestSchema,
  ImportExternalItemRequestSchema,
} from '@legible/validators';

import type { ItemsContext } from './types.ts';

const SEARCH_LIMIT = 20;

function json(data: unknown, status = 200): Response {
  return new Response(JSON.stringify(data), {
    status,
    headers: { 'content-type': 'application/json' },
  });
}

function fail(status: number, message: string): Response {
  return json({ error: message }, status);
}

/** Categories each provider can legitimately produce. */
const PROVIDER_CATEGORIES: Record<ExternalProvider, ReadonlyArray<Category>> = {
  tmdb: ['movie', 'show'],
  google_books: ['book'],
  google_places: ['restaurant', 'bar', 'place'],
  spotify: ['album', 'song'],
};

function providerSupportsCategory(provider: ExternalProvider, category: Category): boolean {
  return PROVIDER_CATEGORIES[provider].includes(category);
}

/** Normalize an already-fetched provider payload for the given provider + category. */
function normalizeForProvider(
  provider: ExternalProvider,
  category: Category,
  payload: unknown,
): NormalizedItem {
  if (provider === 'tmdb') {
    return normalizeTmdb(payload as TmdbPayload, category === 'show' ? 'tv' : 'movie');
  }
  if (provider === 'google_books') {
    return normalizeGoogleBooks(payload as GoogleBooksVolume);
  }
  if (provider === 'google_places') {
    return normalizeGooglePlaces(payload as GooglePlace);
  }
  return normalizeSpotify(payload as SpotifyPayload, category === 'song' ? 'track' : 'album');
}

/** GET /items/search?q= — minimal local trigram search (Phase 6 owns full /search). */
export async function handleSearch(ctx: ItemsContext, url: URL): Promise<Response> {
  if (!ctx.user) return fail(401, 'Authentication required.');
  const q = (url.searchParams.get('q') ?? '').trim();
  if (q.length === 0) return json([], 200);
  const results = await ctx.db.searchItems(q, SEARCH_LIMIT);
  return json(results, 200);
}

/** GET /items/:id */
export async function handleGetItem(ctx: ItemsContext, id: string): Promise<Response> {
  if (!ctx.user) return fail(401, 'Authentication required.');
  const item = await ctx.db.getItem(id);
  if (!item) return fail(404, 'Item not found.');
  return json(item, 200);
}

/** POST /items/import-external — allowlisted provider import, idempotent upsert. */
export async function handleImportExternal(ctx: ItemsContext, req: Request): Promise<Response> {
  if (!ctx.user) return fail(401, 'Authentication required.');

  const body: unknown = await req.json().catch(() => null);
  const parsed = ImportExternalItemRequestSchema.safeParse(body);
  // The provider enum is the SSRF guard: only known providers are accepted, and
  // the runtime builds the request URL from an allowlisted base — never caller input.
  if (!parsed.success) return fail(400, 'Invalid import request (unknown provider or category).');
  const { provider, externalId, category } = parsed.data;
  if (!providerSupportsCategory(provider, category)) {
    return fail(400, `Provider ${provider} does not support category ${category}.`);
  }

  const payload = await ctx.providers.fetchExternal(provider, externalId, category);
  const normalized = normalizeForProvider(provider, category, payload);
  const item = await ctx.db.upsertExternalItem(normalized);
  return json(item, 200);
}

/** POST /items/create-custom — always-available user_created fallback. */
export async function handleCreateCustom(ctx: ItemsContext, req: Request): Promise<Response> {
  const user = ctx.user;
  if (!user) return fail(401, 'Authentication required.');

  const body: unknown = await req.json().catch(() => null);
  const parsed = CreateCustomItemRequestSchema.safeParse(body);
  if (!parsed.success) return fail(400, 'Invalid create-custom request.');

  const item = await ctx.db.insertCustomItem(parsed.data, user.id);
  return json(item, 201);
}
