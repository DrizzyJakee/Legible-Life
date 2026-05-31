// `media` edge function entrypoint (Deno runtime). EXCLUDED from
// `tsc -p functions/tsconfig.json` (see functions/tsconfig.json) because it
// imports Deno-only modules (supabase-js, an image library) that tsc cannot
// resolve. The typechecked handler logic lives in handlers.ts. This file is
// exercised by the manual `M-media-e2e` check via `supabase functions serve`.
//
// NOTE (M-media-e2e / B-storage-parity): running under `supabase functions
// serve` additionally requires the @legible/* package imports and the
// extensionless relative imports in handlers.ts/types.ts to be Deno-resolvable
// (import map already maps @legible/*; a small bundling/extension step may be
// needed for the relative imports). The automated gate (tsc + vitest + psql)
// does not depend on this file.

import { createClient } from 'npm:@supabase/supabase-js@2';

import { handleAttach } from './handlers.ts';
import { handleComplete } from './handlers.ts';
import { handleDeleteAsset } from './handlers.ts';
import { handleDeleteAttachment } from './handlers.ts';
import { handleGet } from './handlers.ts';
import { handleReorder } from './handlers.ts';
import { handleUploadUrl } from './handlers.ts';
import { makeImageProcessor } from './image.ts';
import { getUserFromRequest, makeDbGateway, makeStorageGateway } from './runtime.ts';
import type { MediaContext } from './types.ts';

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
  const ctx: MediaContext = {
    user,
    storage: makeStorageGateway(service),
    db: makeDbGateway(service),
    image: makeImageProcessor(),
  };

  const url = new URL(req.url);
  // Strip the function mount prefix so routes are relative to /media.
  const path = url.pathname.replace(/^\/(functions\/v1\/)?media/, '') || '/';
  const method = req.method;

  if (path === '/upload-url' && method === 'POST') return handleUploadUrl(ctx, req);
  if (path === '/complete' && method === 'POST') return handleComplete(ctx, req);
  if (path === '/attachments' && method === 'POST') return handleAttach(ctx, req);
  if (path === '/attachments/reorder' && method === 'PATCH') return handleReorder(ctx, req);

  const attachmentMatch = path.match(/^\/attachments\/([^/]+)$/);
  if (attachmentMatch && method === 'DELETE') {
    return handleDeleteAttachment(ctx, attachmentMatch[1]);
  }

  const byIdMatch = path.match(/^\/([^/]+)$/);
  if (byIdMatch && method === 'GET') return handleGet(ctx, byIdMatch[1]);
  if (byIdMatch && method === 'DELETE') return handleDeleteAsset(ctx, byIdMatch[1]);

  return notFound();
});
