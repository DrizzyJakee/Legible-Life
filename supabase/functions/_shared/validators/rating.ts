import { z } from 'zod';

import { VisibilitySchema } from './visibility.ts';

/**
 * Rating value is 0 – 5 in 0.1 increments (e.g. 4.7). 0 is a valid, intentional
 * rating — "unrated" just means nothing was published. The tenth-step check is a
 * refinement that rejects e.g. 4.75. It is deliberately **float-tolerant**: tenths
 * are not binary-exact, so an exact `n * 10 === Math.round(n * 10)` would wrongly
 * reject 0.3 / 2.9 / 4.7 (unlike the old half-step rule, where halves were exact).
 */
export const RatingValueSchema = z
  .number()
  .min(0)
  .max(5.0)
  .refine((n) => Math.abs(n * 10 - Math.round(n * 10)) < 1e-9, {
    message: 'rating_value must be a multiple of 0.1',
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
 * out-of-range / non-tenth-step `ratingValue`, missing `itemId`, a `visibility`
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
