/**
 * Request DTOs for the `engagement` edge function (comments / reactions /
 * saves). Shapes follow agentic context §18 "Comments, Likes, Saves". Likes and
 * comments are **post-centric** — they target the `activity_event` — so feed +
 * post-detail counts/viewerState are uniform across rating/list/accolade cards
 * (scope decision 3). Comment hearts target the `comment` (G6); saves target the
 * underlying `item` / `ranking` (G5).
 */

/** Target types a comment can hang off: the post, or a top-level comment (reply). */
export const COMMENT_TARGET_TYPES = ['activity_event', 'comment'] as const;
export type CommentTargetType = (typeof COMMENT_TARGET_TYPES)[number];

/** Max comment body length (server-enforced). */
export const MAX_COMMENT_LENGTH = 2000;

/**
 * `POST /comments` body. A top-level comment targets `activity_event` (the
 * post); a reply targets `comment` with the parent comment's id. The server
 * rejects a reply whose target is itself a reply (one level deep, project G3)
 * and inherits the root post as the new row's resolved target. `clientToken`
 * makes the POST idempotent against double-submits (project G2).
 */
export interface CreateCommentRequest {
  targetType: CommentTargetType;
  targetId: string;
  body: string;
  clientToken?: string;
}

/** Target types a reaction can hang off: a post (a "like") or a comment (a heart). */
export const REACTION_TARGET_TYPES = ['activity_event', 'comment'] as const;
export type ReactionTargetType = (typeof REACTION_TARGET_TYPES)[number];

/**
 * `POST /reactions` body. Idempotent via the `reactions` unique constraint
 * (project G2). `reactionType` defaults to `like` (the only kind in MVP).
 */
export interface ReactionRequest {
  targetType: ReactionTargetType;
  targetId: string;
  reactionType?: 'like';
}

/** Target types a save can hang off: an `item` (rating posts) or a `ranking` (list posts). */
export const SAVE_TARGET_TYPES = ['item', 'ranking'] as const;
export type SaveTargetType = (typeof SAVE_TARGET_TYPES)[number];

/**
 * `POST /saves` body. Idempotent via the `saves` unique constraint. When saving
 * from a friend's post, `sourceUserId` (the post author) and `sourceActivityId`
 * (the activity event) are recorded for the discovery-loop attribution (G5).
 *
 * When saving an item **from a list** (project H3 save-each-item / O4
 * `save_from_list`), the client sends `sourceRankingId` instead; the server
 * derives `sourceUserId` (the list creator) and `sourceActivityId` (the list's
 * `created_list` event) from it — never trusting the client for attribution
 * (Phase-7 scope decision 5, closes the Phase-5 attribution-trust gotcha).
 */
export interface SaveRequest {
  targetType: SaveTargetType;
  targetId: string;
  sourceUserId?: string;
  sourceActivityId?: string;
  sourceRankingId?: string;
}
