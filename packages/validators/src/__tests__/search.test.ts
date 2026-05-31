import type {
  AssertTrue,
  Equals,
  ExternalItemResult,
  ItemPreview,
  PersonResult,
  PublicProfile,
  RankingResult,
  SearchItemResult,
  SearchListResponse,
  SearchResult,
  SearchTab,
  SearchTopResponse,
  SearchTopSections,
} from '@legible/types';
import { describe, expect, it } from 'vitest';
import type { z } from 'zod';

import {
  EXTERNAL_FALLBACK_THRESHOLDS,
  ExternalItemResultSchema,
  isSearchQueryLongEnough,
  ItemPreviewSchema,
  MIN_SEARCH_QUERY_LENGTH,
  PersonResultSchema,
  RankingResultSchema,
  SearchItemResultSchema,
  SearchListResponseSchema,
  SearchResultSchema,
  SearchTabSchema,
  SearchTopResponseSchema,
  SearchTopSectionsSchema,
  shouldFallBackExternal,
} from '../search';

const UUID_A = '11111111-1111-4111-8111-111111111111';
const UUID_B = '22222222-2222-4222-8222-222222222222';

const publicProfileFixture: PublicProfile = {
  id: UUID_A,
  username: 'jake',
  displayName: 'Jake Miller',
  isCreator: true,
  counts: { friends: 12, following: 30, ratings: 48, lists: 5 },
};

// ---------------------------------------------------------------------------
// Compile-time equivalence (z.infer ↔ @legible/types). Drift fails typecheck;
// referenced below so eslint keeps the aliases. Mirrors the interaction DTOs,
// which use the same `field?: T` + `.optional()` pattern under
// exactOptionalPropertyTypes.
// ---------------------------------------------------------------------------
type _SearchTab = AssertTrue<Equals<SearchTab, z.infer<typeof SearchTabSchema>>>;
type _ItemPreview = AssertTrue<Equals<ItemPreview, z.infer<typeof ItemPreviewSchema>>>;
type _Person = AssertTrue<Equals<PersonResult, z.infer<typeof PersonResultSchema>>>;
type _Ranking = AssertTrue<Equals<RankingResult, z.infer<typeof RankingResultSchema>>>;
type _Item = AssertTrue<Equals<SearchItemResult, z.infer<typeof SearchItemResultSchema>>>;
type _External = AssertTrue<Equals<ExternalItemResult, z.infer<typeof ExternalItemResultSchema>>>;
type _Result = AssertTrue<Equals<SearchResult, z.infer<typeof SearchResultSchema>>>;
type _TopSections = AssertTrue<Equals<SearchTopSections, z.infer<typeof SearchTopSectionsSchema>>>;
type _TopResponse = AssertTrue<Equals<SearchTopResponse, z.infer<typeof SearchTopResponseSchema>>>;
type _ListResponse = AssertTrue<
  Equals<SearchListResponse, z.infer<typeof SearchListResponseSchema>>
>;

const _equivalenceMarkers: ReadonlyArray<unknown> = [
  null as unknown as _SearchTab,
  null as unknown as _ItemPreview,
  null as unknown as _Person,
  null as unknown as _Ranking,
  null as unknown as _Item,
  null as unknown as _External,
  null as unknown as _Result,
  null as unknown as _TopSections,
  null as unknown as _TopResponse,
  null as unknown as _ListResponse,
];

describe('search tab schema (I1)', () => {
  it('accepts exactly top/people/lists/titles/places', () => {
    for (const tab of ['top', 'people', 'lists', 'titles', 'places'] as const) {
      expect(SearchTabSchema.parse(tab)).toBe(tab);
    }
  });

  it('rejects any other tab (no extra tabs/chips)', () => {
    expect(() => SearchTabSchema.parse('movies')).toThrow();
    expect(() => SearchTabSchema.parse('categories')).toThrow();
    expect(_equivalenceMarkers.length).toBe(10);
  });
});

