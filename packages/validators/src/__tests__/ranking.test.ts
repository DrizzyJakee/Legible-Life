import type {
  AddRankingItemsRequest,
  AssertTrue,
  CreateRankingRequest,
  Equals,
  ItemPreview,
  ListsHubResponse,
  ListsHubTab,
  MakeMyVersionResponse,
  PublicProfile,
  RankingCounts,
  RankingDetail,
  RankingItemInput,
  RankingItemView,
  RankingSourceRef,
  RankingSummary,
  RankingViewerState,
  ReorderRankingRequest,
  UpdateRankingRequest,
} from '@legible/types';
import { describe, expect, it } from 'vitest';
import type { z } from 'zod';

import {
  AddRankingItemsRequestSchema,
  CreateRankingRequestSchema,
  ListsHubResponseSchema,
  ListsHubTabSchema,
  MakeMyVersionResponseSchema,
  MAX_RANKING_NOTE_LENGTH,
  MAX_RANKING_TITLE_LENGTH,
  RankingCountsSchema,
  RankingDetailSchema,
  RankingItemInputSchema,
  RankingItemViewSchema,
  RankingSourceRefSchema,
  RankingSummarySchema,
  RankingViewerStateSchema,
  ReorderRankingRequestSchema,
  UpdateRankingRequestSchema,
} from '../ranking';

const UUID_A = '11111111-1111-4111-8111-111111111111';
const UUID_B = '22222222-2222-4222-8222-222222222222';
const UUID_C = '33333333-3333-4333-8333-333333333333';

const creatorFixture: PublicProfile = {
  id: UUID_A,
  username: 'jake',
  displayName: 'Jake Miller',
  isCreator: true,
  counts: { friends: 12, following: 30, ratings: 48, lists: 5 },
};

const previewFixture: ItemPreview = { id: UUID_B, title: 'Lucali', imageUrl: 'https://x/p.jpg' };

// ---------------------------------------------------------------------------
// Compile-time equivalence (z.infer ↔ @legible/types). Drift fails typecheck;
// referenced below so eslint keeps the aliases. Same `field?: T` + `.optional()`
// pattern as the search/interaction DTOs under exactOptionalPropertyTypes.
// ---------------------------------------------------------------------------
type _ItemInput = AssertTrue<Equals<RankingItemInput, z.infer<typeof RankingItemInputSchema>>>;
type _Create = AssertTrue<Equals<CreateRankingRequest, z.infer<typeof CreateRankingRequestSchema>>>;
type _Update = AssertTrue<Equals<UpdateRankingRequest, z.infer<typeof UpdateRankingRequestSchema>>>;
type _AddItems = AssertTrue<
  Equals<AddRankingItemsRequest, z.infer<typeof AddRankingItemsRequestSchema>>
>;
type _Reorder = AssertTrue<
  Equals<ReorderRankingRequest, z.infer<typeof ReorderRankingRequestSchema>>
>;
type _Counts = AssertTrue<Equals<RankingCounts, z.infer<typeof RankingCountsSchema>>>;
type _ItemView = AssertTrue<Equals<RankingItemView, z.infer<typeof RankingItemViewSchema>>>;
type _Summary = AssertTrue<Equals<RankingSummary, z.infer<typeof RankingSummarySchema>>>;
type _SourceRef = AssertTrue<Equals<RankingSourceRef, z.infer<typeof RankingSourceRefSchema>>>;
type _ViewerState = AssertTrue<
  Equals<RankingViewerState, z.infer<typeof RankingViewerStateSchema>>
>;
type _Detail = AssertTrue<Equals<RankingDetail, z.infer<typeof RankingDetailSchema>>>;
type _HubTab = AssertTrue<Equals<ListsHubTab, z.infer<typeof ListsHubTabSchema>>>;
type _HubResponse = AssertTrue<Equals<ListsHubResponse, z.infer<typeof ListsHubResponseSchema>>>;
type _MakeMyVersion = AssertTrue<
  Equals<MakeMyVersionResponse, z.infer<typeof MakeMyVersionResponseSchema>>
>;

const _equivalenceMarkers: ReadonlyArray<unknown> = [
  null as unknown as _ItemInput,
  null as unknown as _Create,
  null as unknown as _Update,
  null as unknown as _AddItems,
  null as unknown as _Reorder,
  null as unknown as _Counts,
  null as unknown as _ItemView,
  null as unknown as _Summary,
  null as unknown as _SourceRef,
  null as unknown as _ViewerState,
  null as unknown as _Detail,
  null as unknown as _HubTab,
  null as unknown as _HubResponse,
  null as unknown as _MakeMyVersion,
];

describe('CreateRankingRequest schema (P7a / H1)', () => {
  it('parses a full create payload with initial items', () => {
    const body = {
      title: 'Top NYC Date Spots',
      description: 'My favorites.',
      category: 'restaurant',
      visibility: 'public',
      coverMediaAssetId: UUID_C,
      items: [{ itemId: UUID_A, note: 'Iconic.' }, { itemId: UUID_B }],
    };
    expect(CreateRankingRequestSchema.parse(body).items).toHaveLength(2);
    expect(_equivalenceMarkers.length).toBe(14);
  });

  it('parses a minimal create payload (title + visibility only)', () => {
    const body = { title: 'Best Bars', visibility: 'friends' };
    expect(CreateRankingRequestSchema.parse(body)).toEqual(body);
  });

  it('rejects a missing/blank title', () => {
    expect(() => CreateRankingRequestSchema.parse({ visibility: 'public' })).toThrow();
    expect(() =>
      CreateRankingRequestSchema.parse({ title: '   ', visibility: 'public' }),
    ).toThrow();
  });

  it('rejects a title over the max length', () => {
    const tooLong = 'x'.repeat(MAX_RANKING_TITLE_LENGTH + 1);
    expect(() =>
      CreateRankingRequestSchema.parse({ title: tooLong, visibility: 'public' }),
    ).toThrow();
  });

  it('rejects an unknown visibility or category', () => {
    expect(() => CreateRankingRequestSchema.parse({ title: 'X', visibility: 'secret' })).toThrow();
    expect(() =>
      CreateRankingRequestSchema.parse({ title: 'X', visibility: 'public', category: 'spaceship' }),
    ).toThrow();
  });

  it('rejects a per-item note over the max length', () => {
    const note = 'n'.repeat(MAX_RANKING_NOTE_LENGTH + 1);
    expect(() =>
      CreateRankingRequestSchema.parse({
        title: 'X',
        visibility: 'public',
        items: [{ itemId: UUID_A, note }],
      }),
    ).toThrow();
  });
});

