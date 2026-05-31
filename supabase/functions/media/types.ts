// Runtime ports for the `media` edge function. These are pure types so the
// handler logic (handlers.ts) typechecks against the shared @legible packages
// under `tsc -p functions/tsconfig.json` (ACCEPTANCE P2s). The concrete Deno /
// supabase-js / image-library implementations live in the tsc-excluded
// index.ts, runtime.ts, and image.ts.

import type { ImageProcessor } from '@legible/media';
import type { MediaAsset, MediaModerationStatus, Visibility } from '@legible/types';

export interface AuthedUser {
  id: string;
}

export interface SignedUploadTarget {
  signedUrl: string;
  token?: string;
}

export interface StorageGateway {
  createSignedUploadUrl(bucket: string, objectKey: string): Promise<SignedUploadTarget>;
  download(bucket: string, objectKey: string): Promise<Uint8Array>;
  upload(bucket: string, objectKey: string, bytes: Uint8Array, contentType: string): Promise<void>;
  /** Short-lived signed download URL for a private/friends rendition. */
  createSignedUrl(bucket: string, objectKey: string, ttlSeconds: number): Promise<string>;
  /** Permanent CDN URL for a public-bucket object. */
  publicUrl(bucket: string, objectKey: string): string;
}

export interface RenditionRow {
  rendition: 'thumb' | 'feed' | 'detail' | 'original';
  bucket: string;
  object_key: string;
  width: number | null;
  height: number | null;
}

export interface InsertAssetInput {
  ownerId: string;
  bucket: string;
  objectKey: string;
  originalFilename: string | null;
  mimeType: string;
  byteSize: number;
  width: number | null;
  height: number | null;
  blurhash: string | null;
  altText: string | null;
  moderationStatus: MediaModerationStatus;
}

export interface InsertAttachmentInput {
  mediaAssetId: string;
  ownerId: string;
  targetType: string;
  targetId: string;
  role: string;
  sortOrder: number;
}

export interface DbGateway {
  insertAsset(input: InsertAssetInput): Promise<MediaAsset>;
  getAsset(id: string): Promise<MediaAsset | null>;
  softDeleteAsset(id: string, ownerId: string): Promise<boolean>;
  insertRendition(mediaAssetId: string, row: RenditionRow & { mimeType: string }): Promise<void>;
  listRenditions(mediaAssetId: string): Promise<RenditionRow[]>;
  /** Calls the `media_visible_to(viewer, media_asset_id)` SQL predicate. */
  mediaVisibleTo(viewer: string, mediaAssetId: string): Promise<boolean>;
  countAttachments(targetType: string, targetId: string, role: string): Promise<number>;
  insertAttachment(input: InsertAttachmentInput): Promise<{ id: string }>;
  reorderAttachments(ids: string[], ownerId: string): Promise<void>;
  deleteAttachment(id: string, ownerId: string): Promise<boolean>;
}

export interface MediaContext {
  user: AuthedUser | null;
  storage: StorageGateway;
  db: DbGateway;
  image: ImageProcessor;
}

/** Effective visibility a completed asset should inherit (for bucket choice). */
export type CompleteVisibility = Visibility;
