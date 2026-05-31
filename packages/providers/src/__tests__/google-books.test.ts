import { describe, expect, it } from 'vitest';

import { normalizeGoogleBooks, searchGoogleBooks } from '../google-books';

import { googleBooksFixture, googleBooksSearchResponse } from './fixtures';

describe('normalizeGoogleBooks', () => {
  it('normalizes a volume into a book item', () => {
    const item = normalizeGoogleBooks(googleBooksFixture);
    expect(item.category).toBe('book');
    expect(item.source).toBe('google_books');
    expect(item.sourceId).toBe('OZAfBQAAQBAJ');
    expect(item.title).toBe('A Little Life');
    expect(item.subtitle).toBe('Hanya Yanagihara · 2015');
    expect(item.imageUrl).toBe('https://books.google.com/books/content?id=OZAfBQAAQBAJ&zoom=1');
  });

  it('falls back to the small thumbnail when no full thumbnail exists', () => {
    const item = normalizeGoogleBooks({
      id: 'x',
      volumeInfo: { title: 'T', imageLinks: { smallThumbnail: 'small.jpg' } },
    });
    expect(item.imageUrl).toBe('small.jpg');
  });

  it('omits subtitle when there are no authors or date', () => {
    const item = normalizeGoogleBooks({ id: 'y', volumeInfo: { title: 'Solo' } });
    expect(item.subtitle).toBeUndefined();
  });
});

describe('searchGoogleBooks (P6k)', () => {
  it('maps a volumes response to external book candidates', () => {
    const hits = searchGoogleBooks(googleBooksSearchResponse);
    expect(hits).toHaveLength(2);
    expect(hits[0]).toMatchObject({
      provider: 'google_books',
      externalId: 'OZAfBQAAQBAJ',
      category: 'book',
      title: 'A Little Life',
    });
    expect(hits[1]?.title).toBe('The People in the Trees');
  });

  it('returns [] for a missing items array', () => {
    expect(searchGoogleBooks({})).toEqual([]);
  });
});
