import { describe, expect, it } from 'vitest';

import { normalizeSpotify, searchSpotify } from '../spotify';

import { spotifyAlbumFixture, spotifySearchResponse, spotifyTrackFixture } from './fixtures';

describe('normalizeSpotify', () => {
  it('normalizes an album with artist and release year in the subtitle', () => {
    const item = normalizeSpotify(spotifyAlbumFixture, 'album');
    expect(item.category).toBe('album');
    expect(item.source).toBe('spotify');
    expect(item.sourceId).toBe('3mH6qwIy9crq0I9YQbOuDf');
    expect(item.title).toBe('Blonde');
    expect(item.subtitle).toBe('Frank Ocean · 2016');
    expect(item.imageUrl).toBe('https://i.scdn.co/image/blonde-640');
  });

  it('normalizes a track into the song category using the album image', () => {
    const item = normalizeSpotify(spotifyTrackFixture, 'track');
    expect(item.category).toBe('song');
    expect(item.sourceId).toBe('4PhsKqMdgMEUSstTDAmMpg');
    expect(item.title).toBe('Pyramids');
    expect(item.subtitle).toBe('Frank Ocean');
    expect(item.imageUrl).toBe('https://i.scdn.co/image/channel-orange-640');
  });

  it('omits subtitle when there are no artists', () => {
    const item = normalizeSpotify({ id: 'z', name: 'Instrumental' }, 'album');
    expect(item.subtitle).toBeUndefined();
  });
});

describe('searchSpotify (P6k)', () => {
  it('maps albums + tracks from a search response to external candidates', () => {
    const hits = searchSpotify(spotifySearchResponse);
    expect(hits).toHaveLength(2);
    const album = hits.find((h) => h.category === 'album');
    const song = hits.find((h) => h.category === 'song');
    expect(album).toMatchObject({ provider: 'spotify', externalId: '3mH6qwIy9crq0I9YQbOuDf' });
    expect(song?.externalId).toBe('4PhsKqMdgMEUSstTDAmMpg');
  });

  it('returns [] when neither albums nor tracks are present', () => {
    expect(searchSpotify({})).toEqual([]);
  });
});
