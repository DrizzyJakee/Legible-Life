// Concrete Supabase-backed implementations of the ratings ports. EXCLUDED from
// `tsc -p functions/tsconfig.json` (Deno + supabase-js runtime only); exercised
// by the manual `M-rate-e2e` check. Types are intentionally loose here — the
// typechecked contract is in ./types.ts and ./handlers.ts. The activity_events
// + stats writes are the DB trigger's job (migration 0019), not this file's.

import { createClient } from 'npm:@supabase/supabase-js@2';

import { dispatchPushes } from '../notifications/runtime.ts';
import type { Category, Rating } from '@legible/types';

import type {
  AuthedUser,
  RatingsDbGateway,
  UpdateRatingFields,
  UpsertRatingInput,
} from './types.ts';

type SupabaseClient = ReturnType<typeof createClient>;

/**
 * Best-effort synchronous accolade recalc for the affected user (project K2,
 * Phase 9). A failure must NOT fail the user's primary write — the badge is
 * secondary to the rating. Recompute via the 0031 SQL evaluator.
 */
async function recalcAccolades(client: SupabaseClient, userId: string): Promise<void> {
  try {
    await client.rpc('recalculate_accolades', { p_user: userId });
  } catch (_e) {
    // swallow — the rating already committed.
  }
  // Phase 10: drain any accolade_earned push the recalc just created (project L3).
  await dispatchPushes(client, userId);
}

export async function getUserFromRequest(
  req: Request,
  supabaseUrl: string,
  serviceKey: string,
): Promise<AuthedUser | null> {
  const authHeader = req.headers.get('Authorization');
  if (!authHeader) return null;
  const token = authHeader.replace(/^Bearer\s+/i, '');
  const client = createClient(supabaseUrl, serviceKey);
  const { data, error } = await client.auth.getUser(token);
  if (error || !data.user) return null;
  return { id: data.user.id };
}

export function makeRatingsDbGateway(client: SupabaseClient): RatingsDbGateway {
  return {
    async getItemCategory(itemId: string): Promise<Category | null> {
      const { data } = await client.from('items').select('category').eq('id', itemId).maybeSingle();
      return (data?.category as Category | undefined) ?? null;
    },
    async assetOwner(assetId: string): Promise<string | null> {
      const { data } = await client
        .from('media_assets')
        .select('owner_id')
        .eq('id', assetId)
        .is('deleted_at', null)
        .maybeSingle();
      return (data?.owner_id as string | undefined) ?? null;
    },
    async upsertRating(input: UpsertRatingInput): Promise<Rating> {
      const { data, error } = await client
        .from('ratings')
        .upsert(
          {
            user_id: input.userId,
            item_id: input.itemId,
            rating_value: input.ratingValue,
            review_text: input.reviewText,
            visibility: input.visibility,
            experienced_at: input.experiencedAt,
            updated_at: new Date().toISOString(),
          },
          { onConflict: 'user_id,item_id' },
        )
        .select('*')
        .single();
      if (error || !data) throw error ?? new Error('upsertRating failed');
      await recalcAccolades(client, input.userId);
      return data as Rating;
    },
    async getRatingOwner(id: string): Promise<string | null> {
      const { data } = await client.from('ratings').select('user_id').eq('id', id).maybeSingle();
      return (data?.user_id as string | undefined) ?? null;
    },
    async updateRating(id: string, fields: UpdateRatingFields): Promise<Rating | null> {
      const patch: Record<string, unknown> = { updated_at: new Date().toISOString() };
      if (fields.ratingValue !== undefined) patch.rating_value = fields.ratingValue;
      if (fields.reviewText !== undefined) patch.review_text = fields.reviewText;
      if (fields.visibility !== undefined) patch.visibility = fields.visibility;
      if (fields.experiencedAt !== undefined) patch.experienced_at = fields.experiencedAt;
      const { data, error } = await client
        .from('ratings')
        .update(patch)
        .eq('id', id)
        .select('*')
        .maybeSingle();
      if (error) throw error;
      // A review added via PATCH bumps review_count (e.g. Movie Critic L2).
      if (data) await recalcAccolades(client, (data as Rating).user_id);
      return (data as Rating | null) ?? null;
    },
    async deleteRating(id: string): Promise<boolean> {
      // Remove polymorphic gallery attachments first (no FK to ratings), then
      // the rating row — the trigger drops the activity_event + recomputes stats.
      await client
        .from('media_attachments')
        .delete()
        .eq('target_type', 'rating')
        .eq('target_id', id);
      const { data, error } = await client.from('ratings').delete().eq('id', id).select('id');
      if (error) throw error;
      return Array.isArray(data) && data.length > 0;
    },
    async replaceTags(ratingId: string, tagIds: string[]): Promise<void> {
      await client.from('rating_tags').delete().eq('rating_id', ratingId);
      if (tagIds.length === 0) return;
      const rows = tagIds.map((tagId) => ({ rating_id: ratingId, tag_id: tagId }));
      const { error } = await client.from('rating_tags').insert(rows);
      if (error) throw error;
    },
    async replaceGalleryPhotos(
      ratingId: string,
      ownerId: string,
      assetIds: string[],
    ): Promise<void> {
      await client
        .from('media_attachments')
        .delete()
        .eq('target_type', 'rating')
        .eq('target_id', ratingId)
        .eq('role', 'gallery');
      if (assetIds.length === 0) return;
      const rows = assetIds.map((assetId, i) => ({
        media_asset_id: assetId,
        owner_id: ownerId,
        target_type: 'rating',
        target_id: ratingId,
        role: 'gallery',
        sort_order: i,
      }));
      const { error } = await client.from('media_attachments').insert(rows);
      if (error) throw error;
    },
  };
}
