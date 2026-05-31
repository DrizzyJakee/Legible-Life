// Concrete Supabase-backed + provider-fetch implementations of the search ports.
// EXCLUDED from `tsc -p functions/tsconfig.json` (Deno + supabase-js runtime
// only); exercised by the manual `M-search-e2e` / `M-search-external` checks.
// Types are intentionally loose here — the typechecked contract is in ./types.ts
// and ./handlers.ts. The relevance + visibility are done by the 0027 search_*
// SECURITY DEFINER SQL functions; this file rpc-calls them and hydrates ranking
// creator + preview items (the feed.runtime "SQL returns rows, runtime hydrates"
// pattern).

import { createClient } from 'npm:@supabase/supabase-js@2';

import type { Captor } from '@legible/analytics';
import {
  searchGoogleBooks,
  searchGooglePlaces,
  searchSpotify,
  searchTmdb,
} from '@legible/providers';
import type { ExternalSearchHit } from '@legible/providers';

import type { AuthedUser, ProviderSearcher, SearchDbGateway } from './types.ts';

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

/**
 * A captor that structured-logs the event. The event itself carries only
 * tab/queryLength/resultCount (never the raw query), so the log is PII-safe.
 * The real PostHog client is wired in Phase 12 behind the same Captor interface.
 */
export function makeSearchCaptor(): Captor {
  return {
    capture(event) {
      console.log(JSON.stringify({ analytics: event.name, ...event.properties }));
    },
  };
}

export function makeSearchDbGateway(client: SupabaseClient): SearchDbGateway {
  async function profilesByIds(ids: string[]): Promise<Map<string, any>> {
    const map = new Map<string, any>();
    const unique = [...new Set(ids)].filter(Boolean);
    if (unique.length === 0) return map;
    const { data } = await client
      .from('profiles')
      .select('id, username, display_name, avatar_url, is_creator')
      .in('id', unique);
    for (const p of data ?? []) map.set(p.id, p);
    return map;
  }

  function toPublicProfile(p: any): any {
    return {
      id: p.id,
      username: p.username,
      displayName: p.display_name,
      ...(p.avatar_url ? { avatarUrl: p.avatar_url } : {}),
      isCreator: !!p.is_creator,
      counts: { friends: 0, following: 0, ratings: 0, lists: 0 },
    };
  }

  function toItemResult(r: any): any {
    return {
      type: 'item',
      id: r.id,
      category: r.category,
      title: r.title,
      ...(r.subtitle ? { subtitle: r.subtitle } : {}),
      ...(r.image_url ? { imageUrl: r.image_url } : {}),
      ...(r.relevance != null ? { score: Number(r.relevance) } : {}),
    };
  }

  return {
    async searchPeople(viewer: string, q: string, limit: number): Promise<any> {
      const { data, error } = await client.rpc('search_people', { viewer, q, lim: limit });
      if (error) throw error;
      return ((data ?? []) as any[]).map((r) => ({
        type: 'person',
        id: r.id,
        username: r.username,
        displayName: r.display_name,
        ...(r.avatar_url ? { avatarUrl: r.avatar_url } : {}),
      }));
    },

    async searchLists(viewer: string, q: string, limit: number): Promise<any> {
      const { data, error } = await client.rpc('search_lists', { viewer, q, lim: limit });
      if (error) throw error;
      const rows = (data ?? []) as any[];
      const creators = await profilesByIds(rows.map((r) => r.user_id));
      const out: any[] = [];
      for (const r of rows) {
        const { data: ris } = await client
          .from('ranking_items')
          .select('item_id, position, items(id, title, image_url)')
          .eq('ranking_id', r.id)
          .order('position', { ascending: true })
          .limit(3);
        const previewItems = ((ris ?? []) as any[]).map((ri) => ({
          id: ri.items?.id ?? ri.item_id,
          title: ri.items?.title ?? '',
          ...(ri.items?.image_url ? { imageUrl: ri.items.image_url } : {}),
        }));
        out.push({
          type: 'ranking',
          id: r.id,
          title: r.title,
          creator: toPublicProfile(
            creators.get(r.user_id) ?? {
              id: r.user_id,
              username: 'unknown',
              display_name: 'Unknown',
              is_creator: false,
            },
          ),
          previewItems,
        });
      }
      return out;
    },

    async searchTitles(viewer: string, q: string, limit: number): Promise<any> {
      const { data, error } = await client.rpc('search_titles', { viewer, q, lim: limit });
      if (error) throw error;
      return ((data ?? []) as any[]).map(toItemResult);
    },

    async searchPlaces(viewer: string, q: string, limit: number): Promise<any> {
      const { data, error } = await client.rpc('search_places', { viewer, q, lim: limit });
      if (error) throw error;
      return ((data ?? []) as any[]).map(toItemResult);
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

export function makeProviderSearcher(env: ProviderEnv): ProviderSearcher {
  function toExternal(hits: ExternalSearchHit[]): any[] {
    return hits.map((h) => ({ type: 'external_item', ...h }));
  }
  return {
    async searchExternal(tab: 'titles' | 'places', q: string): Promise<any> {
      // Provider errors / absent keys degrade to [] — the local results already
      // rendered, so the external pass is best-effort (project I4 / RISKS).
      try {
        if (tab === 'places') {
          const res = await fetch(
            `https://maps.googleapis.com/maps/api/place/textsearch/json?query=${encodeURIComponent(q)}&key=${env.googlePlacesApiKey}`,
          );
          return toExternal(searchGooglePlaces(await res.json()));
        }
        const hits: ExternalSearchHit[] = [];
        const tmdbRes = await fetch(
          `https://api.themoviedb.org/3/search/movie?api_key=${env.tmdbApiKey}&query=${encodeURIComponent(q)}`,
        );
        hits.push(...searchTmdb(await tmdbRes.json(), 'movie'));
        const booksRes = await fetch(
          `https://www.googleapis.com/books/v1/volumes?q=${encodeURIComponent(q)}`,
        );
        hits.push(...searchGoogleBooks(await booksRes.json()));
        const token = await spotifyToken(env);
        const spotRes = await fetch(
          `https://api.spotify.com/v1/search?type=album,track&q=${encodeURIComponent(q)}`,
          { headers: { Authorization: `Bearer ${token}` } },
        );
        hits.push(...searchSpotify(await spotRes.json()));
        return toExternal(hits);
      } catch (_e) {
        return [];
      }
    },
  };
}
