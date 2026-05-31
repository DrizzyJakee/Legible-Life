import type {
  AssertTrue,
  Equals,
  ProfileAccolade,
  ProfileCounts,
  ProfileView,
  Top5Card,
  Top5Item,
  Top5Surface,
  TopGenreChip,
  UpdateTasteTagsRequest,
  UpdateTop5Request,
} from '@legible/types';
import { MAX_TASTE_TAGS, SUGGESTED_TASTE_TAGS } from '@legible/types';
import { describe, expect, it } from 'vitest';
import type { z } from 'zod';

import {
  ProfileAccoladeSchema,
  ProfileCountsSchema,
  Top5CardSchema,
  Top5ItemSchema,
  Top5SurfaceSchema,
  TopGenreChipSchema,
  UpdateProfileRequestSchema,
  UpdateTasteTagsRequestSchema,
  UpdateTop5RequestSchema,
  UsernameSchema,
} from '../profile';
import { ProfileViewSchema } from '../profile-view';

const UUID_A = '11111111-1111-4111-8111-111111111111';
const UUID_B = '22222222-2222-4222-8222-222222222222';
const UUID_C = '33333333-3333-4333-8333-333333333333';

// ---------------------------------------------------------------------------
// Compile-time equivalence (z.infer ↔ @legible/types). Drift fails typecheck;
// referenced below so eslint keeps the aliases.
// ---------------------------------------------------------------------------
type _Surface = AssertTrue<Equals<Top5Surface, z.infer<typeof Top5SurfaceSchema>>>;
type _Top5Item = AssertTrue<Equals<Top5Item, z.infer<typeof Top5ItemSchema>>>;
type _Top5Card = AssertTrue<Equals<Top5Card, z.infer<typeof Top5CardSchema>>>;
type _Genre = AssertTrue<Equals<TopGenreChip, z.infer<typeof TopGenreChipSchema>>>;
type _Accolade = AssertTrue<Equals<ProfileAccolade, z.infer<typeof ProfileAccoladeSchema>>>;
type _Counts = AssertTrue<Equals<ProfileCounts, z.infer<typeof ProfileCountsSchema>>>;
type _View = AssertTrue<Equals<ProfileView, z.infer<typeof ProfileViewSchema>>>;
type _UpdTop5 = AssertTrue<Equals<UpdateTop5Request, z.infer<typeof UpdateTop5RequestSchema>>>;
type _UpdTags = AssertTrue<
  Equals<UpdateTasteTagsRequest, z.infer<typeof UpdateTasteTagsRequestSchema>>
>;

const _equivalenceMarkers: ReadonlyArray<unknown> = [
  null as unknown as _Surface,
  null as unknown as _Top5Item,
  null as unknown as _Top5Card,
  null as unknown as _Genre,
  null as unknown as _Accolade,
  null as unknown as _Counts,
  null as unknown as _View,
  null as unknown as _UpdTop5,
  null as unknown as _UpdTags,
];

const creatorFixture = {
  id: UUID_A,
  username: 'jake',
  displayName: 'Jake Miller',
  isCreator: true,
  counts: { friends: 12, following: 30, ratings: 48, lists: 5 },
};

const rankingSummaryFixture = {
  id: UUID_C,
  title: 'Best Pizza in NYC',
  creator: creatorFixture,
  previewItems: [{ id: UUID_B, title: 'Lucali' }],
  visibility: 'public',
  counts: { saves: 9, comments: 3, shares: 0 },
};

const profileViewFixture = {
  id: UUID_A,
  username: 'jake',
  displayName: 'Jake Miller',
  isCreator: true,
  isOwnProfile: false,
  counts: { ratings: 48, reviews: 12, lists: 5, followers: 30, following: 30, friends: 12 },
  tasteTags: ['Cinematic', 'Food Explorer'],
  top5: [
    {
      surface: 'movies',
      label: 'Movies',
      curated: true,
      items: [
        { itemId: UUID_B, title: 'Dune: Part Two', category: 'movie', ratingValue: 5, position: 1 },
      ],
    },
  ],
  topGenres: [{ label: 'Sci-Fi', pct: 100, kind: 'tag' }],
  featuredLists: [rankingSummaryFixture],
  lists: [rankingSummaryFixture],
  accolades: [{ key: 'movie_critic_l1', name: 'Movie Critic', level: 1, earned: true }],
};

describe('ProfileView schema (P8a / J1)', () => {
  it('parses a full profile-identity read', () => {
    const parsed = ProfileViewSchema.parse(profileViewFixture);
    expect(parsed.top5[0]?.surface).toBe('movies');
    expect(parsed.topGenres[0]?.pct).toBe(100);
    expect(parsed.featuredLists).toHaveLength(1);
    expect(_equivalenceMarkers.length).toBe(9);
  });

  it('parses an empty profile (B5 graceful collapse)', () => {
    const empty = {
      id: UUID_A,
      username: 'newbie',
      displayName: 'New Bie',
      isCreator: false,
      isOwnProfile: false,
      counts: { ratings: 0, reviews: 0, lists: 0, followers: 0, following: 0, friends: 0 },
      tasteTags: [],
      top5: [],
      topGenres: [],
      featuredLists: [],
      lists: [],
      accolades: [],
    };
    expect(ProfileViewSchema.parse(empty)).toEqual(empty);
  });
});

