// Concrete Supabase-backed implementation of the engagement ports. EXCLUDED from
// `tsc -p functions/tsconfig.json` (Deno + supabase-js); exercised by the manual
// `M-feed-e2e` check. The one-level depth guard, the exactly-one notification,
// and stats are DB triggers (migrations 0024/0019); idempotency is the unique
// constraints (0010) + the client_token partial index (0024). This file just
// authorizes the target (can_view_target) and writes, mapping DB errors to the
// typed result. Types are intentionally loose — the contract is in ./types.ts.

import { createClient } from 'npm:@supabase/supabase-js@2';

import { dispatchPushes } from '../notifications/runtime.ts';
import type {
  AuthedUser,
  CreateCommentArgs,
  CreateReactionArgs,
  CreateSaveArgs,
  EngagementDbGateway,
} from './types.ts';

type SupabaseClient = ReturnType<typeof createClient>;

const UNIQUE_VIOLATION = '23505';

/**
 * Best-effort synchronous accolade recalc for the affected user (project K2,
 * Phase 9). For a save the affected user is the saved-content owner
 * (`source_user_id`) — Trusted Reviewer / Hidden Gem credit saves *received*. A
 * failure must NOT fail the save.
 */
async function recalcAccolades(client: SupabaseClient, userId: string): Promise<void> {
  try {
    await client.rpc('recalculate_accolades', { p_user: userId });
  } catch (_e) {
    // swallow — the save already committed.
  }
  // Phase 10: drain any accolade_earned push the recalc just created (project L3).
  await dispatchPushes(client, userId);
}

export async function getUserFromRequest(
  req: Request,
  supabaseUrl: string,
  serviceKey: string,
): Promise<AuthedUser | null> {
  const authHeader = req.headers.get('Authorization');
  if (!authHeader) return null;
  const token = authHeader.replace(/^Bearer\s+/i, '');
  const client = createClient(supabaseUrl, serviceKey);
  const { data, error } = await client.auth.getUser(token);
  if (error || !data.user) return null;
  return { id: data.user.id };
}

