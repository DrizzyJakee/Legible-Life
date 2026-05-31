// `engagement` edge function entrypoint (Deno runtime). EXCLUDED from
// `tsc -p functions/tsconfig.json` (imports supabase-js). Mounted at
// /functions/v1/engagement → /comments, /reactions, /saves. Exercised by the
// manual `M-feed-e2e` check.

import { createClient } from 'npm:@supabase/supabase-js@2';

import { noopCaptor } from '@legible/analytics';

import {
  handleCreateComment,
  handleCreateReaction,
  handleCreateSave,
  handleDeleteComment,
  handleDeleteReaction,
  handleDeleteSave,
} from './handlers.ts';
import { getUserFromRequest, makeEngagementDbGateway } from './runtime.ts';
import type { EngagementContext } from './types.ts';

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
  const ctx: EngagementContext = {
    user,
    db: makeEngagementDbGateway(service),
    analytics: noopCaptor,
  };

  const url = new URL(req.url);
  const path = url.pathname.replace(/^\/(functions\/v1\/)?engagement/, '') || '/';
  const method = req.method;

  if (path === '/comments' && method === 'POST') return handleCreateComment(ctx, req);
  const commentDel = path.match(/^\/comments\/([^/]+)$/);
  if (commentDel && method === 'DELETE') return handleDeleteComment(ctx, commentDel[1]);

  if (path === '/reactions' && method === 'POST') return handleCreateReaction(ctx, req);
  if (path === '/reactions' && method === 'DELETE') return handleDeleteReaction(ctx, req);

  if (path === '/saves' && method === 'POST') return handleCreateSave(ctx, req);
  if (path === '/saves' && method === 'DELETE') return handleDeleteSave(ctx, req);

  return notFound();
});
