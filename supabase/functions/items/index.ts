// `items` edge function entrypoint (Deno runtime). EXCLUDED from
// `tsc -p functions/tsconfig.json` (see functions/tsconfig.json) because it
// imports Deno-only modules (supabase-js, fetch). The typechecked handler logic
// lives in handlers.ts. Exercised by the manual `M-provider-import` /
// `M-rate-e2e` checks via `supabase functions serve`.

import { createClient } from 'npm:@supabase/supabase-js@2';

import {
  handleCreateCustom,
  handleGetItem,
  handleImportExternal,
  handleSearch,
} from './handlers.ts';
import { getUserFromRequest, makeItemsDbGateway, makeProviderFetcher } from './runtime.ts';
import type { ItemsContext } from './types.ts';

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
  const ctx: ItemsContext = {
    user,
    db: makeItemsDbGateway(service),
    providers: makeProviderFetcher({
      tmdbApiKey: Deno.env.get('TMDB_API_KEY') ?? '',
      googlePlacesApiKey: Deno.env.get('GOOGLE_PLACES_API_KEY') ?? '',
      spotifyClientId: Deno.env.get('SPOTIFY_CLIENT_ID') ?? '',
      spotifyClientSecret: Deno.env.get('SPOTIFY_CLIENT_SECRET') ?? '',
    }),
  };

  const url = new URL(req.url);
  const path = url.pathname.replace(/^\/(functions\/v1\/)?items/, '') || '/';
  const method = req.method;

  if (path === '/search' && method === 'GET') return handleSearch(ctx, url);
  if (path === '/import-external' && method === 'POST') return handleImportExternal(ctx, req);
  if (path === '/create-custom' && method === 'POST') return handleCreateCustom(ctx, req);

  const byIdMatch = path.match(/^\/([^/]+)$/);
  if (byIdMatch && method === 'GET') return handleGetItem(ctx, byIdMatch[1]);

  return notFound();
});
