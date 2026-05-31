// `ratings` edge-function handler logic. Pure with respect to the runtime: it
// uses the shared @legible packages and the ports in ./types, and returns Web
// `Response` objects. Typechecked by `tsc -p functions/tsconfig.json`
// (ACCEPTANCE P3p) — no `any`, no Deno-only imports.
//
// The single activity_events row + item_stats/user_stats recompute are handled
// by the DB trigger (migration 0019); the handler does the upsert, the
// ownership-checked photo attach, the tag apply, and the rating_created emit.

import { emitRatingCreated } from '@legible/analytics';
import { CreateRatingRequestSchema, UpdateRatingRequestSchema } from '@legible/validators';

import type { RatingsContext, UpdateRatingFields } from './types.ts';

function json(data: unknown, status = 200): Response {
  return new Response(JSON.stringify(data), {
    status,
    headers: { 'content-type': 'application/json' },
  });
}

function fail(status: number, message: string): Response {
  return json({ error: message }, status);
}

function hasReview(text: string | undefined): boolean {
  return typeof text === 'string' && text.trim().length > 0;
}

/** POST /ratings — create or re-rate (upsert), attach 0–6 photos, apply tags, emit. */
export async function handleCreateRating(ctx: RatingsContext, req: Request): Promise<Response> {
  const user = ctx.user;
  if (!user) return fail(401, 'Authentication required.');

  const body: unknown = await req.json().catch(() => null);
  const parsed = CreateRatingRequestSchema.safeParse(body);
  if (!parsed.success) return fail(400, 'Invalid rating request.');
  const input = parsed.data;

  const category = await ctx.db.getItemCategory(input.itemId);
  if (!category) return fail(404, 'Item not found.');

  const assetIds = input.mediaAssetIds ?? [];
  for (const assetId of assetIds) {
    const owner = await ctx.db.assetOwner(assetId);
    if (owner !== user.id) return fail(403, 'You do not own one of the attached photos.');
  }

  const rating = await ctx.db.upsertRating({
    userId: user.id,
    itemId: input.itemId,
    ratingValue: input.ratingValue,
    reviewText: input.reviewText ?? null,
    visibility: input.visibility,
    experiencedAt: input.experiencedAt ?? null,
  });

  await ctx.db.replaceTags(rating.id, input.tagIds ?? []);
  await ctx.db.replaceGalleryPhotos(rating.id, user.id, assetIds);

  emitRatingCreated(ctx.analytics, {
    itemId: input.itemId,
    category,
    ratingValue: input.ratingValue,
    hasReview: hasReview(input.reviewText),
    photoCount: assetIds.length,
    visibility: input.visibility,
  });

  return json(rating, 201);
}

/** PATCH /ratings/:id — owner-only edit; the trigger re-syncs the event + stats. */
export async function handlePatchRating(
  ctx: RatingsContext,
  req: Request,
  id: string,
): Promise<Response> {
  const user = ctx.user;
  if (!user) return fail(401, 'Authentication required.');

  const owner = await ctx.db.getRatingOwner(id);
  if (owner === null) return fail(404, 'Rating not found.');
  if (owner !== user.id) return fail(403, 'You can only edit your own rating.');

  const body: unknown = await req.json().catch(() => null);
  const parsed = UpdateRatingRequestSchema.safeParse(body);
  if (!parsed.success) return fail(400, 'Invalid rating update.');
  const input = parsed.data;

  if (input.mediaAssetIds !== undefined) {
    for (const assetId of input.mediaAssetIds) {
      const assetOwner = await ctx.db.assetOwner(assetId);
      if (assetOwner !== user.id) return fail(403, 'You do not own one of the attached photos.');
    }
  }

  const fields: UpdateRatingFields = {
    ...(input.ratingValue !== undefined ? { ratingValue: input.ratingValue } : {}),
    ...(input.reviewText !== undefined ? { reviewText: input.reviewText } : {}),
    ...(input.visibility !== undefined ? { visibility: input.visibility } : {}),
    ...(input.experiencedAt !== undefined ? { experiencedAt: input.experiencedAt } : {}),
  };
  const updated = await ctx.db.updateRating(id, fields);
  if (!updated) return fail(404, 'Rating not found.');

  if (input.tagIds !== undefined) await ctx.db.replaceTags(id, input.tagIds);
  if (input.mediaAssetIds !== undefined) {
    await ctx.db.replaceGalleryPhotos(id, user.id, input.mediaAssetIds);
  }

  return json(updated, 200);
}

/** DELETE /ratings/:id — owner-only; the trigger removes the event + recomputes stats. */
export async function handleDeleteRating(ctx: RatingsContext, id: string): Promise<Response> {
  const user = ctx.user;
  if (!user) return fail(401, 'Authentication required.');

  const owner = await ctx.db.getRatingOwner(id);
  if (owner === null) return fail(404, 'Rating not found.');
  if (owner !== user.id) return fail(403, 'You can only delete your own rating.');

  await ctx.db.deleteRating(id);
  return new Response(null, { status: 204 });
}
