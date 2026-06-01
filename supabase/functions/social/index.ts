// `social` edge function entrypoint (Deno runtime). EXCLUDED from
// `tsc -p functions/tsconfig.json` (imports supabase-js). Mounted at
// /functions/v1/social, so the strip yields /friends*, /following,
// /suggestions, /follows/:id, /blocks/:id, /mutes/:id. Exercised by
// `M-auth-e2e` / `M-block-mute-e2e`.

import { createClient } from 'npm:@supabase/supabase-js@2';

import { noopCaptor } from '@legible/analytics';

import {
  handleAcceptFriend,
  handleBlock,
  handleDeleteFriendship,
  handleFollow,
  handleFriendRequest,
  handleListBlocked,
  handleListProfileFollowers,
  handleListProfileFollowing,
  handleListFollowing,
  handleListFriends,
  handleListMuted,
  handleListRequests,
  handleMute,
  handleRemoveFollower,
  handleSuggestions,
  handleUnblock,
  handleUnfollow,
  handleUnmute,
} from './handlers.ts';
import { getUserFromRequest, makeSocialDbGateway } from './runtime.ts';
import type { SocialContext } from './types.ts';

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
  const ctx: SocialContext = {
    user,
    db: makeSocialDbGateway(service),
    analytics: noopCaptor,
  };

  const url = new URL(req.url);
  const path = url.pathname.replace(/^\/(functions\/v1\/)?social/, '') || '/';
  const method = req.method;

  if (path === '/friends/request' && method === 'POST') return handleFriendRequest(ctx, req);
  if (path === '/friends/accept' && method === 'POST') return handleAcceptFriend(ctx, req);
  if (path === '/friends/requests' && method === 'GET') return handleListRequests(ctx);
  if (path === '/friends' && method === 'GET') return handleListFriends(ctx);
  if (path === '/following' && method === 'GET') return handleListFollowing(ctx);
  if (path === '/suggestions' && method === 'GET') return handleSuggestions(ctx);

  const profileFollowers = path.match(/^\/profiles\/([^/]+)\/followers$/);
  if (profileFollowers && method === 'GET')
    return handleListProfileFollowers(ctx, decodeURIComponent(profileFollowers[1]));

  const profileFollowing = path.match(/^\/profiles\/([^/]+)\/following$/);
  if (profileFollowing && method === 'GET')
    return handleListProfileFollowing(ctx, decodeURIComponent(profileFollowing[1]));

  const friendDel = path.match(/^\/friends\/([^/]+)$/);
  if (friendDel && method === 'DELETE') return handleDeleteFriendship(ctx, friendDel[1]);

  const followM = path.match(/^\/follows\/([^/]+)$/);
  if (followM && method === 'POST') return handleFollow(ctx, followM[1]);
  if (followM && method === 'DELETE') return handleUnfollow(ctx, followM[1]);

  const followerM = path.match(/^\/followers\/([^/]+)$/);
  if (followerM && method === 'DELETE') return handleRemoveFollower(ctx, followerM[1]);

  if (path === '/blocks' && method === 'GET') return handleListBlocked(ctx);
  if (path === '/mutes' && method === 'GET') return handleListMuted(ctx);

  const blockM = path.match(/^\/blocks\/([^/]+)$/);
  if (blockM && method === 'POST') return handleBlock(ctx, blockM[1]);
  if (blockM && method === 'DELETE') return handleUnblock(ctx, blockM[1]);

  const muteM = path.match(/^\/mutes\/([^/]+)$/);
  if (muteM && method === 'POST') return handleMute(ctx, muteM[1]);
  if (muteM && method === 'DELETE') return handleUnmute(ctx, muteM[1]);

  return notFound();
});
