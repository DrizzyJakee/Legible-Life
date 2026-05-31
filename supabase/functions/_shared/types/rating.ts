import type { Visibility } from './visibility.ts';

/**
 * Rating row from the `ratings` table. Field shapes mirror §10 (`ratings`).
 *
 * `rating_value` is 0 – 5 with 0.01 precision (e.g. 4.82) — the star drag snaps to
 * 0.1, typed entry allows 0.01 — validated by the Zod schema in
 * `@legible/validators` and stored as `numeric(3,2)`. 0 is a valid, intentional
 * rating.
 */
export interface Rating {
  id: string;
  user_id: string;
  item_id: string;
  rating_value: number;
  review_text: string | null;
  visibility: Visibility;
  experienced_at: string | null;
  created_at: string;
  updated_at: string;
}

/**
 * `POST /ratings` body (§18 `CreateRatingRequest`). `ratingValue` is validated
 * 0–5 with 0.01 precision by the Zod schema; `mediaAssetIds` is 0–6 gallery photos
 * attached via the Phase 2 media pipeline. `addToRankingIds` is accepted but a
 * documented no-op until rankings land in Phase 7.
 */
export interface CreateRatingRequest {
  itemId: string;
  ratingValue: number;
  reviewText?: string;
  mediaAssetIds?: string[];
  tagIds?: string[];
  experiencedAt?: string;
  visibility: Visibility;
  addToRankingIds?: string[];
}

/** `PATCH /ratings/:id` body — the editable subset of {@link CreateRatingRequest}. */
export interface UpdateRatingRequest {
  ratingValue?: number;
  reviewText?: string;
  mediaAssetIds?: string[];
  tagIds?: string[];
  experiencedAt?: string;
  visibility?: Visibility;
  addToRankingIds?: string[];
}
