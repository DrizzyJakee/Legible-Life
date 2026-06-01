// `social` edge-function handler logic (friends / follows / suggestions /
// blocks / mutes). Pure with respect to the runtime: shared @legible packages +
// the ports in ./types, returning Web `Response`. Typechecked by
// `tsc -p functions/tsconfig.json` (ACCEPTANCE P4u) — no `any`.
//
// Self-target rejection (you cannot friend/follow/block/mute yourself) is
// enforced here; block edge-cleanup + block-prevents-edge + race-collapse are
// DB-side safety nets (migrations 0021/0022). `first_friend_added` (O2) fires
// once, on the actor's first accepted friendship.

import { emitFirstFriendAdded } from '@legible/analytics';
import { AcceptFriendInputSchema, FriendRequestInputSchema } from '@legible/validators';

import type { SocialContext } from './types.ts';

function json(data: unknown, status = 200): Response {
  return new Response(JSON.stringify(data), {
    status,
    headers: { 'content-type': 'application/json' },
  });
}

function fail(status: number, message: string): Response {
  return json({ error: message }, status);
}

const noContent = (): Response => new Response(null, { status: 204 });

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

// --- friends ---------------------------------------------------------------

/** POST /friends/request */
export async function handleFriendRequest(ctx: SocialContext, req: Request): Promise<Response> {
  const user = ctx.user;
  if (!user) return fail(401, 'Authentication required.');
  const body: unknown = await req.json().catch(() => null);
  const parsed = FriendRequestInputSchema.safeParse(body);
  if (!parsed.success) return fail(400, 'Invalid friend request.');
  if (parsed.data.addresseeId === user.id) return fail(400, 'You cannot friend yourself.');
  const result = await ctx.db.upsertFriendRequest(user.id, parsed.data.addresseeId);
  return json({ created: result.created }, result.created ? 201 : 200);
}

/** POST /friends/accept — addressee only; emits first_friend_added once. */
export async function handleAcceptFriend(ctx: SocialContext, req: Request): Promise<Response> {
  const user = ctx.user;
  if (!user) return fail(401, 'Authentication required.');
  const body: unknown = await req.json().catch(() => null);
  const parsed = AcceptFriendInputSchema.safeParse(body);
  if (!parsed.success) return fail(400, 'Invalid accept request.');

  const fr = await ctx.db.getFriendship(parsed.data.friendshipId);
  if (!fr) return fail(404, 'Friend request not found.');
  if (fr.addresseeId !== user.id) return fail(403, 'Only the addressee can accept.');

  const isFirst = await ctx.db.isFirstAcceptedFriendship(user.id);
  const accepted = await ctx.db.acceptFriendship(fr.id);
  if (!accepted) return fail(404, 'Friend request not found.');
  if (isFirst) emitFirstFriendAdded(ctx.analytics, { friendId: fr.requesterId });
  return json(accepted, 200);
}

/** DELETE /friends/:id — reject / cancel / unfriend (participant only). */
export async function handleDeleteFriendship(ctx: SocialContext, id: string): Promise<Response> {
  const user = ctx.user;
  if (!user) return fail(401, 'Authentication required.');
  const ok = await ctx.db.deleteFriendship(id, user.id);
  if (!ok) return fail(404, 'Friend request not found.');
  return noContent();
}

/** GET /friends */
export async function handleListFriends(ctx: SocialContext): Promise<Response> {
  const user = ctx.user;
  if (!user) return fail(401, 'Authentication required.');
  return json(await ctx.db.listFriends(user.id), 200);
}

/** GET /friends/requests — incoming pending requests for the caller (addressee). */
export async function handleListRequests(ctx: SocialContext): Promise<Response> {
  const user = ctx.user;
  if (!user) return fail(401, 'Authentication required.');
  return json(await ctx.db.listIncomingRequests(user.id), 200);
}

// --- follows ---------------------------------------------------------------

/** POST /follows/:userId — idempotent; self-follow rejected. */
export async function handleFollow(ctx: SocialContext, userId: string): Promise<Response> {
  const user = ctx.user;
  if (!user) return fail(401, 'Authentication required.');
  if (!UUID_RE.test(userId)) return fail(400, 'Invalid user id.');
  if (userId === user.id) return fail(400, 'You cannot follow yourself.');
  await ctx.db.follow(user.id, userId);
  return noContent();
}

