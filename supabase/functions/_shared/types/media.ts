import type { Visibility } from './visibility.ts';

export const MEDIA_MODERATION_STATUSES = ['pending', 'approved', 'flagged', 'rejected'] as const;
export type MediaModerationStatus = (typeof MEDIA_MODERATION_STATUSES)[number];

/**
 * MIME types accepted by `POST /media/upload-url` (agentic context §18 +
 * §30). The upload pipeline rejects everything else before signing.
 */
export const ACCEPTED_UPLOAD_MIME_TYPES = [
  'image/jpeg',
  'image/png',
  'image/webp',
  'image/heic',
] as const;
export type AcceptedUploadMimeType = (typeof ACCEPTED_UPLOAD_MIME_TYPES)[number];

/** Max original upload size accepted by `POST /media/upload-url` (§30: 15 MB). */
export const MAX_UPLOAD_BYTES = 15 * 1024 * 1024;

export const MEDIA_ATTACHMENT_TARGETS = [
  'profile',
  'rating',
  'ranking',
  'ranking_item',
  'comment',
  'item',
] as const;
export type MediaAttachmentTarget = (typeof MEDIA_ATTACHMENT_TARGETS)[number];

export const MEDIA_ATTACHMENT_ROLES = [
  'avatar',
  'cover',
  'gallery',
  'inline',
  'thumbnail',
] as const;
export type MediaAttachmentRole = (typeof MEDIA_ATTACHMENT_ROLES)[number];

/**
 * MediaAsset row. Mirrors §10 (`media_assets`). Phase 1 lands the table
 * schema; the upload pipeline + EXIF stripping lands in Phase 2.
 */
export interface MediaAsset {
  id: string;
  owner_id: string;
  storage_provider: string;
  bucket: string;
  object_key: string;
  original_filename: string | null;
  mime_type: string;
  byte_size: number;
  width: number | null;
  height: number | null;
  blurhash: string | null;
  dominant_color: string | null;
  alt_text: string | null;
  moderation_status: MediaModerationStatus;
  exif_stripped: boolean;
  created_at: string;
  deleted_at: string | null;
}

/**
 * MediaAttachment row. Mirrors §10 (`media_attachments`). Polymorphic
 * attachment from a media asset to a target (profile / rating / ranking /
 * ranking_item / comment / item) with a role.
 */
export interface MediaAttachment {
  id: string;
  media_asset_id: string;
  owner_id: string;
  target_type: MediaAttachmentTarget;
  target_id: string;
  role: MediaAttachmentRole;
  sort_order: number;
  created_at: string;
}

// ---------------------------------------------------------------------------
// DTOs for the `/media/*` edge functions. Shapes mirror agentic context §18.
// Phase 2 introduces these; the upload pipeline + delivery consume them.
// ---------------------------------------------------------------------------

/** `POST /media/upload-url` request body. */
export interface CreateMediaUploadUrlRequest {
  filename: string;
  mimeType: AcceptedUploadMimeType;
  byteSize: number;
  intendedTargetType?: MediaAttachmentTarget;
}

/** `POST /media/upload-url` response body. */
export interface MediaUploadUrlResponse {
  bucket: string;
  objectKey: string;
  signedUrl: string;
  token?: string;
  expiresAt: string;
}

/** `POST /media/complete` request body. */
export interface CompleteMediaUploadRequest {
  bucket: string;
  objectKey: string;
  originalFilename?: string;
  mimeType: string;
  byteSize: number;
  width?: number;
  height?: number;
  blurhash?: string;
  altText?: string;
  intendedVisibility?: Visibility;
}

/** `POST /media/attachments` request body. */
export interface AttachMediaRequest {
  mediaAssetId: string;
  targetType: MediaAttachmentTarget;
  targetId: string;
  role: MediaAttachmentRole;
  sortOrder?: number;
}

/** Viewer-appropriate media preview returned by feed/profile reads (§18). */
export interface MediaAssetPreview {
  id: string;
  url: string;
  thumbnailUrl?: string;
  width?: number;
  height?: number;
  blurhash?: string;
  altText?: string;
}
