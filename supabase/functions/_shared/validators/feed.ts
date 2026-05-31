import { FEED_ITEM_TYPE_VALUES, FEED_TAB_VALUES } from '@legible/types';
import { z } from 'zod';

import { CategorySchema } from './category.ts';
import { MediaAssetPreviewSchema } from './media.ts';
import { PublicProfileSchema } from './profile.ts';

/** Home feed tab query param (project F1). */
export const FeedTabSchema = z.enum(FEED_TAB_VALUES);

/** Feed item kind (§6 card types). */
export const FeedItemTypeSchema = z.enum(FEED_ITEM_TYPE_VALUES);

/** Feed/post visibility — never `private` (those rows never reach the feed). */
export const FeedVisibilitySchema = z.enum(['friends', 'public']);

/** Per-card §11 FYP score breakdown (dev explainer, project F4). */
export const FypScoreBreakdownSchema = z.object({
  total: z.number(),
  interestMatch: z.number(),
  engagementVelocity: z.number(),
  tasteSimilarity: z.number(),
  recency: z.number(),
  diversityBonus: z.number(),
  seenPenalty: z.number(),
  blockedAuthorPenalty: z.number(),
});

export const FeedItemCountsSchema = z.object({
  likes: z.number().int().nonnegative(),
  comments: z.number().int().nonnegative(),
  saves: z.number().int().nonnegative(),
});

export const FeedItemViewerStateSchema = z.object({
  liked: z.boolean(),
  saved: z.boolean(),
  commented: z.boolean(),
});

export const RatingPostPayloadSchema = z.object({
  ratingId: z.string().uuid(),
  itemId: z.string().uuid(),
  itemTitle: z.string(),
  itemSubtitle: z.string().optional(),
  category: CategorySchema,
  ratingValue: z.number(),
  reviewSnippet: z.string().optional(),
});

export const RankingPostPayloadSchema = z.object({
  rankingId: z.string().uuid(),
  title: z.string(),
  previewItemTitles: z.array(z.string()),
  itemCount: z.number().int().nonnegative(),
});

export const AccoladePostPayloadSchema = z.object({
  accoladeKey: z.string(),
  name: z.string(),
  level: z.number().int().positive(),
  iconKey: z.string().optional(),
});

export const FeedItemPayloadSchema = z.union([
  RatingPostPayloadSchema,
  RankingPostPayloadSchema,
  AccoladePostPayloadSchema,
]);

export const FeedItemSchema = z.object({
  id: z.string().uuid(),
  type: FeedItemTypeSchema,
  actor: PublicProfileSchema,
  createdAt: z.string(),
  visibility: FeedVisibilitySchema,
  payload: FeedItemPayloadSchema,
  mediaPreview: z.array(MediaAssetPreviewSchema).optional(),
  counts: FeedItemCountsSchema,
  viewerState: FeedItemViewerStateSchema,
  fypScore: FypScoreBreakdownSchema.optional(),
});

export const FeedPageSchema = z.object({
  items: z.array(FeedItemSchema),
  nextCursor: z.string().nullable(),
});

export const CommentNodeSchema = z.object({
  id: z.string().uuid(),
  author: PublicProfileSchema,
  body: z.string(),
  createdAt: z.string(),
  parentCommentId: z.string().uuid().nullable(),
  reactionCount: z.number().int().nonnegative(),
  viewerReacted: z.boolean(),
  deleted: z.boolean(),
});

export const FriendRatingSummaryEntrySchema = z.object({
  user: PublicProfileSchema,
  ratingValue: z.number(),
});

export const PostDetailSchema = z.object({
  id: z.string().uuid(),
  type: FeedItemTypeSchema,
  actor: PublicProfileSchema,
  createdAt: z.string(),
  visibility: FeedVisibilitySchema,
  payload: FeedItemPayloadSchema,
  mediaPreview: z.array(MediaAssetPreviewSchema).optional(),
  counts: FeedItemCountsSchema,
  viewerState: FeedItemViewerStateSchema,
  reviewText: z.string().nullable(),
  likedBy: z.array(PublicProfileSchema),
  friendRatings: z.array(FriendRatingSummaryEntrySchema),
  comments: z.array(CommentNodeSchema),
});

// ---------------------------------------------------------------------------
// Opaque feed cursor (project F7). Encodes `(createdAt, id)` of the last item
// so consecutive pages never duplicate or skip under concurrent inserts. The
// codec is a self-contained base64url over the JSON — no runtime globals
// (`btoa`/`Buffer`) so it typechecks under the ES2022-only lib and runs
// identically in the Vitest (Node) + Deno edge runtimes. The payload is pure
// ASCII (an ISO timestamp + a UUID).
// ---------------------------------------------------------------------------

const BASE64URL_ALPHABET = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_';

function base64UrlEncode(input: string): string {
  let out = '';
  for (let i = 0; i < input.length; i += 3) {
    const c0 = input.charCodeAt(i);
    const has1 = i + 1 < input.length;
    const has2 = i + 2 < input.length;
    const c1 = has1 ? input.charCodeAt(i + 1) : 0;
    const c2 = has2 ? input.charCodeAt(i + 2) : 0;
    const n = (c0 << 16) | (c1 << 8) | c2;
    out += BASE64URL_ALPHABET.charAt((n >> 18) & 63) + BASE64URL_ALPHABET.charAt((n >> 12) & 63);
    out += has1 ? BASE64URL_ALPHABET.charAt((n >> 6) & 63) : '';
    out += has2 ? BASE64URL_ALPHABET.charAt(n & 63) : '';
  }
  return out;
}

function base64UrlDecode(input: string): string {
  let out = '';
  let buffer = 0;
  let bits = 0;
  for (let i = 0; i < input.length; i += 1) {
    const idx = BASE64URL_ALPHABET.indexOf(input.charAt(i));
    if (idx === -1) continue;
    buffer = (buffer << 6) | idx;
    bits += 6;
    if (bits >= 8) {
      bits -= 8;
      out += String.fromCharCode((buffer >> bits) & 0xff);
    }
  }
  return out;
}

/** The keyset a cursor encodes: the `(created_at, id)` of the last seen item. */
export interface FeedCursor {
  createdAt: string;
  id: string;
}

/** Encode a keyset into an opaque, URL-safe cursor string (project F7). */
export function encodeCursor(cursor: FeedCursor): string {
  return base64UrlEncode(JSON.stringify({ c: cursor.createdAt, i: cursor.id }));
}

/** Decode an opaque cursor back to its keyset; returns null when malformed. */
export function decodeCursor(raw: string): FeedCursor | null {
  try {
    const parsed: unknown = JSON.parse(base64UrlDecode(raw));
    if (parsed !== null && typeof parsed === 'object') {
      const obj = parsed as Record<string, unknown>;
      if (typeof obj.c === 'string' && typeof obj.i === 'string') {
        return { createdAt: obj.c, id: obj.i };
      }
    }
    return null;
  } catch {
    return null;
  }
}
