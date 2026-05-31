export type { ExternalProvider, ExternalSearchHit, NormalizedItem } from './types';
export { joinSubtitle, normalizedToHit, yearOf } from './types';

export type { TmdbPayload, TmdbSearchResponse } from './tmdb';
export { normalizeTmdb, searchTmdb } from './tmdb';

export type { GoogleBooksSearchResponse, GoogleBooksVolume } from './google-books';
export { normalizeGoogleBooks, searchGoogleBooks } from './google-books';

export type { GooglePlace, GooglePlacesSearchResponse } from './google-places';
export { normalizeGooglePlaces, searchGooglePlaces } from './google-places';

export type { SpotifyArtist, SpotifyImage, SpotifyPayload, SpotifySearchResponse } from './spotify';
export { normalizeSpotify, searchSpotify } from './spotify';
