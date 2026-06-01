import { LISTS_HUB_TAB_VALUES } from '@legible/types';
import { z } from 'zod';

import { CategorySchema } from './category.ts';
import { PublicProfileSchema } from './profile.ts';
import { ItemPreviewSchema } from './search.ts';
import { VisibilitySchema } from './visibility.ts';

export const RankingSchema = z.object({
  id: z.string().uuid(),
  user_id: z.string().uuid(),
  title: z.string(),
  slug: z.string().nullable(),
  description: z.string().nullable(),
  category: CategorySchema.nullable(),
  visibility: VisibilitySchema,
  cover_image_url: z.string().nullable(),
  is_featured_on_profile: z.boolean(),
  featured_by_legible: z.boolean(),
  source_ranking_id: z.string().uuid().nullable(),
  source_ranking_title: z.string().nullable(),
  created_at: z.string(),
  updated_at: z.string(),
});

export const RankingItemSchema = z.object({
  id: z.string().uuid(),
  ranking_id: z.string().uuid(),
  item_id: z.string().uuid(),
  position: z.number().int().nonnegative(),
  note: z.string().nullable(),
  created_at: z.string(),
});

// ---------------------------------------------------------------------------
// §18 Lists/Rankings request + response DTOs (Phase 7). Mirror the hand types
// in @legible/types; the inline `Equals` markers in __tests__/ranking.test.ts
// fail typecheck on any drift.
// ---------------------------------------------------------------------------

/** Server-enforced bounds. */
export const MAX_RANKING_TITLE_LENGTH = 200;
export const MAX_RANKING_DESCRIPTION_LENGTH = 2000;
export const MAX_RANKING_NOTE_LENGTH = 500;
/** Cap on items per create / add-items request. */
export const MAX_RANKING_ITEMS = 100;

/** An item being added to a ranking (item id + optional per-item note). */
export const RankingItemInputSchema = z.object({
  itemId: z.string().uuid(),
  note: z.string().max(MAX_RANKING_NOTE_LENGTH).optional(),
});

/** `POST /rankings` body (project H1). */
export const CreateRankingRequestSchema = z.object({
  title: z.string().trim().min(1).max(MAX_RANKING_TITLE_LENGTH),
  description: z.string().max(MAX_RANKING_DESCRIPTION_LENGTH).optional(),
  category: CategorySchema.optional(),
  visibility: VisibilitySchema,
  coverMediaAssetId: z.string().uuid().optional(),
  items: z.array(RankingItemInputSchema).max(MAX_RANKING_ITEMS).optional(),
});

/** `PATCH /rankings/:id` body — every field optional (owner-only, project H1). */
export const UpdateRankingRequestSchema = z.object({
  title: z.string().trim().min(1).max(MAX_RANKING_TITLE_LENGTH).optional(),
  description: z.string().max(MAX_RANKING_DESCRIPTION_LENGTH).optional(),
  category: CategorySchema.optional(),
  visibility: VisibilitySchema.optional(),
  coverMediaAssetId: z.string().uuid().optional(),
});

/** `POST /rankings/:id/items` body — append items (project H1). */
export const AddRankingItemsRequestSchema = z.object({
  items: z.array(RankingItemInputSchema).min(1).max(MAX_RANKING_ITEMS),
});

/**
 * `PATCH /rankings/:id/reorder` body — the full new order (project H2). Non-empty;
 * the server verifies it is a permutation of the ranking's current item ids.
 */
export const ReorderRankingRequestSchema = z.object({
  itemIds: z.array(z.string().uuid()).min(1),
});

/** Save/comment/share counts (project H3); `shares` is always 0 in MVP. */
export const RankingCountsSchema = z.object({
  saves: z.number().int().nonnegative(),
  comments: z.number().int().nonnegative(),
  shares: z.number().int().nonnegative(),
});

/** A ranked item as rendered in List Detail (H3) / Map (H9). */
export const RankingItemViewSchema = z.object({
  itemId: z.string().uuid(),
  position: z.number().int().nonnegative(),
  note: z.string().optional(),
  title: z.string(),
  imageUrl: z.string().optional(),
  category: CategorySchema,
  locationLat: z.number().optional(),
  locationLng: z.number().optional(),
});

/** A ranking card for the Lists Hub / feed (project H5). */
export const RankingSummarySchema = z.object({
  id: z.string().uuid(),
  title: z.string(),
  creator: PublicProfileSchema,
  coverImageUrl: z.string().optional(),
  previewItems: z.array(ItemPreviewSchema),
  itemCount: z.number().int().nonnegative().optional(),
  category: CategorySchema.optional(),
  visibility: VisibilitySchema,
  counts: RankingCountsSchema,
});

/** Attribution to a live source ranking on a clone (project H4). */
export const RankingSourceRefSchema = z.object({
  id: z.string().uuid(),
  title: z.string(),
});

/** Per-viewer state on List Detail. */
export const RankingViewerStateSchema = z.object({
  isOwner: z.boolean(),
  liked: z.boolean(),
  saved: z.boolean(),
});

/** `GET /rankings/:id` body (project H3/H4). */
export const RankingDetailSchema = z.object({
  id: z.string().uuid(),
  title: z.string(),
  creator: PublicProfileSchema,
  description: z.string().optional(),
  category: CategorySchema.optional(),
  visibility: VisibilitySchema,
  coverImageUrl: z.string().optional(),
  activityEventId: z.string().uuid(),
  counts: RankingCountsSchema,
  items: z.array(RankingItemViewSchema),
  viewerState: RankingViewerStateSchema,
  sourceRanking: RankingSourceRefSchema.optional(),
  sourceDeleted: z.boolean(),
});

/** Lists Hub tab query param (project H5) — exactly the four locked tabs. */
export const ListsHubTabSchema = z.enum(LISTS_HUB_TAB_VALUES);

/** `GET /rankings/hub?tab=` body (project H5/H7). */
export const ListsHubResponseSchema = z.object({
  tab: ListsHubTabSchema,
  lists: z.array(RankingSummarySchema),
  featuredByLegible: z.array(RankingSummarySchema),
});

/** `POST /rankings/:id/make-my-version` body (project H4). */
export const MakeMyVersionResponseSchema = z.object({
  rankingId: z.string().uuid(),
});