describe('SearchResult schema (P6r)', () => {
  it('parses a person result', () => {
    const person = { type: 'person', id: UUID_A, username: 'jake', displayName: 'Jake' };
    expect(SearchResultSchema.parse(person)).toEqual(person);
    expect(PersonResultSchema.parse({ ...person, avatarUrl: 'https://x/y.jpg' }).avatarUrl).toBe(
      'https://x/y.jpg',
    );
  });

  it('parses a ranking result with creator + preview items', () => {
    const ranking = {
      type: 'ranking',
      id: UUID_A,
      title: 'Best Pizza in NYC',
      creator: publicProfileFixture,
      previewItems: [{ id: UUID_B, title: "Joe's", imageUrl: 'https://x/p.jpg' }],
    };
    expect(RankingResultSchema.parse(ranking).previewItems).toHaveLength(1);
    expect(ItemPreviewSchema.parse({ id: UUID_B, title: "Joe's" }).title).toBe("Joe's");
    expect(SearchResultSchema.parse(ranking)).toEqual(ranking);
  });

  it('parses an item result with category + score', () => {
    const item = {
      type: 'item',
      id: UUID_A,
      category: 'movie',
      title: 'Dune: Part Two',
      subtitle: '2024',
      score: 0.91,
    };
    expect(SearchItemResultSchema.parse(item).score).toBe(0.91);
    expect(SearchResultSchema.parse(item)).toEqual(item);
  });

  it('parses an external_item result', () => {
    const ext = {
      type: 'external_item',
      provider: 'tmdb',
      externalId: '693134',
      category: 'movie',
      title: 'Dune: Part Two',
    };
    expect(ExternalItemResultSchema.parse(ext)).toEqual(ext);
    expect(SearchResultSchema.parse(ext)).toEqual(ext);
  });

  it('rejects an unknown result type', () => {
    expect(() => SearchResultSchema.parse({ type: 'place_review', id: UUID_A })).toThrow();
  });

  it('rejects an external_item with an unknown provider or category', () => {
    expect(() =>
      SearchResultSchema.parse({
        type: 'external_item',
        provider: 'imdb',
        externalId: 'x',
        category: 'movie',
        title: 't',
      }),
    ).toThrow();
    expect(() =>
      SearchResultSchema.parse({
        type: 'external_item',
        provider: 'tmdb',
        externalId: 'x',
        category: 'spaceship',
        title: 't',
      }),
    ).toThrow();
  });
});

describe('search response schemas (P6r)', () => {
  it('parses a Top response with the three sections', () => {
    const top = {
      sections: {
        people: [{ type: 'person', id: UUID_A, username: 'jake', displayName: 'Jake' }],
        lists: [],
        titles: [],
      },
    };
    expect(SearchTopResponseSchema.parse(top).sections.people).toHaveLength(1);
    expect(SearchTopSectionsSchema.parse(top.sections).lists).toEqual([]);
  });

  it('parses a list response carrying the sparse flag', () => {
    const resp = {
      results: [{ type: 'item', id: UUID_A, category: 'restaurant', title: 'Lucali' }],
      sparse: true,
    };
    expect(SearchListResponseSchema.parse(resp).sparse).toBe(true);
  });
});

describe('shouldFallBackExternal (P6j / I4)', () => {
  it('falls back for Titles only when local count is under the threshold', () => {
    expect(EXTERNAL_FALLBACK_THRESHOLDS.titles).toBe(5);
    expect(shouldFallBackExternal(4, 'titles')).toBe(true);
    expect(shouldFallBackExternal(5, 'titles')).toBe(false);
    expect(shouldFallBackExternal(20, 'titles')).toBe(false);
  });

  it('falls back for Places only when local count is under the threshold', () => {
    expect(EXTERNAL_FALLBACK_THRESHOLDS.places).toBe(3);
    expect(shouldFallBackExternal(2, 'places')).toBe(true);
    expect(shouldFallBackExternal(3, 'places')).toBe(false);
  });

  it('never falls back for People / Lists / Top', () => {
    expect(shouldFallBackExternal(0, 'people')).toBe(false);
    expect(shouldFallBackExternal(0, 'lists')).toBe(false);
    expect(shouldFallBackExternal(0, 'top')).toBe(false);
  });
});

describe('isSearchQueryLongEnough (P6v)', () => {
  it('requires at least the minimum trimmed length', () => {
    expect(MIN_SEARCH_QUERY_LENGTH).toBe(2);
    expect(isSearchQueryLongEnough('a')).toBe(false);
    expect(isSearchQueryLongEnough('  a ')).toBe(false);
    expect(isSearchQueryLongEnough('')).toBe(false);
    expect(isSearchQueryLongEnough('ab')).toBe(true);
    expect(isSearchQueryLongEnough('  dune ')).toBe(true);
  });
});