export function makeEngagementDbGateway(client: SupabaseClient): EngagementDbGateway {
  async function canViewTarget(
    viewer: string,
    targetType: string,
    targetId: string,
  ): Promise<boolean> {
    const { data } = await client.rpc('can_view_target', {
      viewer,
      p_target_type: targetType,
      p_target_id: targetId,
    });
    return data === true;
  }

  async function targetOwner(targetType: string, targetId: string): Promise<string | null> {
    const { data } = await client.rpc('target_owner', {
      p_target_type: targetType,
      p_target_id: targetId,
    });
    return (data as string | null) ?? null;
  }

  return {
    async createComment(args: CreateCommentArgs): Promise<any> {
      if (!(await canViewTarget(args.userId, args.targetType, args.targetId))) {
        return { status: 'forbidden' };
      }
      const isReply = args.targetType === 'comment';
      const row: Record<string, unknown> = {
        user_id: args.userId,
        // For a reply the BEFORE-INSERT depth trigger rewrites target_type/target_id
        // to the parent's root post; for a top-level comment they are the event.
        target_type: args.targetType,
        target_id: args.targetId,
        body: args.body,
        ...(isReply ? { parent_comment_id: args.targetId } : {}),
        ...(args.clientToken ? { client_token: args.clientToken } : {}),
      };
      const { data, error } = await client
        .from('comments')
        .insert(row)
        .select('id, target_id, target_type, parent_comment_id')
        .single();
      if (error) {
        if (error.code === UNIQUE_VIOLATION) return { status: 'duplicate' };
        // the depth guard raises P0001 with a 'one level deep' message
        if (/one level deep/i.test(error.message ?? '')) return { status: 'depth_violation' };
        if (/not found/i.test(error.message ?? '')) return { status: 'not_found' };
        throw error;
      }
      // Phase 10: the notify_on_comment trigger just created a `comment`
      // notification for the (post-depth-rewrite) target owner — push it (L3).
      const owner = await targetOwner(data.target_type, data.target_id);
      if (owner && owner !== args.userId) await dispatchPushes(client, owner);
      return {
        status: 'created',
        commentId: data.id,
        activityEventId: data.target_id,
        isReply: data.parent_comment_id != null,
      };
    },

    async deleteComment(id: string, userId: string): Promise<boolean> {
      const { data } = await client
        .from('comments')
        .update({ deleted_at: new Date().toISOString() })
        .eq('id', id)
        .eq('user_id', userId)
        .is('deleted_at', null)
        .select('id');
      return Array.isArray(data) && data.length > 0;
    },

    async createReaction(args: CreateReactionArgs): Promise<any> {
      if (!(await canViewTarget(args.userId, args.targetType, args.targetId))) {
        return { status: 'forbidden' };
      }
      const { error } = await client.from('reactions').insert({
        user_id: args.userId,
        target_type: args.targetType,
        target_id: args.targetId,
        reaction_type: 'like',
      });
      if (error) {
        if (error.code === UNIQUE_VIOLATION) return { status: 'duplicate' };
        throw error;
      }
      const authorId =
        args.targetType === 'activity_event'
          ? await targetOwner(args.targetType, args.targetId)
          : null;
      return { status: 'created', authorId };
    },

    async deleteReaction(userId: string, targetType: string, targetId: string): Promise<void> {
      await client
        .from('reactions')
        .delete()
        .eq('user_id', userId)
        .eq('target_type', targetType)
        .eq('target_id', targetId)
        .eq('reaction_type', 'like');
    },

    async createSave(args: CreateSaveArgs): Promise<any> {
      // Item saves are catalog-level (always allowed); ranking saves are gated.
      if (args.targetType === 'ranking') {
        if (!(await canViewTarget(args.userId, 'ranking', args.targetId))) {
          return { status: 'forbidden' };
        }
      }

      let sourceUserId = args.sourceUserId;
      let sourceActivityId = args.sourceActivityId;
      let attributedRankingId: string | null = null;

      if (args.sourceRankingId && args.targetType === 'item') {
        // Save-from-list (project H3/O4): attribution is derived SERVER-SIDE by the
        // `list_save_source` SQL function — the list creator + the list's
        // created_list event, or NULLs when the viewer can't see the ranking — so
        // a forged client source can never be honored (closes
        // B-save-attribution-server-derive for the list path). Drop the client's
        // values unconditionally first.
        sourceUserId = null;
        sourceActivityId = null;
        const { data } = await client.rpc('list_save_source', {
          p_viewer: args.userId,
          p_ranking_id: args.sourceRankingId,
        });
        const row = Array.isArray(data) ? data[0] : data;
        if (row && row.source_user_id && row.source_activity_id) {
          sourceUserId = row.source_user_id;
          sourceActivityId = row.source_activity_id;
          attributedRankingId = args.sourceRankingId;
        }
      } else if (sourceActivityId) {
        // Friend-activity save: only keep a source the saver can actually see.
        const ok = await canViewTarget(args.userId, 'activity_event', sourceActivityId);
        if (!ok) {
          sourceUserId = null;
          sourceActivityId = null;
        }
      }

      const { error } = await client.from('saves').insert({
        user_id: args.userId,
        target_type: args.targetType,
        target_id: args.targetId,
        ...(sourceUserId ? { source_user_id: sourceUserId } : {}),
        ...(sourceActivityId ? { source_activity_id: sourceActivityId } : {}),
      });
      if (error) {
        if (error.code === UNIQUE_VIOLATION) return { status: 'duplicate' };
        throw error;
      }
      // Recalc the saved-content owner's accolades (saves received → Trusted
      // Reviewer / Hidden Gem Finder). A self-save credits no one.
      if (sourceUserId && sourceUserId !== args.userId) {
        await recalcAccolades(client, sourceUserId);
      }
      return { status: 'created', attributedRankingId };
    },

    async deleteSave(userId: string, targetType: string, targetId: string): Promise<void> {
      await client
        .from('saves')
        .delete()
        .eq('user_id', userId)
        .eq('target_type', targetType)
        .eq('target_id', targetId);
    },
  };
}
