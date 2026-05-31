// `engagement` edge-function handler logic (comments / reactions / saves). Pure
// with respect to the runtime: shared @legible packages + the ports in ./types,
// returning Web `Response`. Typechecked by `tsc -p functions/tsconfig.json`
// (ACCEPTANCE P5o) — no `any`.
//
// Post-centric: likes/comments target the activity_event (the G4 notification is
// written by the DB trigger, not here). Idempotency, one-level depth, and the
// notification are DB-enforced; this layer validates, authorizes the target via
// can_view (in the gateway), emits the analytics events, and maps DB outcomes to
// HTTP.

import {
  emitCommentCreated,
  emitLikeCreated,
  emitSaveCreated,
  emitSaveFromFriendActivity,
  emitSaveFromList,
} from '@legible/analytics';
import {
  CreateCommentRequestSchema,
  ReactionRequestSchema,
  SaveRequestSchema,
} from '@legible/validators';

import type { EngagementContext } from './types.ts';

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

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

/** POST /comments */
export async function handleCreateComment(ctx: EngagementContext, req: Request): Promise<Response> {
  const user = ctx.user;
  if (!user) return fail(401, 'Authentication required.');
  const body: unknown = await req.json().catch(() => null);
  const parsed = CreateCommentRequestSchema.safeParse(body);
  if (!parsed.success) return fail(400, 'Invalid comment.');

  const result = await ctx.db.createComment({
    userId: user.id,
    targetType: parsed.data.targetType,
    targetId: parsed.data.targetId,
    body: parsed.data.body,
    clientToken: parsed.data.clientToken ?? null,
  });

  switch (result.status) {
    case 'created':
      emitCommentCreated(ctx.analytics, {
        activityEventId: result.activityEventId,
        isReply: result.isReply,
      });
      return json({ id: result.commentId }, 201);
    case 'duplicate':
      return json({ deduped: true }, 200);
    case 'depth_violation':
      return fail(409, 'Replies can only be one level deep.');
    case 'forbidden':
      return fail(403, 'You cannot comment on this post.');
    case 'not_found':
      return fail(404, 'Post not found.');
  }
}

/** DELETE /comments/:id */
export async function handleDeleteComment(ctx: EngagementContext, id: string): Promise<Response> {
  const user = ctx.user;
  if (!user) return fail(401, 'Authentication required.');
  if (!UUID_RE.test(id)) return fail(400, 'Invalid comment id.');
  const ok = await ctx.db.deleteComment(id, user.id);
  if (!ok) return fail(404, 'Comment not found.');
  return noContent();
}

/** POST /reactions */
export async function handleCreateReaction(
  ctx: EngagementContext,
  req: Request,
): Promise<Response> {
  const user = ctx.user;
  if (!user) return fail(401, 'Authentication required.');
  const body: unknown = await req.json().catch(() => null);
  const parsed = ReactionRequestSchema.safeParse(body);
  if (!parsed.success) return fail(400, 'Invalid reaction.');

  const result = await ctx.db.createReaction({
    userId: user.id,
    targetType: parsed.data.targetType,
    targetId: parsed.data.targetId,
  });

  switch (result.status) {
    case 'created':
      // Post likes are an O3 engagement event; comment hearts are not in the set.
      if (parsed.data.targetType === 'activity_event') {
        emitLikeCreated(ctx.analytics, {
          activityEventId: parsed.data.targetId,
          authorId: result.authorId ?? parsed.data.targetId,
        });
      }
      return json({ created: true }, 201);
    case 'duplicate':
      return json({ created: false }, 200);
    case 'forbidden':
      return fail(403, 'You cannot react to this.');
  }
}

/** DELETE /reactions — body { targetType, targetId } (toggle off). */
export async function handleDeleteReaction(
  ctx: EngagementContext,
  req: Request,
): Promise<Response> {
  const user = ctx.user;
  if (!user) return fail(401, 'Authentication required.');
  const body: unknown = await req.json().catch(() => null);
  const parsed = ReactionRequestSchema.safeParse(body);
  if (!parsed.success) return fail(400, 'Invalid reaction.');
  await ctx.db.deleteReaction(user.id, parsed.data.targetType, parsed.data.targetId);
  return noContent();
}

/** POST /saves */
export async function handleCreateSave(ctx: EngagementContext, req: Request): Promise<Response> {
  const user = ctx.user;
  if (!user) return fail(401, 'Authentication required.');
  const body: unknown = await req.json().catch(() => null);
  const parsed = SaveRequestSchema.safeParse(body);
  if (!parsed.success) return fail(400, 'Invalid save.');

  const sourceUserId = parsed.data.sourceUserId ?? null;
  const sourceActivityId = parsed.data.sourceActivityId ?? null;
  const sourceRankingId = parsed.data.sourceRankingId ?? null;

  const result = await ctx.db.createSave({
    userId: user.id,
    targetType: parsed.data.targetType,
    targetId: parsed.data.targetId,
    sourceUserId,
    sourceActivityId,
    sourceRankingId,
  });

  switch (result.status) {
    case 'created':
      emitSaveCreated(ctx.analytics, {
        targetType: parsed.data.targetType,
        targetId: parsed.data.targetId,
      });
      // Save-from-list (O4) takes precedence over friend-activity when the save
      // came from a list; both attribute the discovery loop, never raw text.
      if (result.attributedRankingId) {
        emitSaveFromList(ctx.analytics, {
          sourceRankingId: result.attributedRankingId,
          itemId: parsed.data.targetId,
        });
      } else if (sourceUserId && sourceActivityId) {
        emitSaveFromFriendActivity(ctx.analytics, {
          targetId: parsed.data.targetId,
          sourceUserId,
          sourceActivityId,
        });
      }
      return json({ created: true }, 201);
    case 'duplicate':
      return json({ created: false }, 200);
    case 'forbidden':
      return fail(403, 'You cannot save this.');
  }
}

/** DELETE /saves — body { targetType, targetId }. */
export async function handleDeleteSave(ctx: EngagementContext, req: Request): Promise<Response> {
  const user = ctx.user;
  if (!user) return fail(401, 'Authentication required.');
  const body: unknown = await req.json().catch(() => null);
  const parsed = SaveRequestSchema.safeParse(body);
  if (!parsed.success) return fail(400, 'Invalid save.');
  await ctx.db.deleteSave(user.id, parsed.data.targetType, parsed.data.targetId);
  return noContent();
}
