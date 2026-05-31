// `accolades` edge function entrypoint (Deno runtime). EXCLUDED from
// `tsc -p functions/tsconfig.json` (imports supabase-js / Deno globals). Mounted
// at /functions/v1/accolades, so the strip yields '/me', '/me/:family', or
// '/user/:username'. The typechecked handler logic lives in handlers.ts.
// Exercised by `M-accolades-e2e` + `test:functions-boot`.

import { createClient } from 'npm:@supabase/supabase-js@2';

import {
  handleGetAccoladeDetail,
  handleGetMyAccolades,
  handleGetProfileAccolades,
} from './handlers.ts';
import { getUserFromRequest, makeAccoladesDbGateway } from './runtime.ts';
import type { AccoladesContext } from './types.ts';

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
  const ctx: AccoladesContext = { user, db: makeAccoladesDbGateway(service) };

  const url = new URL(req.url);
  const path = url.pathname.replace(/^\/(functions\/v1\/)?accolades/, '') || '/';
  const method = req.method;

  if (method === 'GET') {
    if (path === '/me' || path === '/me/') return handleGetMyAccolades(ctx);

    const detailMatch = path.match(/^\/me\/([^/]+)\/?$/);
    if (detailMatch) return handleGetAccoladeDetail(ctx, decodeURIComponent(detailMatch[1]));

    const userMatch = path.match(/^\/user\/([^/]+)\/?$/);
    if (userMatch) return handleGetProfileAccolades(ctx, decodeURIComponent(userMatch[1]));
  }

  return notFound();
});
