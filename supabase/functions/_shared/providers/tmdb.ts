import type { ExternalSearchHit, NormalizedItem } from './types.ts';
import { joinSubtitle, normalizedToHit, yearOf } from './types.ts';

const TMDB_IMAGE_BASE = 'https://image.tmdb.org/t/p/w500';

/**
 * Permissive shape of a TMDB movie or TV detail payload. TMDB returns `title`
 * for movies and `name` for TV, plus `release_date` / `first_air_date`.
 */
export interface TmdbPayload {
  id: number;
  title?: string;
  name?: string;
  release_date?: string;
  first_air_date?: string;
  poster_path?: string | null;
  overview?: string;
  genres?: Array<{ id?: number; name: string }>;
}

function firstGenre(genres: TmdbPayload['genres']): string | undefined {
  return genres && genres.length > 0 ? genres[0]?.name : undefined;
}

/** Normalize a TMDB movie (`kind: 'movie'`) or TV show (`kind: 'tv'`) payload. */
export function normalizeTmdb(payload: TmdbPayload, kind: 'movie' | 'tv'): NormalizedItem {
  const isMovie = kind === 'movie';
  const title = (isMovie ? payload.title : payload.name) ?? '';
  const year = yearOf(isMovie ? payload.release_date : payload.first_air_date);
  const subtitle = joinSubtitle([year, firstGenre(payload.genres)]);
  const imageUrl = payload.poster_path ? `${TMDB_IMAGE_BASE}${payload.poster_path}` : undefined;
  const description = payload.overview;

  return {
    category: isMovie ? 'movie' : 'show',
    source: 'tmdb',
    sourceId: String(payload.id),
    title,
    metadata: year !== undefined ? { year: Number(year) } : {},
    ...(subtitle !== undefined ? { subtitle } : {}),
    ...(imageUrl !== undefined ? { imageUrl } : {}),
    ...(description !== undefined && description.length > 0 ? { description } : {}),
  };
}

/**
 * Permissive shape of a TMDB `/search/{movie,tv}` response. Result items share
 * the detail payload's fields the normalizer reads (id, title/name, dates,
 * poster); they carry `genre_ids` rather than `genres`, so the subtitle is just
 * the year — acceptable for a search candidate.
 */
export interface TmdbSearchResponse {
  results?: TmdbPayload[];
}

/** Map a TMDB search response to external candidates (project I4). */
export function searchTmdb(
  response: TmdbSearchResponse,
  kind: 'movie' | 'tv',
): ExternalSearchHit[] {
  return (response.results ?? [])
    .map((payload) => normalizeTmdb(payload, kind))
    .filter((item) => item.title.length > 0)
    .map(normalizedToHit);
}
