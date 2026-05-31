// Runtime ports for the `engagement` edge function (comments / reactions /
// saves, POST + DELETE). Pure types so handlers.ts typechecks under
// `tsc -p functions/tsconfig.json` (ACCEPTANCE P5o) — no `any`. Idempotency
// (unique constraints + client_token), one-level depth, and the exactly-one
// notification are enforced by the DB (migrations 0010/0024); the gateway
// surfaces the outcome as a discriminated result the handler maps to HTTP.

import type { Captor } from '@legible/analytics';
import type { ReactionTargetType, SaveTargetType } from '@legible/types';

export interface AuthedUser {
  id: string;
}

export type CreateCommentResult =
  | { status: 'created'; commentId: string; activityEventId: string; isReply: boolean }
  | { status: 'duplicate' }
  | { status: 'depth_violation' }
  | { status: 'forbidden' }
  | { status: 'not_found' };

export type CreateReactionResult =
  | { status: 'created'; authorId: string | null }
  | { status: 'duplicate' }
  | { status: 'forbidden' };

export type CreateSaveResult =
  // `attributedRankingId` is set when the save derived list attribution from a
  // sourceRankingId (project H3/O4 save_from_list) — drives the analytics emit.
  | { status: 'created'; attributedRankingId: string | null }
  | { status: 'duplicate' }
  | { status: 'forbidden' };

export interface CreateCommentArgs {
  userId: string;
  targetType: 'activity_event' | 'comment';
  targetId: string;
  body: string;
  clientToken: string | null;
}

export interface CreateReactionArgs {
  userId: string;
  targetType: ReactionTargetType;
  targetId: string;
}

export interface CreateSaveArgs {
  userId: string;
  targetType: SaveTargetType;
  targetId: string;
  sourceUserId: string | null;
  sourceActivityId: string | null;
  // When saving an item from a list, the runtime derives source_user_id +
  // source_activity_id from this ranking server-side (never trusts the client).
  sourceRankingId: string | null;
}

export interface EngagementDbGateway {
  createComment(args: CreateCommentArgs): Promise<CreateCommentResult>;
  /** Soft-delete (deleted_at); true iff a row owned by `userId` was deleted. */
  deleteComment(id: string, userId: string): Promise<boolean>;
  createReaction(args: CreateReactionArgs): Promise<CreateReactionResult>;
  deleteReaction(userId: string, targetType: ReactionTargetType, targetId: string): Promise<void>;
  createSave(args: CreateSaveArgs): Promise<CreateSaveResult>;
  deleteSave(userId: string, targetType: SaveTargetType, targetId: string): Promise<void>;
}

export interface EngagementContext {
  user: AuthedUser | null;
  db: EngagementDbGateway;
  analytics: Captor;
}
