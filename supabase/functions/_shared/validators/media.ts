import {
  ACCEPTED_UPLOAD_MIME_TYPES,
  MAX_UPLOAD_BYTES,
  MEDIA_ATTACHMENT_ROLES,
  MEDIA_ATTACHMENT_TARGETS,
  MEDIA_MODERATION_STATUSES,
} from '@legible/types';
import { z } from 'zod';

import { VisibilitySchema } from './visibility.ts';

export const MediaModerationStatusSchema = z.enum(MEDIA_MODERATION_STATUSES);
export const MediaAttachmentTargetSchema = z.enum(MEDIA_ATTACHMENT_TARGETS);
export const MediaAttachmentRoleSchema = z.enum(MEDIA_ATTACHMENT_ROLES);
export const AcceptedUploadMimeTypeSchema = z.enum(ACCEPTED_UPLOAD_MIME_TYPES);

export const MediaAssetSchema = z.object({
  id: z.string().uuid(),
  owner_id: z.string().uuid(),
  storage_provider: z.string(),
  bucket: z.string(),
  object_key: z.string(),
  original_filename: z.string().nullable(),
  mime_type: z.string(),
  byte_size: z.number().int().nonnegative(),
  width: z.number().int().nonnegative().nullable(),
  height: z.number().int().nonnegative().nullable(),
  blurhash: z.string().nullable(),
  dominant_color: z.string().nullable(),
  alt_text: z.string().nullable(),
  moderation_status: MediaModerationStatusSchema,
  exif_stripped: z.boolean(),
  created_at: z.string(),
  deleted_at: z.string().nullable(),
});

export const MediaAttachmentSchema = z.object({
  id: z.string().uuid(),
  media_asset_id: z.string().uuid(),
  owner_id: z.string().uuid(),
  target_type: MediaAttachmentTargetSchema,
  target_id: z.string().uuid(),
  role: MediaAttachmentRoleSchema,
  sort_order: z.number().int().nonnegative(),
  created_at: z.string(),
});

// ---------------------------------------------------------------------------
// `/media/*` request/response DTO schemas (agentic context §18). These gate
// the edge-function bodies; the matching hand-authored types live in
// `@legible/types`.
// ---------------------------------------------------------------------------

export const CreateMediaUploadUrlRequestSchema = z.object({
  filename: z.string().min(1),
  mimeType: AcceptedUploadMimeTypeSchema,
  byteSize: z.number().int().positive().max(MAX_UPLOAD_BYTES),
  intendedTargetType: MediaAttachmentTargetSchema.optional(),
});

export const MediaUploadUrlResponseSchema = z.object({
  bucket: z.string(),
  objectKey: z.string(),
  signedUrl: z.string().url(),
  token: z.string().optional(),
  expiresAt: z.string(),
});

export const CompleteMediaUploadRequestSchema = z.object({
  bucket: z.string(),
  objectKey: z.string(),
  originalFilename: z.string().optional(),
  mimeType: z.string(),
  byteSize: z.number().int().positive().max(MAX_UPLOAD_BYTES),
  width: z.number().int().positive().optional(),
  height: z.number().int().positive().optional(),
  blurhash: z.string().optional(),
  altText: z.string().optional(),
  intendedVisibility: VisibilitySchema.optional(),
});

export const AttachMediaRequestSchema = z.object({
  mediaAssetId: z.string().uuid(),
  targetType: MediaAttachmentTargetSchema,
  targetId: z.string().uuid(),
  role: MediaAttachmentRoleSchema,
  sortOrder: z.number().int().nonnegative().optional(),
});

export const MediaAssetPreviewSchema = z.object({
  id: z.string().uuid(),
  url: z.string().url(),
  thumbnailUrl: z.string().url().optional(),
  width: z.number().int().positive().optional(),
  height: z.number().int().positive().optional(),
  blurhash: z.string().optional(),
  altText: z.string().optional(),
});
