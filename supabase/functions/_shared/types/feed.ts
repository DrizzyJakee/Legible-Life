import type { Category } from './category.ts';
import type { MediaAssetPreview } from './media.ts';
import type { PublicProfile } from './profile.ts';

/**
 * Home feed tabs (project F1). Exactly these three — there are no category
 * filter chips at the top of the feed (locked navigation).
 */
export const FEED_TAB_VALUES = ['friends', 'following', 'fyp'] as const;
export type FeedTab = (typeof FEED_TAB_VALUES)[number];

/**
 * The kind of post a feed item represents (§6 Home Feed Card Types). A
 * `ranking` is a list post; `accolade` is an earned-badge post.
 */
export const FEED_ITEM_TYPE_VALUES = ['rating', 'ranking', 'accolade'] as const;
export type FeedItemType = (typeof FEED_ITEM_TYPE_VALUES)[number];

/**
 * Per-card FYP score breakdown (agentic context §11). Surfaced only on the FYP
 * tab in dev mode (project F4). `total` is the weighted sum of the term columns
 * minus the penalties; the explainer shows each term.
 */
export interface FypScoreBreakdown {
  total: number;
  interestMatch: number;
  engagementVelocity: number;
  tasteSimilarity: number;
  recency: number;
  diversityBonus: number;
  seenPenalty: number;
  blockedAuthorPenalty: number;
}

/** Aggregate interaction counts shown on a feed card / post detail. */
export interface FeedItemCounts {
  likes: number;
  comments: number;
  saves: number;
}

/** The viewer's own interaction state for a post (drives optimistic toggles). */
export interface FeedItemViewerState {
  liked: boolean;
  saved: boolean;
  commented: boolean;
}

/** Rating-post payload (the item rated + the rating). */
export interface RatingPostPayload {
  ratingId: string;
  itemId: string;
  itemTitle: string;
  itemSubtitle?: string;
  category: Category;
  ratingValue: number;
  reviewSnippet?: string;
}

/** List-post payload (a ranking that was created/updated). */
export interface RankingPostPayload {
  rankingId: string;
  title: string;
  previewItemTitles: string[];
  itemCount: number;
}

/** Accolade-post payload (a badge/level the actor earned). */
export interface AccoladePostPayload {
  accoladeKey: string;
  name: string;
  level: number;
  iconKey?: string;
}

/** The type-specific body of a {@link FeedItem}, discriminated by `FeedItem.type`. */
export type FeedItemPayload = RatingPostPayload | RankingPostPayload | AccoladePostPayload;

/**
 * One Home-feed entry (§18 `FeedItem`). `id` is the `activity_events` id (the
 * feed/post is post-centric — likes/comments target this id). `payload` is the
 * type-specific body; `mediaPreview` carries the viewer-appropriate feed
 * renditions; `fypScore` is present only on FYP cards in dev mode (F4).
 */
export interface FeedItem {
  id: string;
  type: FeedItemType;
  actor: PublicProfile;
  createdAt: string;
  visibility: 'friends' | 'public';
  payload: FeedItemPayload;
  mediaPreview?: MediaAssetPreview[];
  counts: FeedItemCounts;
  viewerState: FeedItemViewerState;
  fypScore?: FypScoreBreakdown;
}

/** A page of feed items (`GET /feed`). `nextCursor` is null at the end. */
export interface FeedPage {
  items: FeedItem[];
  nextCursor: string | null;
}

/**
 * A comment in a post's thread (project G3 — one level of replies). A reply
 * carries a non-null `parentCommentId` pointing at a top-level comment.
 * `reactionCount` + `viewerReacted` drive the per-comment heart toggle (G6).
 */
export interface CommentNode {
  id: string;
  author: PublicProfile;
  body: string;
  createdAt: string;
  parentCommentId: string | null;
  reactionCount: number;
  viewerReacted: boolean;
  deleted: boolean;
}

/** A friend's rating of the post's item, for the friend-ratings summary (G1). */
export interface FriendRatingSummaryEntry {
  user: PublicProfile;
  ratingValue: number;
}

/**
 * `GET /posts/:activityEventId` body (§6 Post Detail Requirements). Extends the
 * feed item with the full review, who liked it, the friend-ratings summary, and
 * the comment thread — all assembled server-side in a single round trip (G1).
 */
export interface PostDetail {
  id: string;
  type: FeedItemType;
  actor: PublicProfile;
  createdAt: string;
  visibility: 'friends' | 'public';
  payload: FeedItemPayload;
  mediaPreview?: MediaAssetPreview[];
  counts: FeedItemCounts;
  viewerState: FeedItemViewerState;
  reviewText: string | null;
  likedBy: PublicProfile[];
  friendRatings: FriendRatingSummaryEntry[];
  comments: CommentNode[];
}