describe('Top5Surface schema (P8a / J2)', () => {
  it('accepts exactly the five locked surfaces', () => {
    for (const s of ['movies', 'albums', 'books', 'restaurants', 'date_spots'] as const) {
      expect(Top5SurfaceSchema.parse(s)).toBe(s);
    }
  });

  it('rejects an unknown surface', () => {
    expect(() => Top5SurfaceSchema.parse('songs')).toThrow();
    expect(() => Top5SurfaceSchema.parse('bars')).toThrow();
  });
});

describe('UpdateTop5Request schema (P8a / J2)', () => {
  it('parses up to five unique item ids for a surface', () => {
    const body = { surface: 'date_spots', itemIds: [UUID_A, UUID_B, UUID_C] };
    expect(UpdateTop5RequestSchema.parse(body).itemIds).toHaveLength(3);
  });

  it('parses an empty itemIds list (clears the surface)', () => {
    expect(UpdateTop5RequestSchema.parse({ surface: 'movies', itemIds: [] }).itemIds).toEqual([]);
  });

  it('rejects more than five item ids', () => {
    const ids = Array.from({ length: 6 }, (_v, i) => `0000000${i}-0000-4000-8000-000000000000`);
    expect(() => UpdateTop5RequestSchema.parse({ surface: 'movies', itemIds: ids })).toThrow();
  });

  it('rejects duplicate item ids', () => {
    expect(() =>
      UpdateTop5RequestSchema.parse({ surface: 'books', itemIds: [UUID_A, UUID_A] }),
    ).toThrow();
  });

  it('rejects an unknown surface', () => {
    expect(() => UpdateTop5RequestSchema.parse({ surface: 'songs', itemIds: [UUID_A] })).toThrow();
  });
});

describe('UpdateTasteTagsRequest schema (P8a / J3)', () => {
  it('accepts a subset of the suggested set', () => {
    const body = { tags: ['Cinematic', 'NYC Native'] };
    expect(UpdateTasteTagsRequestSchema.parse(body)).toEqual(body);
  });

  it('accepts an empty tag set (clears tags)', () => {
    expect(UpdateTasteTagsRequestSchema.parse({ tags: [] })).toEqual({ tags: [] });
  });

  it('rejects a tag outside the suggested set', () => {
    expect(() =>
      UpdateTasteTagsRequestSchema.parse({ tags: ['Cinematic', 'NotARealTag'] }),
    ).toThrow();
  });

  it('rejects more than the max tag count', () => {
    const tooMany = SUGGESTED_TASTE_TAGS.slice(0, MAX_TASTE_TAGS + 1);
    expect(() => UpdateTasteTagsRequestSchema.parse({ tags: tooMany })).toThrow();
  });
});

describe('TopGenreChip schema (P8a / J5)', () => {
  it('parses a chip with a 0–100 pct and a known kind', () => {
    expect(TopGenreChipSchema.parse({ label: 'Thriller', pct: 87, kind: 'category' }).pct).toBe(87);
  });

  it('rejects a pct over 100 or an unknown kind', () => {
    expect(() => TopGenreChipSchema.parse({ label: 'X', pct: 101, kind: 'tag' })).toThrow();
    expect(() => TopGenreChipSchema.parse({ label: 'X', pct: 50, kind: 'mood' })).toThrow();
  });
});

describe('ProfileAccolade + Top5Item + ProfileCounts schemas (P8a)', () => {
  it('parses an earned accolade and a top-5 item', () => {
    expect(
      ProfileAccoladeSchema.parse({
        key: 'book_worm_l1',
        name: 'Book Worm',
        level: 1,
        earned: true,
      }).earned,
    ).toBe(true);
    expect(
      Top5ItemSchema.parse({ itemId: UUID_B, title: 'Blonde', category: 'album', position: 2 })
        .position,
    ).toBe(2);
    expect(Top5CardSchema.parse(profileViewFixture.top5[0]).curated).toBe(true);
    expect(ProfileCountsSchema.parse(profileViewFixture.counts).reviews).toBe(12);
  });
});

describe('UsernameSchema (signup-identity SI2)', () => {
  it('accepts a lowercase a–z0–9_ handle of 3–20 chars', () => {
    for (const h of ['jake', 'jake_99', 'abc', 'a_b_c_1']) {
      expect(UsernameSchema.parse(h)).toBe(h);
    }
  });

  it('rejects uppercase, spaces, punctuation, and out-of-range lengths', () => {
    for (const bad of ['Jake', 'ja ke', 'jake!', 'ab', 'x'.repeat(21)]) {
      expect(() => UsernameSchema.parse(bad)).toThrow();
    }
  });
});

describe('UpdateProfileRequest schema (signup-identity SI5)', () => {
  it('accepts create-with-handle-only (display name optional)', () => {
    expect(UpdateProfileRequestSchema.parse({ username: 'jake' })).toEqual({ username: 'jake' });
  });

  it('accepts a handle + explicit display name', () => {
    const body = { username: 'jake', displayName: 'Jake Miller' };
    expect(UpdateProfileRequestSchema.parse(body)).toEqual(body);
  });

  it('rejects an invalid handle', () => {
    expect(() => UpdateProfileRequestSchema.parse({ username: 'Jake!' })).toThrow();
  });
});
