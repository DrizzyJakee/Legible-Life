import type { Category } from './category.ts';
import type { PublicProfile } from './profile.ts';
import type { ItemPreview } from './search.ts';
import type { Visibility } from './visibility.ts';

/**
 * Ranking row from the `rankings` table. Mirrors §10 (`rankings`) with the
 * Phase-1 forward-compat columns added (see SPEC §"Decisions locked at
 * /scope-feature"):
 *
 * - `featured_by_legible` — set by admin in Phase 11 to surface the ranking
 *   in the editorial "Featured by Legible" rail (Phase 7).
 * - `source_ranking_id` — non-null when this ranking was created via
 *   "Make My Version" (Phase 7); preserves attribution.
 *
 * Phase 7 also adds `source_ranking_title` (a clone-time snapshot of the source
 * title) so the tombstone survives the source's deletion — the `source_ranking_id`
 * FK is `ON DELETE SET NULL`, so without the snapshot a clone can't tell it ever
 * had a source once that source is gone (project H4 edge).
 */
export interface Ranking {
  id: string;
  user_id: string;
  title: string;
  slug: string | null;
  description: string | null;
  category: Category | null;
  visibility: Visibility;
  cover_image_url: string | null;
  is_featured_on_profile: boolean;
  featured_by_legible: boolean;
  source_ranking_id: string | null;
  source_ranking_title: string | null;
  created_at: string;
  updated_at: string;
}

/** RankingItem row from the `ranking_items` table. Mirrors §10. */
export interface RankingItem {
  id: string;
  ranking_id: string;
  item_id: string;
  position: number;
  note: string | null;
  created_at: string;
}

// ---------------------------------------------------------------------------
// §18 Lists/Rankings request + response DTOs (Phase 7). Pure TS — Zod schemas
// in @legible/validators mirror these one-to-one (compile-time `Equals`).
// ---------------------------------------------------------------------------

/** An item being added to a ranking: the item id + an optional per-item note. */
export interface RankingItemInput {
  itemId: string;
  note?: string;
}

/** `POST /rankings` body (project H1). `items` is the optional initial ordered set. */
export interface CreateRankingRequest {
  title: string;
  description?: string;
  category?: Category;
  visibility: Visibility;
  coverMediaAssetId?: string;
  items?: RankingItemInput[];
}

/** `PATCH /rankings/:id` body — every field optional; owner-only (project H1). */
export interface UpdateRankingRequest {
  title?: string;
  description?: string;
  category?: Category;
  visibility?: Visibility;
  coverMediaAssetId?: string;
}

/** `POST /rankings/:id/items` body — append items at the next positions (project H1). */
export interface AddRankingItemsRequest {
  items: RankingItemInput[];
}

/**
 * `PATCH /rankings/:id/reorder` body — the full new order as a permutation of the
 * ranking's current item ids (project H2). The server renumbers positions
 * transactionally; an empty array is rejected.
 */
export interface ReorderRankingRequest {
  itemIds: string[];
}

/** Save/comment/share counts shown on a list card + detail (project H3). */
export interface RankingCounts {
  saves: number;
  comments: number;
  /** Not tracked in MVP (no shares table) — always 0; the share button opens the OS sheet. */
  shares: number;
}

/**
 * A ranked item as rendered in List Detail (project H3) and on the Map (H9):
 * position, optional note, the item's preview fields, its category, and its
 * resolvable lat/lng when it is a place.
 */
export interface RankingItemView {
  itemId: string;
  position: number;
  note?: string;
  title: string;
  imageUrl?: string;
  category: Category;
  locationLat?: number;
  locationLng?: number;
}

/** A ranking card for the Lists Hub / feed (project H5). */
export interface RankingSummary {
  id: string;
  title: string;
  creator: PublicProfile;
  coverImageUrl?: string;
  previewItems: ItemPreview[];
  /** Total ranked items in the list, when the endpoint can provide it. */
  itemCount?: number;
  category?: Category;
  visibility: Visibility;
  counts: RankingCounts;
}

/** Attribution to a live source ranking on a "Make My Version" clone (project H4). */
export interface RankingSourceRef {
  id: string;
  title: string;
}

/** Per-viewer state on List Detail. */
export interface RankingViewerState {
  isOwner: boolean;
  liked: boolean;
  saved: boolean;
}

/**
 * `GET /rankings/:id` body (project H3/H4). When this ranking is a clone, either
 * `sourceRanking` is set (source still exists) or `sourceDeleted` is true and the
 * snapshot title is surfaced as the tombstone attribution.
 */
export interface RankingDetail {
  id: string;
  title: string;
  creator: PublicProfile;
  description?: string;
  category?: Category;
  visibility: Visibility;
  coverImageUrl?: string;
  /**
   * The list's `created_list` activity_event id — the social object the like +
   * comment thread hang off (reuses the Phase-5 post/engagement machinery).
   */
  activityEventId: string;
  counts: RankingCounts;
  items: RankingItemView[];
  viewerState: RankingViewerState;
  sourceRanking?: RankingSourceRef;
  sourceDeleted: boolean;
}

/** Lists Hub tabs (project H5) — exactly these four, in this order. */
export const LISTS_HUB_TAB_VALUES = ['featured', 'following', 'trending', 'friends'] as const;
export type ListsHubTab = (typeof LISTS_HUB_TAB_VALUES)[number];

/**
 * `GET /rankings/hub?tab=` body (project H5/H7). `lists` is the tab's scoped set;
 * `featuredByLegible` is the editorial rail (`featured_by_legible = true`),
 * rendered above algorithmic Featured and empty-state-safe.
 */
export interface ListsHubResponse {
  tab: ListsHubTab;
  lists: RankingSummary[];
  featuredByLegible: RankingSummary[];
}

/** `POST /rankings/:id/make-my-version` body — the new clone's id (project H4). */
export interface MakeMyVersionResponse {
  rankingId: string;
}
