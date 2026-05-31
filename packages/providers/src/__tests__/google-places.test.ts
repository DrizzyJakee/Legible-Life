import { describe, expect, it } from 'vitest';

import { normalizeGooglePlaces, searchGooglePlaces } from '../google-places';

import {
  googlePlacesBarFixture,
  googlePlacesFixture,
  googlePlacesSearchResponse,
} from './fixtures';

describe('normalizeGooglePlaces', () => {
  it('normalizes a restaurant with location and address components', () => {
    const item = normalizeGooglePlaces(googlePlacesFixture);
    expect(item.category).toBe('restaurant');
    expect(item.source).toBe('google_places');
    expect(item.sourceId).toBe('ChIJ_VQ_iV1ZwokRWLR_5o');
    expect(item.title).toBe('Via Carota');
    expect(item.subtitle).toBe('51 Grove St, New York, NY 10014, USA');
    expect(item.locationLat).toBeCloseTo(40.7327);
    expect(item.locationLng).toBeCloseTo(-74.0027);
    expect(item.city).toBe('New York');
    expect(item.region).toBe('New York');
    expect(item.country).toBe('United States');
  });

  it('maps a bar `types` entry to the bar category', () => {
    const item = normalizeGooglePlaces(googlePlacesBarFixture);
    expect(item.category).toBe('bar');
    expect(item.locationLat).toBeCloseTo(40.7185);
  });

  it('defaults unknown types to the place category and omits absent location', () => {
    const item = normalizeGooglePlaces({ place_id: 'p', name: 'Somewhere' });
    expect(item.category).toBe('place');
    expect(item.locationLat).toBeUndefined();
    expect(item.city).toBeUndefined();
  });
});

describe('searchGooglePlaces (P6k)', () => {
  it('maps a text-search response to external place candidates with category', () => {
    const hits = searchGooglePlaces(googlePlacesSearchResponse);
    expect(hits).toHaveLength(2);
    expect(hits[0]).toMatchObject({
      provider: 'google_places',
      externalId: 'ChIJ_VQ_iV1ZwokRWLR_5o',
      category: 'restaurant',
      title: 'Via Carota',
    });
    expect(hits[1]?.category).toBe('bar');
  });

  it('returns [] for a missing results array', () => {
    expect(searchGooglePlaces({})).toEqual([]);
  });
});
