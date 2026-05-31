// `notifications` edge function entrypoint (Deno runtime). EXCLUDED from
// `tsc -p functions/tsconfig.json` (imports supabase-js / Deno globals). Mounted
// at /functions/v1/notifications, so the strip yields '/', '/unread-count',
// '/:id/read', '/read-all', '/preferences', or '/push-token'. The typechecked
// handler logic lives in handlers.ts. Exercised by `M-notifications-e2e` +
// `test:functions-boot`.

import { createClient } from 'npm:@supabase/supabase-js@2';

import {
  handleGetPreferences,
  handleListNotifications,
  handleMarkAllRead,
  handleMarkRead,
  handleRegisterPushToken,
  handleUnreadCount,
  handleUpdatePreferences,
} from './handlers.ts';
import { getUserFromRequest, makeNotificationsDbGateway } from './runtime.ts';
import type { NotificationsContext } from './types.ts';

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
  const ctx: NotificationsContext = { user, db: makeNotificationsDbGateway(service) };

  const url = new URL(req.url);
  const path = url.pathname.replace(/^\/(functions\/v1\/)?notifications/, '') || '/';
  const method = req.method;

  if (method === 'GET') {
    if (path === '/' || path === '') {
      return handleListNotifications(
        ctx,
        url.searchParams.get('tab'),
        url.searchParams.get('cursor'),
      );
    }
    if (path === '/unread-count' || path === '/unread-count/') return handleUnreadCount(ctx);
    if (path === '/preferences' || path === '/preferences/') return handleGetPreferences(ctx);
  }

  if (method === 'PATCH') {
    if (path === '/read-all' || path === '/read-all/') return handleMarkAllRead(ctx);
    if (path === '/preferences' || path === '/preferences/')
      return handleUpdatePreferences(ctx, req);
    const readMatch = path.match(/^\/([^/]+)\/read\/?$/);
    if (readMatch) return handleMarkRead(ctx, decodeURIComponent(readMatch[1]));
  }

  if (method === 'PUT') {
    if (path === '/push-token' || path === '/push-token/') return handleRegisterPushToken(ctx, req);
  }

  return notFound();
});