describe('UpdateRankingRequest schema (P7a)', () => {
  it('parses a partial edit', () => {
    expect(UpdateRankingRequestSchema.parse({ title: 'Renamed' })).toEqual({ title: 'Renamed' });
    expect(UpdateRankingRequestSchema.parse({ visibility: 'private' }).visibility).toBe('private');
    expect(UpdateRankingRequestSchema.parse({})).toEqual({});
  });
});

describe('AddRankingItemsRequest schema (P7a / H1)', () => {
  it('parses a non-empty item list', () => {
    expect(AddRankingItemsRequestSchema.parse({ items: [{ itemId: UUID_A }] }).items).toHaveLength(
      1,
    );
  });

  it('rejects an empty item list', () => {
    expect(() => AddRankingItemsRequestSchema.parse({ items: [] })).toThrow();
  });
});

describe('ReorderRankingRequest schema (P7a / H2)', () => {
  it('parses a non-empty itemIds permutation', () => {
    expect(ReorderRankingRequestSchema.parse({ itemIds: [UUID_A, UUID_B] }).itemIds).toEqual([
      UUID_A,
      UUID_B,
    ]);
  });

  it('rejects an empty itemIds array', () => {
    expect(() => ReorderRankingRequestSchema.parse({ itemIds: [] })).toThrow();
  });

  it('rejects a non-array itemIds', () => {
    expect(() => ReorderRankingRequestSchema.parse({ itemIds: UUID_A })).toThrow();
    expect(() => ReorderRankingRequestSchema.parse({ itemIds: ['not-a-uuid'] })).toThrow();
  });
});

describe('RankingDetail schema (P7a / H3/H4)', () => {
  const base = {
    id: UUID_A,
    title: 'Top NYC Date Spots',
    creator: creatorFixture,
    visibility: 'public',
    activityEventId: UUID_C,
    counts: { saves: 4, comments: 2, shares: 0 },
    items: [
      {
        itemId: UUID_B,
        position: 1,
        note: 'Iconic.',
        title: 'Lucali',
        category: 'restaurant',
        locationLat: 40.68,
        locationLng: -73.99,
      },
    ],
    viewerState: { isOwner: false, liked: false, saved: false },
    sourceDeleted: false,
  };

  it('parses a detail with a live source ranking attribution', () => {
    const body = { ...base, sourceRanking: { id: UUID_C, title: 'Jake’s Date Spots' } };
    const parsed = RankingDetailSchema.parse(body);
    expect(parsed.sourceRanking?.id).toBe(UUID_C);
    expect(parsed.items[0]?.locationLat).toBe(40.68);
  });

  it('parses a tombstone detail (sourceDeleted, no live source)', () => {
    const body = { ...base, sourceDeleted: true };
    expect(RankingDetailSchema.parse(body).sourceDeleted).toBe(true);
    expect(RankingSourceRefSchema.parse({ id: UUID_C, title: 'X' }).title).toBe('X');
    expect(RankingViewerStateSchema.parse(base.viewerState).isOwner).toBe(false);
    expect(RankingCountsSchema.parse(base.counts).shares).toBe(0);
    expect(RankingItemViewSchema.parse(base.items[0]).position).toBe(1);
    expect(RankingItemInputSchema.parse({ itemId: UUID_A }).itemId).toBe(UUID_A);
  });
});

describe('Lists Hub schemas (P7a / H5)', () => {
  const summary: RankingSummary = {
    id: UUID_A,
    title: 'Best Pizza in NYC',
    creator: creatorFixture,
    previewItems: [previewFixture],
    visibility: 'public',
    counts: { saves: 9, comments: 3, shares: 0 },
  };

  it('accepts exactly featured/following/trending/friends', () => {
    for (const tab of ['featured', 'following', 'trending', 'friends'] as const) {
      expect(ListsHubTabSchema.parse(tab)).toBe(tab);
    }
  });

  it('rejects any other hub tab', () => {
    expect(() => ListsHubTabSchema.parse('top')).toThrow();
    expect(() => ListsHubTabSchema.parse('explore')).toThrow();
  });

  it('parses a hub response with the editorial rail', () => {
    const body = { tab: 'featured', lists: [summary], featuredByLegible: [summary] };
    const parsed = ListsHubResponseSchema.parse(body);
    expect(parsed.lists).toHaveLength(1);
    expect(parsed.featuredByLegible).toHaveLength(1);
    expect(RankingSummarySchema.parse(summary).previewItems).toHaveLength(1);
  });

  it('parses an empty-state hub response', () => {
    const body = { tab: 'friends', lists: [], featuredByLegible: [] };
    expect(ListsHubResponseSchema.parse(body)).toEqual(body);
  });

  it('parses a make-my-version response', () => {
    expect(MakeMyVersionResponseSchema.parse({ rankingId: UUID_A }).rankingId).toBe(UUID_A);
  });
});
