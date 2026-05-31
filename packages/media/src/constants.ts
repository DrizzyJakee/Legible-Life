import {
  ACCEPTED_UPLOAD_MIME_TYPES,
  type AcceptedUploadMimeType,
  MAX_UPLOAD_BYTES,
  type MediaAttachmentRole,
} from '@legible/types';

export { ACCEPTED_UPLOAD_MIME_TYPES, MAX_UPLOAD_BYTES };
export type { AcceptedUploadMimeType };

/** File extension stored for each accepted MIME type. Never derived from the
 * user-supplied filename. */
export const MIME_EXTENSION: Record<AcceptedUploadMimeType, string> = {
  'image/jpeg': 'jpg',
  'image/png': 'png',
  'image/webp': 'webp',
  'image/heic': 'heic',
};

/** Rendition labels and their max-edge targets (agentic context §30). */
export const RENDITION_MAX_EDGES = {
  thumb: 256,
  feed: 1080,
  detail: 1600,
} as const;
export type RenditionLabel = keyof typeof RENDITION_MAX_EDGES;

/** TTL for signed delivery URLs of private/friends renditions. */
export const SIGNED_URL_TTL_SECONDS = 3600;

/** Storage buckets (agentic context §30). */
export const BUCKETS = {
  originals: 'media-originals-private',
  privateRenditions: 'media-private-renditions',
  publicRenditions: 'media-public-renditions',
  shareCards: 'share-cards-public',
} as const;

/** Per-role attachment caps (agentic context §30 MVP limits). Roles not listed
 * have no MVP cap. */
export const ATTACH_ROLE_LIMITS: Partial<Record<MediaAttachmentRole, number>> = {
  avatar: 1,
  cover: 1,
  gallery: 6,
};
