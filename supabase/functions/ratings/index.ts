// `ratings` edge function entrypoint (Deno runtime). EXCLUDED from
// `tsc -p functions/tsconfig.json` (see functions/tsconfig.json) because it
// imports Deno-only modules (supabase-js). The typechecked handler logic lives
// in handlers.ts. Exercised by the manual `M-rate-e2e` check via
// `supabase functions serve`.

import { createClient } from 'npm:@supabase/supabase-js@2';

import { noopCaptor } from '@legible/analytics';

import { handleCreateRating, handleDeleteRating, handlePatchRating } from './handlers.ts';
import { getUserFromRequest, makeRatingsDbGateway } from './runtime.ts';
import type { RatingsContext } from './types.ts';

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
  const ctx: RatingsContext = {
    user,
    db: makeRatingsDbGateway(service),
    // No real PostHog SDK until Phase 12; rating_created goes to the no-op sink.
    analytics: noopCaptor,
  };

  const url = new URL(req.url);
  const path = url.pathname.replace(/^\/(functions\/v1\/)?ratings/, '') || '/';
  const method = req.method;

  if (path === '/' && method === 'POST') return handleCreateRating(ctx, req);

  const byIdMatch = path.match(/^\/([^/]+)$/);
  if (byIdMatch && method === 'PATCH') return handlePatchRating(ctx, req, byIdMatch[1]);
  if (byIdMatch && method === 'DELETE') return handleDeleteRating(ctx, byIdMatch[1]);

  return notFound();
});
