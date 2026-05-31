// Concrete Supabase-backed implementations of the media ports. EXCLUDED from
// `tsc -p functions/tsconfig.json` (Deno + supabase-js runtime only); exercised
// by the manual `M-media-e2e` check. Types are intentionally loose here — the
// typechecked contract is in ./types.ts and ./handlers.ts.

import { createClient } from 'npm:@supabase/supabase-js@2';

import type { MediaAsset } from '@legible/types';

import type {
  AuthedUser,
  DbGateway,
  InsertAssetInput,
  InsertAttachmentInput,
  RenditionRow,
  StorageGateway,
} from './types.ts';

type SupabaseClient = ReturnType<typeof createClient>;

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

export function makeStorageGateway(client: SupabaseClient): StorageGateway {
  return {
    async createSignedUploadUrl(bucket, objectKey) {
      const { data, error } = await client.storage.from(bucket).createSignedUploadUrl(objectKey);
      if (error || !data) throw error ?? new Error('createSignedUploadUrl failed');
      return { signedUrl: data.signedUrl, token: data.token };
    },
    async download(bucket, objectKey) {
      const { data, error } = await client.storage.from(bucket).download(objectKey);
      if (error || !data) throw error ?? new Error('download failed');
      return new Uint8Array(await data.arrayBuffer());
    },
    async upload(bucket, objectKey, bytes, contentType) {
      const { error } = await client.storage
        .from(bucket)
        .upload(objectKey, bytes, { contentType, upsert: true });
      if (error) throw error;
    },
    async createSignedUrl(bucket, objectKey, ttlSeconds) {
      const { data, error } = await client.storage
        .from(bucket)
        .createSignedUrl(objectKey, ttlSeconds);
      if (error || !data) throw error ?? new Error('createSignedUrl failed');
      return data.signedUrl;
    },
    publicUrl(bucket, objectKey) {
      return client.storage.from(bucket).getPublicUrl(objectKey).data.publicUrl;
    },
  };
}

export function makeDbGateway(client: SupabaseClient): DbGateway {
  return {
    async insertAsset(input: InsertAssetInput): Promise<MediaAsset> {
      const { data, error } = await client
        .from('media_assets')
        .insert({
          owner_id: input.ownerId,
          bucket: input.bucket,
          object_key: input.objectKey,
          original_filename: input.originalFilename,
          mime_type: input.mimeType,
          byte_size: input.byteSize,
          width: input.width,
          height: input.height,
          blurhash: input.blurhash,
          alt_text: input.altText,
          moderation_status: input.moderationStatus,
          exif_stripped: true,
        })
        .select('*')
        .single();
      if (error || !data) throw error ?? new Error('insertAsset failed');
      return data as MediaAsset;
    },
    async getAsset(id) {
      const { data } = await client
        .from('media_assets')
        .select('*')
        .eq('id', id)
        .is('deleted_at', null)
        .maybeSingle();
      return (data as MediaAsset | null) ?? null;
    },
    async softDeleteAsset(id, ownerId) {
      const { data, error } = await client
        .from('media_assets')
        .update({ deleted_at: new Date().toISOString() })
        .eq('id', id)
        .eq('owner_id', ownerId)
        .is('deleted_at', null)
        .select('id');
      if (error) throw error;
      return Array.isArray(data) && data.length > 0;
    },
    async insertRendition(mediaAssetId, row) {
      const { error } = await client.from('media_renditions').insert({
        media_asset_id: mediaAssetId,
        rendition: row.rendition,
        bucket: row.bucket,
        object_key: row.object_key,
        width: row.width,
        height: row.height,
        mime_type: row.mimeType,
      });
      if (error) throw error;
    },
    async listRenditions(mediaAssetId): Promise<RenditionRow[]> {
      const { data } = await client
        .from('media_renditions')
        .select('rendition, bucket, object_key, width, height')
        .eq('media_asset_id', mediaAssetId);
      return (data as RenditionRow[] | null) ?? [];
    },
    async mediaVisibleTo(viewer, mediaAssetId) {
      const { data, error } = await client.rpc('media_visible_to', {
        viewer,
        p_media_asset_id: mediaAssetId,
      });
      if (error) throw error;
      return data === true;
    },
    async countAttachments(targetType, targetId, role) {
      const { count, error } = await client
        .from('media_attachments')
        .select('id', { count: 'exact', head: true })
        .eq('target_type', targetType)
        .eq('target_id', targetId)
        .eq('role', role);
      if (error) throw error;
      return count ?? 0;
    },
    async insertAttachment(input: InsertAttachmentInput) {
      const { data, error } = await client
        .from('media_attachments')
        .insert({
          media_asset_id: input.mediaAssetId,
          owner_id: input.ownerId,
          target_type: input.targetType,
          target_id: input.targetId,
          role: input.role,
          sort_order: input.sortOrder,
        })
        .select('id')
        .single();
      if (error || !data) throw error ?? new Error('insertAttachment failed');
      return { id: data.id as string };
    },
    async reorderAttachments(ids, ownerId) {
      if (ids.length === 0) return;
      // Two-phase to avoid colliding with the
      // unique(target_type, target_id, role, sort_order) constraint mid-reorder:
      // park positions in a negative range, then assign the final 0..n-1 order.
      // (True single-transaction atomicity is a future hardening via an RPC.)
      for (let i = 0; i < ids.length; i++) {
        const { error } = await client
          .from('media_attachments')
          .update({ sort_order: -1 - i })
          .eq('id', ids[i])
          .eq('owner_id', ownerId);
        if (error) throw error;
      }
      for (let i = 0; i < ids.length; i++) {
        const { error } = await client
          .from('media_attachments')
          .update({ sort_order: i })
          .eq('id', ids[i])
          .eq('owner_id', ownerId);
        if (error) throw error;
      }
    },
    async deleteAttachment(id, ownerId) {
      const { data, error } = await client
        .from('media_attachments')
        .delete()
        .eq('id', id)
        .eq('owner_id', ownerId)
        .select('id');
      if (error) throw error;
      return Array.isArray(data) && data.length > 0;
    },
  };
}
