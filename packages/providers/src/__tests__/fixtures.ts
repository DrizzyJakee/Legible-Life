import type { GoogleBooksSearchResponse, GoogleBooksVolume } from '../google-books';
import type { GooglePlace, GooglePlacesSearchResponse } from '../google-places';
import type { SpotifyPayload, SpotifySearchResponse } from '../spotify';
import type { TmdbPayload, TmdbSearchResponse } from '../tmdb';

/** Committed provider payload samples — trimmed to the fields the normalizers read. */

export const tmdbMovieFixture: TmdbPayload = {
  id: 693134,
  title: 'Dune: Part Two',
  release_date: '2024-03-01',
  poster_path: '/8b8R8l88Qje9dn9OE8PY05Nxl1X.jpg',
  overview: 'Paul Atreides unites with the Fremen.',
  genres: [
    { id: 878, name: 'Science Fiction' },
    { id: 12, name: 'Adventure' },
  ],
};

export const tmdbTvFixture: TmdbPayload = {
  id: 95396,
  name: 'Severance',
  first_air_date: '2022-02-18',
  poster_path: '/lFf6LLrQjYldcZItzOkGmMMigP7.jpg',
  overview: 'Mark leads a team whose memories have been surgically divided.',
  genres: [{ id: 18, name: 'Drama' }],
};

export const googleBooksFixture: GoogleBooksVolume = {
  id: 'OZAfBQAAQBAJ',
  volumeInfo: {
    title: 'A Little Life',
    authors: ['Hanya Yanagihara'],
    publishedDate: '2015-03-10',
    description: 'A novel of friendship and trauma in New York City.',
    imageLinks: {
      smallThumbnail: 'https://books.google.com/books/content?id=OZAfBQAAQBAJ&zoom=5',
      thumbnail: 'https://books.google.com/books/content?id=OZAfBQAAQBAJ&zoom=1',
    },
  },
};

export const googlePlacesFixture: GooglePlace = {
  place_id: 'ChIJ_VQ_iV1ZwokRWLR_5o',
  name: 'Via Carota',
  formatted_address: '51 Grove St, New York, NY 10014, USA',
  geometry: { location: { lat: 40.7327, lng: -74.0027 } },
  types: ['restaurant', 'food', 'point_of_interest', 'establishment'],
  address_components: [
    { long_name: 'New York', short_name: 'New York', types: ['locality', 'political'] },
    {
      long_name: 'New York',
      short_name: 'NY',
      types: ['administrative_area_level_1', 'political'],
    },
    { long_name: 'United States', short_name: 'US', types: ['country', 'political'] },
  ],
};

export const googlePlacesBarFixture: GooglePlace = {
  place_id: 'ChIJ-c4-w8VZwokRC_a0DkPp7v0',
  name: 'Attaboy',
  formatted_address: '134 Eldridge St, New York, NY 10002, USA',
  geometry: { location: { lat: 40.7185, lng: -73.9905 } },
  types: ['bar', 'point_of_interest', 'establishment'],
};

export const spotifyAlbumFixture: SpotifyPayload = {
  id: '3mH6qwIy9crq0I9YQbOuDf',
  name: 'Blonde',
  artists: [{ name: 'Frank Ocean' }],
  release_date: '2016-08-20',
  images: [
    { url: 'https://i.scdn.co/image/blonde-640', width: 640, height: 640 },
    { url: 'https://i.scdn.co/image/blonde-300', width: 300, height: 300 },
  ],
};

export const spotifyTrackFixture: SpotifyPayload = {
  id: '4PhsKqMdgMEUSstTDAmMpg',
  name: 'Pyramids',
  artists: [{ name: 'Frank Ocean' }],
  album: {
    release_date: '2012-07-10',
    images: [{ url: 'https://i.scdn.co/image/channel-orange-640', width: 640, height: 640 }],
  },
};

/** Search-by-query response samples — wrap the by-id fixtures in each provider's list shape. */

export const tmdbMovieSearchResponse: TmdbSearchResponse = {
  results: [tmdbMovieFixture, { id: 438631, title: 'Dune', release_date: '2021-10-22' }],
};

export const googleBooksSearchResponse: GoogleBooksSearchResponse = {
  items: [
    googleBooksFixture,
    { id: 'qf8wEAAAQBAJ', volumeInfo: { title: 'The People in the Trees' } },
  ],
};

export const googlePlacesSearchResponse: GooglePlacesSearchResponse = {
  results: [googlePlacesFixture, googlePlacesBarFixture],
};

export const spotifySearchResponse: SpotifySearchResponse = {
  albums: { items: [spotifyAlbumFixture] },
  tracks: { items: [spotifyTrackFixture] },
};
