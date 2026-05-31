import type { ExternalSearchHit, NormalizedItem } from './types.ts';
import { joinSubtitle, normalizedToHit, yearOf } from './types.ts';

/** Permissive shape of a Google Books `volume` resource. */
export interface GoogleBooksVolume {
  id: string;
  volumeInfo?: {
    title?: string;
    subtitle?: string;
    authors?: string[];
    publishedDate?: string;
    description?: string;
    imageLinks?: { thumbnail?: string; smallThumbnail?: string };
  };
}

/** Normalize a Google Books volume into a `book` item. */
export function normalizeGoogleBooks(volume: GoogleBooksVolume): NormalizedItem {
  const info = volume.volumeInfo ?? {};
  const title = info.title ?? '';
  const authors = info.authors && info.authors.length > 0 ? info.authors.join(', ') : undefined;
  const subtitle = joinSubtitle([authors, yearOf(info.publishedDate)]);
  const imageUrl = info.imageLinks?.thumbnail ?? info.imageLinks?.smallThumbnail;
  const description = info.description;

  return {
    category: 'book',
    source: 'google_books',
    sourceId: volume.id,
    title,
    metadata: {},
    ...(subtitle !== undefined ? { subtitle } : {}),
    ...(imageUrl !== undefined ? { imageUrl } : {}),
    ...(description !== undefined && description.length > 0 ? { description } : {}),
  };
}

/** Permissive shape of a Google Books `volumes?q=` response. */
export interface GoogleBooksSearchResponse {
  items?: GoogleBooksVolume[];
}

/** Map a Google Books search response to external `book` candidates (project I4). */
export function searchGoogleBooks(response: GoogleBooksSearchResponse): ExternalSearchHit[] {
  return (response.items ?? [])
    .map(normalizeGoogleBooks)
    .filter((item) => item.title.length > 0)
    .map(normalizedToHit);
}
