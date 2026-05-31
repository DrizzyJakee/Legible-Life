import type { Category } from './category.ts';
import type { ExternalProvider } from './item.ts';
import type { PublicProfile } from './profile.ts';

/**
 * Search screen tabs (project I1). Exactly these five, in this order — People is
 * never gated (search includes people from day one). There are no extra tabs or
 * filter chips (locked navigation), mirroring the feed's three-tab lock.
 */
export const SEARCH_TAB_VALUES = ['top', 'people', 'lists', 'titles', 'places'] as const;
export type SearchTab = (typeof SEARCH_TAB_VALUES)[number];

/** Minimal item preview shown inside a ranking search result (§18 `ItemPreview`). */
export interface ItemPreview {
  id: string;
  title: string;
  imageUrl?: string;
}

/** A person result (§18 `SearchResult` `person`). Identity is public — no counts. */
export interface PersonResult {
  type: 'person';
  id: string;
  username: string;
  displayName: string;
  avatarUrl?: string;
}

/** A list result (§18 `SearchResult` `ranking`). `creator` is the minimal public profile. */
export interface RankingResult {
  type: 'ranking';
  id: string;
  title: string;
  creator: PublicProfile;
  previewItems: ItemPreview[];
}

/** A local catalog item result (§18 `SearchResult` `item`); `score` is the relevance rank. */
export interface SearchItemResult {
  type: 'item';
  id: string;
  category: Category;
  title: string;
  subtitle?: string;
  imageUrl?: string;
  score?: number;
}

/**
 * An external (not-yet-imported) candidate (§18 `SearchResult` `external_item`).
 * Tapping it imports via the Phase 3 `POST /items/import-external` (provider +
 * externalId + category — never an arbitrary URL, the SSRF guard).
 */
export interface ExternalItemResult {
  type: 'external_item';
  provider: ExternalProvider;
  externalId: string;
  category: Category;
  title: string;
  subtitle?: string;
  imageUrl?: string;
}

/** The §18 `SearchResult` union, discriminated by `type`. */
export type SearchResult = PersonResult | RankingResult | SearchItemResult | ExternalItemResult;

/**
 * The sectioned **Top** tab body (scope decision 3): People first, then Lists,
 * then Titles, each capped server-side so People is surfaced prominently (I2).
 */
export interface SearchTopSections {
  people: PersonResult[];
  lists: RankingResult[];
  titles: SearchItemResult[];
}

/** `GET /search?tab=top` body. */
export interface SearchTopResponse {
  sections: SearchTopSections;
}

/**
 * `GET /search?tab=people|lists|titles|places` body. `sparse` is true for
 * Titles/Places when local `count < N`, signalling the client to fire the
 * non-blocking external second pass (project I4); always false for People/Lists.
 */
export interface SearchListResponse {
  results: SearchResult[];
  sparse: boolean;
}
