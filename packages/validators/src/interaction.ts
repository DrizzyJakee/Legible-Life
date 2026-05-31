import {
  COMMENT_TARGET_TYPES,
  MAX_COMMENT_LENGTH,
  REACTION_TARGET_TYPES,
  SAVE_TARGET_TYPES,
} from '@legible/types';
import { z } from 'zod';

/** Target a comment can hang off (post, or a top-level comment for a reply). */
export const CommentTargetTypeSchema = z.enum(COMMENT_TARGET_TYPES);

/**
 * `POST /comments` body. Body is non-empty and capped at
 * {@link MAX_COMMENT_LENGTH}; `targetId` is the post (top-level) or parent
 * comment (reply) id. Reply-to-reply depth is rejected server-side (G3).
 */
export const CreateCommentRequestSchema = z.object({
  targetType: CommentTargetTypeSchema,
  targetId: z.string().uuid(),
  body: z.string().trim().min(1).max(MAX_COMMENT_LENGTH),
  clientToken: z.string().uuid().optional(),
});

/** Target a reaction can hang off (a post "like" or a comment "heart"). */
export const ReactionTargetTypeSchema = z.enum(REACTION_TARGET_TYPES);

/** `POST /reactions` body. `reactionType` defaults to `like` (only kind in MVP). */
export const ReactionRequestSchema = z.object({
  targetType: ReactionTargetTypeSchema,
  targetId: z.string().uuid(),
  reactionType: z.literal('like').optional(),
});

/** Target a save can hang off (an `item` for rating posts, a `ranking` for lists). */
export const SaveTargetTypeSchema = z.enum(SAVE_TARGET_TYPES);

/**
 * `POST /saves` body. When saving from a friend's post, `sourceUserId` (author)
 * and `sourceActivityId` (the activity event) are recorded for discovery-loop
 * attribution (G5). When saving an item from a list, the client sends
 * `sourceRankingId` and the server derives the other two server-side (project
 * H3/O4 `save_from_list`).
 */
export const SaveRequestSchema = z.object({
  targetType: SaveTargetTypeSchema,
  targetId: z.string().uuid(),
  sourceUserId: z.string().uuid().optional(),
  sourceActivityId: z.string().uuid().optional(),
  sourceRankingId: z.string().uuid().optional(),
});
