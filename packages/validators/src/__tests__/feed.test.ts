import type {
  AssertTrue,
  CreateCommentRequest,
  Equals,
  FypScoreBreakdown,
  PublicProfile,
  ReactionRequest,
  SaveRequest,
} from '@legible/types';
import { describe, expect, it } from 'vitest';
import type { z } from 'zod';

import {
  CommentNodeSchema,
  decodeCursor,
  encodeCursor,
  FeedItemSchema,
  FeedTabSchema,
  FypScoreBreakdownSchema,
  PostDetailSchema,
} from '../feed';
import {
  CreateCommentRequestSchema,
  ReactionRequestSchema,
  SaveRequestSchema,
} from '../interaction';

const UUID_A = '11111111-1111-4111-8111-111111111111';
const UUID_B = '22222222-2222-4222-8222-222222222222';
const UUID_C = '33333333-3333-4333-8333-333333333333';

const publicProfileFixture: PublicProfile = {
  id: UUID_A,
  username: 'jake',
  displayName: 'Jake Miller',
  isCreator: false,
  counts: { friends: 12, following: 30, ratings: 48, lists: 5 },
};

// ---------------------------------------------------------------------------
// Compile-time equivalence (z.infer ↔ @legible/types) for the request DTOs +
// the FYP breakdown. Drift fails typecheck; referenced below so eslint keeps them.
// ---------------------------------------------------------------------------
type _CreateComment = AssertTrue<
  Equals<CreateCommentRequest, z.infer<typeof CreateCommentRequestSchema>>
>;
type _Reaction = AssertTrue<Equals<ReactionRequest, z.infer<typeof ReactionRequestSchema>>>;
type _Save = AssertTrue<Equals<SaveRequest, z.infer<typeof SaveRequestSchema>>>;
type _Fyp = AssertTrue<Equals<FypScoreBreakdown, z.infer<typeof FypScoreBreakdownSchema>>>;

const _equivalenceMarkers: ReadonlyArray<unknown> = [
  null as unknown as _CreateComment,
  null as unknown as _Reaction,
  null as unknown as _Save,
  null as unknown as _Fyp,
];

describe('feed cursor codec (F7)', () => {
  it('round-trips a keyset', () => {
    const cursor = { createdAt: '2026-05-29T12:00:00.000Z', id: UUID_A };
    expect(decodeCursor(encodeCursor(cursor))).toEqual(cursor);
  });

  it('is stable — the same keyset always encodes to the same opaque string', () => {
    const cursor = { createdAt: '2026-05-29T12:00:00.000Z', id: UUID_B };
    expect(encodeCursor(cursor)).toBe(encodeCursor(cursor));
  });

  it('produces a URL-safe opaque string (no +, /, = or raw JSON)', () => {
    const encoded = encodeCursor({ createdAt: '2026-05-29T12:00:00.000Z', id: UUID_A });
    expect(encoded).toMatch(/^[A-Za-z0-9_-]+$/);
    expect(encoded).not.toContain('{');
  });

  it('returns null for malformed cursors', () => {
    expect(decodeCursor('not-base64!!')).toBeNull();
    expect(decodeCursor(encodeCursor({ createdAt: '', id: '' }) + 'XYZ corrupt')).not.toEqual({
      createdAt: '2026-05-29T12:00:00.000Z',
      id: UUID_A,
    });
    // Base64url of a non-cursor JSON shape decodes to null.
    const bogus = encodeCursorRaw(JSON.stringify({ nope: true }));
    expect(decodeCursor(bogus)).toBeNull();
  });

  // local helper mirroring the encoder for the bogus-shape case
  function encodeCursorRaw(json: string): string {
    const ALPHA = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_';
    let out = '';
    for (let i = 0; i < json.length; i += 3) {
      const c0 = json.charCodeAt(i);
      const has1 = i + 1 < json.length;
      const has2 = i + 2 < json.length;
      const c1 = has1 ? json.charCodeAt(i + 1) : 0;
      const c2 = has2 ? json.charCodeAt(i + 2) : 0;
      const n = (c0 << 16) | (c1 << 8) | c2;
      out += ALPHA.charAt((n >> 18) & 63) + ALPHA.charAt((n >> 12) & 63);
      out += has1 ? ALPHA.charAt((n >> 6) & 63) : '';
      out += has2 ? ALPHA.charAt(n & 63) : '';
    }
    return out;
  }
});

