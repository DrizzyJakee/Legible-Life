// Concrete Supabase-backed + provider-fetch implementations of the items ports.
// EXCLUDED from `tsc -p functions/tsconfig.json` (Deno + supabase-js runtime
// only); exercised by the manual `M-provider-import` / `M-rate-e2e` checks.
// Types are intentionally loose here — the typechecked contract is in ./types.ts
// and ./handlers.ts.

import { createClient } from 'npm:@supabase/supabase-js@2';

import type { NormalizedItem } from '@legible/providers';
import type { Category, Item, ItemSearchResult } from '@legible/types';

import type {
  AuthedUser,
  CreateCustomItemInput,
  ItemsDbGateway,
  ProviderFetcher,
} from './types.ts';

type SupabaseClient = ReturnType<typeof createClient>;

export async function getUserFromRequest(
  req: Request,
  supabaseUrl: string,
  serviceKey: string,
): Promise<AuthedUser | null> {
  const authHeader = req.headers.get('Authorization');
  if (!authHeader) return null;
  const token = authHeader.replace(/^Bearer\s+/i, '');
  const client = createClient(supabaseUrl, serviceKey);
  const { data, error } = await client.auth.getUser(token);
  if (error || !data.user) return null;
  return { id: data.user.id };
}

function normalizedToRow(item: NormalizedItem): Record<string, unknown> {
  return {
    category: item.category,
    title: item.title,
    subtitle: item.subtitle ?? null,
    description: item.description ?? null,
    image_url: item.imageUrl ?? null,
    source: item.source,
    source_id: item.sourceId,
    location_lat: item.locationLat ?? null,
    location_lng: item.locationLng ?? null,
    city: item.city ?? null,
    region: item.region ?? null,
    country: item.country ?? null,
    metadata: item.metadata ?? {},
  };
}

export function makeItemsDbGateway(client: SupabaseClient): ItemsDbGateway {
  return {
    async searchItems(query: string, limit: number): Promise<ItemSearchResult[]> {
      // Wrap the value in double quotes and escape embedded `"`/`\` so commas,
      // parens, and operator tokens in the user query are treated as a literal
      // ilike pattern rather than PostgREST `.or()` filter syntax (injection guard).
      const escaped = query.replace(/[\\"]/g, (c) => `\\${c}`);
      const pattern = `"%${escaped}%"`;
      const { data, error } = await client
        .from('items')
        .select('id, category, title, subtitle, image_url')
        .or(`title.ilike.${pattern},subtitle.ilike.${pattern}`)
        .limit(limit);
      if (error) throw error;
      return ((data as Array<Record<string, unknown>> | null) ?? []).map((r) => ({
        id: r.id as string,
        category: r.category as Category,
        title: r.title as string,
        ...(r.subtitle != null ? { subtitle: r.subtitle as string } : {}),
        ...(r.image_url != null ? { imageUrl: r.image_url as string } : {}),
      }));
    },
    async getItem(id: string): Promise<Item | null> {
      const { data } = await client.from('items').select('*').eq('id', id).maybeSingle();
      return (data as Item | null) ?? null;
    },
    async upsertExternalItem(item: NormalizedItem): Promise<Item> {
      const { data, error } = await client
        .from('items')
        .upsert(normalizedToRow(item), { onConflict: 'source,source_id' })
        .select('*')
        .single();
      if (error || !data) throw error ?? new Error('upsertExternalItem failed');
      return data as Item;
    },
    async insertCustomItem(input: CreateCustomItemInput, ownerId: string): Promise<Item> {
      const { data, error } = await client
        .from('items')
        .insert({
          category: input.category,
          title: input.title,
          subtitle: input.subtitle ?? null,
          description: input.description ?? null,
          image_url: input.imageUrl ?? null,
          location_lat: input.locationLat ?? null,
          location_lng: input.locationLng ?? null,
          city: input.city ?? null,
          region: input.region ?? null,
          country: input.country ?? null,
          metadata: input.metadata ?? {},
          source: 'user_created',
          created_by: ownerId,
        })
        .select('*')
        .single();
      if (error || !data) throw error ?? new Error('insertCustomItem failed');
      return data as Item;
    },
  };
}

interface ProviderEnv {
  tmdbApiKey: string;
  googlePlacesApiKey: string;
  spotifyClientId: string;
  spotifyClientSecret: string;
}

async function spotifyToken(env: ProviderEnv): Promise<string> {
  const basic = btoa(`${env.spotifyClientId}:${env.spotifyClientSecret}`);
  const res = await fetch('https://accounts.spotify.com/api/token', {
    method: 'POST',
    headers: {
      Authorization: `Basic ${basic}`,
      'content-type': 'application/x-www-form-urlencoded',
    },
    body: 'grant_type=client_credentials',
  });
  const json = (await res.json()) as { access_token?: string };
  if (!json.access_token) throw new Error('Spotify token exchange failed');
  return json.access_token;
}

// Per-user Google Places call budget. The full daily cap + spend alert is an
// operational follow-up (RISKS "Google Places billing surprise"); this is the
// in-process guard so a single caller cannot fan out unbounded Places lookups.
const placesCallsThisInvocation = { n: 0 };
const PLACES_MAX_CALLS = 5;

export function makeProviderFetcher(env: ProviderEnv): ProviderFetcher {
  return {
    async fetchExternal(provider, externalId: string, category: Category): Promise<unknown> {
      if (provider === 'tmdb') {
        const kind = category === 'show' ? 'tv' : 'movie';
        const res = await fetch(
          `https://api.themoviedb.org/3/${kind}/${encodeURIComponent(externalId)}?api_key=${env.tmdbApiKey}`,
        );
        return res.json();
      }
      if (provider === 'google_books') {
        const res = await fetch(
          `https://www.googleapis.com/books/v1/volumes/${encodeURIComponent(externalId)}`,
        );
        return res.json();
      }
      if (provider === 'google_places') {
        if (placesCallsThisInvocation.n >= PLACES_MAX_CALLS) {
          throw new Error('Google Places per-invocation quota exceeded');
        }
        placesCallsThisInvocation.n += 1;
        const fields = 'place_id,name,formatted_address,geometry,types,address_components';
        const res = await fetch(
          `https://maps.googleapis.com/maps/api/place/details/json?place_id=${encodeURIComponent(externalId)}&fields=${fields}&key=${env.googlePlacesApiKey}`,
        );
        const body = (await res.json()) as { result?: unknown };
        return body.result ?? body;
      }
      // spotify
      const token = await spotifyToken(env);
      const kind = category === 'song' ? 'tracks' : 'albums';
      const res = await fetch(
        `https://api.spotify.com/v1/${kind}/${encodeURIComponent(externalId)}`,
        { headers: { Authorization: `Bearer ${token}` } },
      );
      return res.json();
    },
  };
}