/** DELETE /follows/:userId — idempotent. */
export async function handleUnfollow(ctx: SocialContext, userId: string): Promise<Response> {
  const user = ctx.user;
  if (!user) return fail(401, 'Authentication required.');
  if (!UUID_RE.test(userId)) return fail(400, 'Invalid user id.');
  await ctx.db.unfollow(user.id, userId);
  return noContent();
}

/** DELETE /followers/:userId — remove a follower from the caller's audience. */
export async function handleRemoveFollower(ctx: SocialContext, userId: string): Promise<Response> {
  const user = ctx.user;
  if (!user) return fail(401, 'Authentication required.');
  if (!UUID_RE.test(userId)) return fail(400, 'Invalid user id.');
  if (userId === user.id) return fail(400, 'You cannot remove yourself as a follower.');
  await ctx.db.removeFollower(user.id, userId);
  return noContent();
}

/** GET /profiles/:username/followers */
export async function handleListProfileFollowers(
  ctx: SocialContext,
  username: string,
): Promise<Response> {
  const user = ctx.user;
  if (!user) return fail(401, 'Authentication required.');
  const profile = await ctx.db.getProfileByUsername(username);
  if (!profile) return fail(404, 'Profile not found.');
  return json(await ctx.db.listFollowers(profile.id, user.id), 200);
}

/** GET /profiles/:username/following */
export async function handleListProfileFollowing(
  ctx: SocialContext,
  username: string,
): Promise<Response> {
  const user = ctx.user;
  if (!user) return fail(401, 'Authentication required.');
  const profile = await ctx.db.getProfileByUsername(username);
  if (!profile) return fail(404, 'Profile not found.');
  return json(await ctx.db.listFollowing(profile.id, user.id), 200);
}

/** GET /following */
export async function handleListFollowing(ctx: SocialContext): Promise<Response> {
  const user = ctx.user;
  if (!user) return fail(401, 'Authentication required.');
  return json(await ctx.db.listFollowing(user.id, user.id), 200);
}

// --- suggestions -----------------------------------------------------------

/** GET /suggestions — ≤ 25 candidates (DB friend_suggestions function). */
export async function handleSuggestions(ctx: SocialContext): Promise<Response> {
  const user = ctx.user;
  if (!user) return fail(401, 'Authentication required.');
  return json(await ctx.db.suggestions(user.id, 25), 200);
}

// --- block / mute ----------------------------------------------------------

/** POST /blocks/:userId — block (DB trigger cleans up edges); self rejected. */
export async function handleBlock(ctx: SocialContext, userId: string): Promise<Response> {
  const user = ctx.user;
  if (!user) return fail(401, 'Authentication required.');
  if (!UUID_RE.test(userId)) return fail(400, 'Invalid user id.');
  if (userId === user.id) return fail(400, 'You cannot block yourself.');
  await ctx.db.block(user.id, userId);
  return noContent();
}

/** DELETE /blocks/:userId — unblock (does not restore edges). */
export async function handleUnblock(ctx: SocialContext, userId: string): Promise<Response> {
  const user = ctx.user;
  if (!user) return fail(401, 'Authentication required.');
  if (!UUID_RE.test(userId)) return fail(400, 'Invalid user id.');
  await ctx.db.unblock(user.id, userId);
  return noContent();
}

/** POST /mutes/:userId — one-way filter; self rejected; target not notified. */
export async function handleMute(ctx: SocialContext, userId: string): Promise<Response> {
  const user = ctx.user;
  if (!user) return fail(401, 'Authentication required.');
  if (!UUID_RE.test(userId)) return fail(400, 'Invalid user id.');
  if (userId === user.id) return fail(400, 'You cannot mute yourself.');
  await ctx.db.mute(user.id, userId);
  return noContent();
}

/** DELETE /mutes/:userId — unmute. */
export async function handleUnmute(ctx: SocialContext, userId: string): Promise<Response> {
  const user = ctx.user;
  if (!user) return fail(401, 'Authentication required.');
  if (!UUID_RE.test(userId)) return fail(400, 'Invalid user id.');
  await ctx.db.unmute(user.id, userId);
  return noContent();
}

/** GET /blocks — users the caller has blocked. */
export async function handleListBlocked(ctx: SocialContext): Promise<Response> {
  const user = ctx.user;
  if (!user) return fail(401, 'Authentication required.');
  return json(await ctx.db.listBlocked(user.id), 200);
}

/** GET /mutes — users the caller has muted. */
export async function handleListMuted(ctx: SocialContext): Promise<Response> {
  const user = ctx.user;
  if (!user) return fail(401, 'Authentication required.');
  return json(await ctx.db.listMuted(user.id), 200);
}
