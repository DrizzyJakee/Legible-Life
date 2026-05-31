// `feed` edge function entrypoint (Deno runtime). EXCLUDED from
// `tsc -p functions/tsconfig.json` (imports supabase-js). Mounted at
// /functions/v1/feed, so the strip yields '/' (the feed) and '/posts/:id'
// (post detail). Exercised by the manual `M-feed-e2e` check.

import { createClient } from 'npm:@supabase/supabase-js@2';

import { handleFeed, handleGetPost } from './handlers.ts';
import { getUserFromRequest, makeFeedDbGateway } from './runtime.ts';
import type { FeedContext } from './types.ts';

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
  const ctx: FeedContext = {
    user,
    db: makeFeedDbGateway(service),
  };

  const url = new URL(req.url);
  const path = url.pathname.replace(/^\/(functions\/v1\/)?feed/, '') || '/';
  const method = req.method;

  if ((path === '/' || path === '') && method === 'GET') return handleFeed(ctx, url);

  const postMatch = path.match(/^\/posts\/([^/]+)$/);
  if (postMatch && method === 'GET') return handleGetPost(ctx, postMatch[1]);

  return notFound();
});
