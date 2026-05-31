// `search` edge function entrypoint (Deno runtime). EXCLUDED from
// `tsc -p functions/tsconfig.json` (imports supabase-js / fetch). Mounted at
// /functions/v1/search, so the strip yields '/' (the search). `?external=1` is
// the non-blocking provider second pass. The typechecked handler logic lives in
// handlers.ts. Exercised by the manual `M-search-e2e` / `M-search-external`.

import { createClient } from 'npm:@supabase/supabase-js@2';

import { handleSearch, handleSearchExternal } from './handlers.ts';
import {
  getUserFromRequest,
  makeProviderSearcher,
  makeSearchCaptor,
  makeSearchDbGateway,
} from './runtime.ts';
import type { SearchContext } from './types.ts';

declare const Deno: {
  env: { get(key: string): string | undefined };
  serve: (handler: (req: Request) => Response | Promise<Response>) => unknown;
};

const SUPABASE_URL = Deno.env.get('SUPABASE_URL') ?? '';
const SERVICE_KEY = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? '';

function notFound(): Response {
  return new Response(JSON.stringify({ error: 'Not found' }), {
    status: 404,
    headers: { 'content-type': 'application/json' },
  });
}

Deno.serve(async (req: Request): Promise<Response> => {
  const service = createClient(SUPABASE_URL, SERVICE_KEY);
  const user = await getUserFromRequest(req, SUPABASE_URL, SERVICE_KEY);
  const ctx: SearchContext = {
    user,
    db: makeSearchDbGateway(service),
    providers: makeProviderSearcher({
      tmdbApiKey: Deno.env.get('TMDB_API_KEY') ?? '',
      googlePlacesApiKey: Deno.env.get('GOOGLE_PLACES_API_KEY') ?? '',
      spotifyClientId: Deno.env.get('SPOTIFY_CLIENT_ID') ?? '',
      spotifyClientSecret: Deno.env.get('SPOTIFY_CLIENT_SECRET') ?? '',
    }),
    captor: makeSearchCaptor(),
  };

  const url = new URL(req.url);
  const path = url.pathname.replace(/^\/(functions\/v1\/)?search/, '') || '/';
  const method = req.method;

  if ((path === '/' || path === '') && method === 'GET') {
    if (url.searchParams.get('external') === '1') return handleSearchExternal(ctx, url);
    return handleSearch(ctx, url);
  }

  return notFound();
});
