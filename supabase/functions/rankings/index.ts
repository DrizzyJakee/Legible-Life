// `rankings` edge function entrypoint (Deno runtime). EXCLUDED from
// `tsc -p functions/tsconfig.json` (imports supabase-js). Mounted at
// /functions/v1/rankings, so the strip yields '/' for the collection. The
// typechecked handler logic lives in handlers.ts. Exercised by the manual
// `M-lists-e2e` check + the `test:functions-boot` smoke.

import { createClient } from 'npm:@supabase/supabase-js@2';

import {
  handleAddItems,
  handleCreate,
  handleDelete,
  handleGetDetail,
  handleHub,
  handleMakeMyVersion,
  handleReorder,
  handleUpdate,
} from './handlers.ts';
import { getUserFromRequest, makeRankingsCaptor, makeRankingsDbGateway } from './runtime.ts';
import type { RankingsContext } from './types.ts';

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
  const ctx: RankingsContext = {
    user,
    db: makeRankingsDbGateway(service),
    analytics: makeRankingsCaptor(),
  };

  const url = new URL(req.url);
  const path = url.pathname.replace(/^\/(functions\/v1\/)?rankings/, '') || '/';
  const method = req.method;

  if ((path === '/' || path === '') && method === 'POST') return handleCreate(ctx, req);
  if (path === '/hub' && method === 'GET') return handleHub(ctx, url);

  const reorderMatch = path.match(/^\/([^/]+)\/reorder$/);
  if (reorderMatch && method === 'PATCH') return handleReorder(ctx, req, reorderMatch[1]);
  const itemsMatch = path.match(/^\/([^/]+)\/items$/);
  if (itemsMatch && method === 'POST') return handleAddItems(ctx, req, itemsMatch[1]);
  const mmvMatch = path.match(/^\/([^/]+)\/make-my-version$/);
  if (mmvMatch && method === 'POST') return handleMakeMyVersion(ctx, mmvMatch[1]);

  const byId = path.match(/^\/([^/]+)$/);
  if (byId && method === 'GET') return handleGetDetail(ctx, byId[1]);
  if (byId && method === 'PATCH') return handleUpdate(ctx, req, byId[1]);
  if (byId && method === 'DELETE') return handleDelete(ctx, byId[1]);

  return notFound();
});
