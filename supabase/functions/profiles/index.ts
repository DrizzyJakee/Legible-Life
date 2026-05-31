// `profiles` edge function entrypoint (Deno runtime). EXCLUDED from
// `tsc -p functions/tsconfig.json` (imports supabase-js). The typechecked
// handler logic lives in handlers.ts. Mounted at /functions/v1/profiles, so the
// strip yields /me, /me/profile, and /<username>. Exercised by `M-auth-e2e`.

import { createClient } from 'npm:@supabase/supabase-js@2';

import {
  handleCheckUsername,
  handleGetMe,
  handleGetProfileActivity,
  handleGetProfileByUsername,
  handlePatchProfile,
  handlePatchTasteTags,
  handlePatchTop5,
} from './handlers.ts';
import { getUserFromRequest, makeProfilesCaptor, makeProfilesDbGateway } from './runtime.ts';
import type { ProfilesContext } from './types.ts';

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
  const ctx: ProfilesContext = {
    user,
    db: makeProfilesDbGateway(service),
    analytics: makeProfilesCaptor(),
  };

  const url = new URL(req.url);
  const path = url.pathname.replace(/^\/(functions\/v1\/)?profiles/, '') || '/';
  const method = req.method;

  if (path === '/me' && method === 'GET') return handleGetMe(ctx);
  if (path === '/me/username-available' && method === 'GET') return handleCheckUsername(ctx, url);
  if (path === '/me/profile' && method === 'PATCH') return handlePatchProfile(ctx, req);
  if (path === '/me/top5' && method === 'PATCH') return handlePatchTop5(ctx, req);
  if (path === '/me/taste-tags' && method === 'PATCH') return handlePatchTasteTags(ctx, req);

  const activity = path.match(/^\/([^/]+)\/activity$/);
  if (activity && method === 'GET' && activity[1] !== 'me') {
    return handleGetProfileActivity(ctx, activity[1], url);
  }

  const byName = path.match(/^\/([^/]+)$/);
  if (byName && method === 'GET' && byName[1] !== 'me') {
    return handleGetProfileByUsername(ctx, byName[1]);
  }

  return notFound();
});
