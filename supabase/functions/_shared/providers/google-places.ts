import type { Category } from '@legible/types';

import type { ExternalSearchHit, NormalizedItem } from './types.ts';
import { normalizedToHit } from './types.ts';

/** Permissive shape of a Google Places Details / Find Place result. */
export interface GooglePlace {
  place_id: string;
  name?: string;
  formatted_address?: string;
  geometry?: { location?: { lat?: number; lng?: number } };
  types?: string[];
  address_components?: Array<{ long_name: string; short_name: string; types: string[] }>;
}

/** Map Google Places `types` to a Legible category, defaulting to `place`. */
function categoryFromTypes(types: string[] | undefined): Category {
  const set = new Set(types ?? []);
  if (set.has('bar') || set.has('night_club')) return 'bar';
  if (set.has('restaurant') || set.has('cafe') || set.has('meal_takeaway') || set.has('food')) {
    return 'restaurant';
  }
  return 'place';
}

function componentOf(
  components: GooglePlace['address_components'],
  type: string,
): string | undefined {
  const match = (components ?? []).find((c) => c.types.includes(type));
  return match?.long_name;
}

/** Normalize a Google Places result into a `restaurant` / `bar` / `place` item. */
export function normalizeGooglePlaces(place: GooglePlace): NormalizedItem {
  const lat = place.geometry?.location?.lat;
  const lng = place.geometry?.location?.lng;
  const city = componentOf(place.address_components, 'locality');
  const region = componentOf(place.address_components, 'administrative_area_level_1');
  const country = componentOf(place.address_components, 'country');

  return {
    category: categoryFromTypes(place.types),
    source: 'google_places',
    sourceId: place.place_id,
    title: place.name ?? '',
    metadata: {},
    ...(place.formatted_address !== undefined ? { subtitle: place.formatted_address } : {}),
    ...(typeof lat === 'number' ? { locationLat: lat } : {}),
    ...(typeof lng === 'number' ? { locationLng: lng } : {}),
    ...(city !== undefined ? { city } : {}),
    ...(region !== undefined ? { region } : {}),
    ...(country !== undefined ? { country } : {}),
  };
}

/** Permissive shape of a Google Places Text Search response. */
export interface GooglePlacesSearchResponse {
  results?: GooglePlace[];
}

/** Map a Google Places text-search response to external place candidates (project I4). */
export function searchGooglePlaces(response: GooglePlacesSearchResponse): ExternalSearchHit[] {
  return (response.results ?? [])
    .map(normalizeGooglePlaces)
    .filter((item) => item.title.length > 0)
    .map(normalizedToHit);
}
