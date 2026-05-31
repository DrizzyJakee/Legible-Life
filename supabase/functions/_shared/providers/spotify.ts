import type { ExternalSearchHit, NormalizedItem } from './types.ts';
import { joinSubtitle, normalizedToHit, yearOf } from './types.ts';

export interface SpotifyArtist {
  name: string;
}

export interface SpotifyImage {
  url: string;
  width?: number;
  height?: number;
}

/** Permissive shape of a Spotify album or track object. */
export interface SpotifyPayload {
  id: string;
  name?: string;
  artists?: SpotifyArtist[];
  release_date?: string;
  images?: SpotifyImage[];
  album?: { images?: SpotifyImage[]; release_date?: string };
}

function artistsLabel(artists: SpotifyArtist[] | undefined): string | undefined {
  if (!artists || artists.length === 0) return undefined;
  return artists.map((a) => a.name).join(', ');
}

function firstImage(images: SpotifyImage[] | undefined): string | undefined {
  return images && images.length > 0 ? images[0]?.url : undefined;
}

/** Normalize a Spotify album (`kind: 'album'`) or track (`kind: 'track'`) object. */
export function normalizeSpotify(obj: SpotifyPayload, kind: 'album' | 'track'): NormalizedItem {
  const isAlbum = kind === 'album';
  const artist = artistsLabel(obj.artists);
  const year = isAlbum ? yearOf(obj.release_date) : yearOf(obj.album?.release_date);
  const subtitle = joinSubtitle([artist, isAlbum ? year : undefined]);
  const imageUrl = isAlbum ? firstImage(obj.images) : firstImage(obj.album?.images);

  return {
    category: isAlbum ? 'album' : 'song',
    source: 'spotify',
    sourceId: obj.id,
    title: obj.name ?? '',
    metadata: {},
    ...(subtitle !== undefined ? { subtitle } : {}),
    ...(imageUrl !== undefined ? { imageUrl } : {}),
  };
}

/** Permissive shape of a Spotify `/search?type=album,track` response. */
export interface SpotifySearchResponse {
  albums?: { items?: SpotifyPayload[] };
  tracks?: { items?: SpotifyPayload[] };
}

/** Map a Spotify search response (albums + tracks) to external candidates (project I4). */
export function searchSpotify(response: SpotifySearchResponse): ExternalSearchHit[] {
  const albums = (response.albums?.items ?? []).map((album) => normalizeSpotify(album, 'album'));
  const tracks = (response.tracks?.items ?? []).map((track) => normalizeSpotify(track, 'track'));
  return [...albums, ...tracks].filter((item) => item.title.length > 0).map(normalizedToHit);
}
