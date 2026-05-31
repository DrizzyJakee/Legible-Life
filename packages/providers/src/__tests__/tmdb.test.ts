import { describe, expect, it } from 'vitest';

import { normalizeTmdb, searchTmdb } from '../tmdb';

import { tmdbMovieFixture, tmdbMovieSearchResponse, tmdbTvFixture } from './fixtures';

describe('normalizeTmdb', () => {
  it('normalizes a movie payload', () => {
    const item = normalizeTmdb(tmdbMovieFixture, 'movie');
    expect(item.category).toBe('movie');
    expect(item.source).toBe('tmdb');
    expect(item.sourceId).toBe('693134');
    expect(item.title).toBe('Dune: Part Two');
    expect(item.subtitle).toBe('2024 · Science Fiction');
    expect(item.imageUrl).toBe('https://image.tmdb.org/t/p/w500/8b8R8l88Qje9dn9OE8PY05Nxl1X.jpg');
    expect(item.metadata).toEqual({ year: 2024 });
  });

  it('normalizes a tv payload into the show category by year', () => {
    const item = normalizeTmdb(tmdbTvFixture, 'tv');
    expect(item.category).toBe('show');
    expect(item.source).toBe('tmdb');
    expect(item.sourceId).toBe('95396');
    expect(item.title).toBe('Severance');
    expect(item.subtitle).toBe('2022 · Drama');
  });

  it('produces a stable sourceId across repeated normalization', () => {
    expect(normalizeTmdb(tmdbMovieFixture, 'movie').sourceId).toBe(
      normalizeTmdb(tmdbMovieFixture, 'movie').sourceId,
    );
  });

  it('omits image and subtitle when the payload lacks them', () => {
    const item = normalizeTmdb({ id: 1, title: 'Untitled' }, 'movie');
    expect(item.imageUrl).toBeUndefined();
    expect(item.subtitle).toBeUndefined();
    expect(item.metadata).toEqual({});
  });
});

describe('searchTmdb (P6k)', () => {
  it('maps a search response to external_item candidates', () => {
    const hits = searchTmdb(tmdbMovieSearchResponse, 'movie');
    expect(hits).toHaveLength(2);
    expect(hits[0]).toEqual({
      provider: 'tmdb',
      externalId: '693134',
      category: 'movie',
      title: 'Dune: Part Two',
      subtitle: '2024 · Science Fiction',
      imageUrl: 'https://image.tmdb.org/t/p/w500/8b8R8l88Qje9dn9OE8PY05Nxl1X.jpg',
    });
    expect(hits[1]?.externalId).toBe('438631');
  });

  it('returns [] for an empty / missing results array and skips titleless rows', () => {
    expect(searchTmdb({}, 'movie')).toEqual([]);
    expect(searchTmdb({ results: [{ id: 9 }] }, 'movie')).toEqual([]);
  });
});
