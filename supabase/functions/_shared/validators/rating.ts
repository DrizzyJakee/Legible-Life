import { z } from 'zod';

import { VisibilitySchema } from './visibility.ts';

/**
 * Rating value is 0 – 5 with 0.01 precision (e.g. 4.82). The star drag snaps to
 * 0.1; typed entry on the Rate screen allows 0.01. 0 is a valid, intentional
 * rating — "unrated" just means nothing was published. The hundredth-step check is
 * a refinement that rejects e.g. 4.825. It is deliberately **float-tolerant**:
 * hundredths are not binary-exact, so an exact `n * 100 === Math.round(n * 100)`
 * would wrongly reject values like 0.07 / 4.82 (the same class of float bug the
 * earlier tenth-step rule guarded against).
 */
export const RatingValueSchema = z
  .number()
  .min(0)
  .max(5.0)
  .refine((n) => Math.abs(n * 100 - Math.round(n * 100)) < 1e-9, {
    message: 'rating_value must be a multiple of 0.01',
  });

export const RatingSchema = z.object({
  id: z.string().uuid(),
  user_id: z.string().uuid(),
  item_id: z.string().uuid(),
  rating_value: RatingValueSchema,
  review_text: z.string().nullable(),
  visibility: VisibilitySchema,
  experienced_at: z.string().nullable(),
  created_at: z.string(),
  updated_at: z.string(),
});

/** Maximum gallery photos attachable to a single rating (project D4). */
export const MAX_RATING_PHOTOS = 6;

/**
 * `POST /ratings` body (§18 `CreateRatingRequest`). Rejects the D7 invalids:
 * out-of-range / non-hundredth-step `ratingValue`, missing `itemId`, a `visibility`
 * outside the enum, and more than {@link MAX_RATING_PHOTOS} photos.
 */
export const CreateRatingRequestSchema = z.object({
  itemId: z.string().uuid(),
  ratingValue: RatingValueSchema,
  reviewText: z.string().optional(),
  mediaAssetIds: z.array(z.string().uuid()).max(MAX_RATING_PHOTOS).optional(),
  tagIds: z.array(z.string().uuid()).optional(),
  experiencedAt: z.string().optional(),
  visibility: VisibilitySchema,
  addToRankingIds: z.array(z.string().uuid()).optional(),
});

/** `PATCH /ratings/:id` body — the editable subset, every field optional. */
export const UpdateRatingRequestSchema = z.object({
  ratingValue: RatingValueSchema.optional(),
  reviewText: z.string().optional(),
  mediaAssetIds: z.array(z.string().uuid()).max(MAX_RATING_PHOTOS).optional(),
  tagIds: z.array(z.string().uuid()).optional(),
  experiencedAt: z.string().optional(),
  visibility: VisibilitySchema.optional(),
  addToRankingIds: z.array(z.string().uuid()).optional(),
});