describe('feed/post response schemas (P5r)', () => {
  const ratingFeedItem = {
    id: UUID_A,
    type: 'rating' as const,
    actor: publicProfileFixture,
    createdAt: '2026-05-29T12:00:00.000Z',
    visibility: 'friends' as const,
    payload: {
      ratingId: UUID_B,
      itemId: UUID_C,
      itemTitle: 'Dune: Part Two',
      category: 'movie' as const,
      ratingValue: 4.5,
      reviewSnippet: 'Staggering.',
    },
    counts: { likes: 3, comments: 1, saves: 2 },
    viewerState: { liked: false, saved: false, commented: false },
  };

  it('parses a rating FeedItem', () => {
    expect(FeedItemSchema.parse(ratingFeedItem)).toEqual(ratingFeedItem);
  });

  it('parses a FeedItem with an FYP score breakdown', () => {
    const breakdown = {
      total: 0.71,
      interestMatch: 0.9,
      engagementVelocity: 0.4,
      tasteSimilarity: 0.6,
      recency: 0.8,
      diversityBonus: 0.1,
      seenPenalty: 0,
      blockedAuthorPenalty: 0,
    };
    expect(FypScoreBreakdownSchema.parse(breakdown)).toEqual(breakdown);
    const withScore = { ...ratingFeedItem, fypScore: breakdown };
    expect(FeedItemSchema.parse(withScore).fypScore?.total).toBe(0.71);
  });

  it('rejects a FeedItem with private visibility (never reaches the feed)', () => {
    expect(() => FeedItemSchema.parse({ ...ratingFeedItem, visibility: 'private' })).toThrow();
  });

  it('parses a CommentNode (top-level + reply)', () => {
    const top = {
      id: UUID_A,
      author: publicProfileFixture,
      body: 'Great pick',
      createdAt: '2026-05-29T12:00:00.000Z',
      parentCommentId: null,
      reactionCount: 2,
      viewerReacted: true,
      deleted: false,
    };
    expect(CommentNodeSchema.parse(top)).toEqual(top);
    expect(
      CommentNodeSchema.parse({ ...top, id: UUID_B, parentCommentId: UUID_A }).parentCommentId,
    ).toBe(UUID_A);
  });

  it('parses a PostDetail', () => {
    const detail = {
      ...ratingFeedItem,
      reviewText: 'A staggering sci-fi achievement.',
      likedBy: [publicProfileFixture],
      friendRatings: [{ user: publicProfileFixture, ratingValue: 5 }],
      comments: [],
    };
    expect(PostDetailSchema.parse(detail).likedBy).toHaveLength(1);
  });
});

describe('interaction request schemas (P5r, P5j)', () => {
  it('accepts a top-level comment and a reply', () => {
    expect(
      CreateCommentRequestSchema.parse({
        targetType: 'activity_event',
        targetId: UUID_A,
        body: 'hi',
      }).targetType,
    ).toBe('activity_event');
    expect(
      CreateCommentRequestSchema.parse({ targetType: 'comment', targetId: UUID_B, body: 'reply' })
        .targetType,
    ).toBe('comment');
  });

  it('rejects an empty / whitespace-only comment body', () => {
    expect(() =>
      CreateCommentRequestSchema.parse({
        targetType: 'activity_event',
        targetId: UUID_A,
        body: '',
      }),
    ).toThrow();
    expect(() =>
      CreateCommentRequestSchema.parse({
        targetType: 'activity_event',
        targetId: UUID_A,
        body: '   ',
      }),
    ).toThrow();
  });

  it('rejects an over-length comment body', () => {
    expect(() =>
      CreateCommentRequestSchema.parse({
        targetType: 'activity_event',
        targetId: UUID_A,
        body: 'x'.repeat(2001),
      }),
    ).toThrow();
  });

  it('rejects a comment with a bad target type or non-uuid target', () => {
    expect(() =>
      CreateCommentRequestSchema.parse({ targetType: 'item', targetId: UUID_A, body: 'hi' }),
    ).toThrow();
    expect(() =>
      CreateCommentRequestSchema.parse({
        targetType: 'activity_event',
        targetId: 'nope',
        body: 'hi',
      }),
    ).toThrow();
  });

  it('accepts a like reaction on a post and a heart on a comment', () => {
    expect(ReactionRequestSchema.parse({ targetType: 'activity_event', targetId: UUID_A })).toEqual(
      {
        targetType: 'activity_event',
        targetId: UUID_A,
      },
    );
    expect(
      ReactionRequestSchema.parse({ targetType: 'comment', targetId: UUID_B, reactionType: 'like' })
        .targetType,
    ).toBe('comment');
  });

  it('rejects a reaction with a non-like type or bad target', () => {
    expect(() =>
      ReactionRequestSchema.parse({
        targetType: 'activity_event',
        targetId: UUID_A,
        reactionType: 'love',
      }),
    ).toThrow();
    expect(() => ReactionRequestSchema.parse({ targetType: 'rating', targetId: UUID_A })).toThrow();
  });

  it('accepts a save with discovery-loop source attribution', () => {
    const save = {
      targetType: 'item' as const,
      targetId: UUID_A,
      sourceUserId: UUID_B,
      sourceActivityId: UUID_C,
    };
    expect(SaveRequestSchema.parse(save)).toEqual(save);
  });

  it('rejects a save targeting something other than item/ranking', () => {
    expect(() =>
      SaveRequestSchema.parse({ targetType: 'activity_event', targetId: UUID_A }),
    ).toThrow();
  });
});

describe('feed tab schema (F1)', () => {
  it('accepts exactly friends/following/fyp', () => {
    expect(FeedTabSchema.parse('friends')).toBe('friends');
    expect(FeedTabSchema.parse('following')).toBe('following');
    expect(FeedTabSchema.parse('fyp')).toBe('fyp');
  });

  it('rejects any other tab (no category chips)', () => {
    expect(() => FeedTabSchema.parse('movies')).toThrow();
    expect(_equivalenceMarkers.length).toBe(4);
  });
});
