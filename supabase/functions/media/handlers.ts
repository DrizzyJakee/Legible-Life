// `media` edge-function handler logic. Pure with respect to the runtime: it
// uses the shared @legible packages and the ports in ./types, and returns Web
// `Response` objects. The Deno/supabase-js/image glue is wired in index.ts.
// This file is typechecked by `tsc -p functions/tsconfig.json` (ACCEPTANCE
// P2s) — no `any`, no Deno-only imports.

import {
  attachmentRoleLimit,
  BUCKETS,
  exceedsRoleLimit,
  generateObjectKey,
  isJpeg,
  isPng,
  isWebp,
  MIME_EXTENSION,
  planRenditions,
  SIGNED_URL_TTL_SECONDS,
  stripExif,
  validateUploadRequest,
  type AcceptedUploadMimeType,
  type RenditionLabel,
} from '@legible/media';
import type { MediaAssetPreview, MediaUploadUrlResponse } from '@legible/types';
import {
  AttachMediaRequestSchema,
  CompleteMediaUploadRequestSchema,
  CreateMediaUploadUrlRequestSchema,
} from '@legible/validators';

import type { MediaContext, RenditionRow } from './types.ts';

function json(data: unknown, status = 200): Response {
  return new Response(JSON.stringify(data), {
    status,
    headers: { 'content-type': 'application/json' },
  });
}

function fail(status: number, message: string): Response {
  return json({ error: message }, status);
}

function requireUser(ctx: MediaContext): { id: string } | null {
  return ctx.user;
}

function extForMime(mime: string): string {
  const known = (MIME_EXTENSION as Record<string, string | undefined>)[mime];
  return known ?? 'jpg';
}

/**
 * Sanity-check the uploaded bytes against the declared MIME type. JPEG/PNG/WebP
 * are signature-checked; HEIC and anything else are passed through (HEIC is
 * normalized by re-encoding during rendition generation — see @legible/media).
 */
function signatureMatches(mime: string, bytes: Uint8Array): boolean {
  if (mime === 'image/jpeg') return isJpeg(bytes);
  if (mime === 'image/png') return isPng(bytes);
  if (mime === 'image/webp') return isWebp(bytes);
  return true;
}

/** POST /media/upload-url */
export async function handleUploadUrl(ctx: MediaContext, req: Request): Promise<Response> {
  const user = requireUser(ctx);
  if (!user) return fail(401, 'Authentication required.');

  const body: unknown = await req.json().catch(() => null);
  const parsed = CreateMediaUploadUrlRequestSchema.safeParse(body);
  if (!parsed.success) return fail(400, 'Invalid upload-url request.');

  const validation = validateUploadRequest({
    mimeType: parsed.data.mimeType,
    byteSize: parsed.data.byteSize,
  });
  if (!validation.ok) return fail(400, validation.reason);

  const objectKey = generateObjectKey(user.id, parsed.data.mimeType);
  const target = await ctx.storage.createSignedUploadUrl(validation.bucket, objectKey);

  const response: MediaUploadUrlResponse = {
    bucket: validation.bucket,
    objectKey,
    signedUrl: target.signedUrl,
    expiresAt: new Date(Date.now() + SIGNED_URL_TTL_SECONDS * 1000).toISOString(),
    ...(target.token !== undefined ? { token: target.token } : {}),
  };
  return json(response, 200);
}

/** POST /media/complete */
export async function handleComplete(ctx: MediaContext, req: Request): Promise<Response> {
  const user = requireUser(ctx);
  if (!user) return fail(401, 'Authentication required.');

  const body: unknown = await req.json().catch(() => null);
  const parsed = CompleteMediaUploadRequestSchema.safeParse(body);
  if (!parsed.success) return fail(400, 'Invalid complete request.');
  const input = parsed.data;

  // Defense in depth: the completion path runs with the service role (storage
  // RLS does not constrain it), so verify the caller is completing their own
  // upload in the originals bucket before touching storage.
  if (input.bucket !== BUCKETS.originals || !input.objectKey.startsWith(`${user.id}/`)) {
    return fail(400, 'Object key must be an original owned by the caller.');
  }

  // 1. Download the uploaded original, reject spoofed MIME, then strip EXIF/GPS.
  const original = await ctx.storage.download(input.bucket, input.objectKey);
  if (!signatureMatches(input.mimeType, original)) {
    return fail(400, 'Uploaded bytes do not match the declared image type.');
  }
  const stripped = stripExif(original, input.mimeType);
  await ctx.storage.upload(input.bucket, input.objectKey, stripped, input.mimeType);

  // 2. Determine dimensions and plan renditions.
  const dims =
    input.width !== undefined && input.height !== undefined
      ? { width: input.width, height: input.height }
      : await ctx.image.decode(stripped);
  const plan = planRenditions(dims.width, dims.height);

  // 3. Public-destined assets auto-approve (scope decision 4).
  const visibility = input.intendedVisibility ?? 'friends';
  const renditionBucket =
    visibility === 'public' ? BUCKETS.publicRenditions : BUCKETS.privateRenditions;

  const asset = await ctx.db.insertAsset({
    ownerId: user.id,
    bucket: input.bucket,
    objectKey: input.objectKey,
    originalFilename: input.originalFilename ?? null,
    mimeType: input.mimeType,
    byteSize: input.byteSize,
    width: dims.width,
    height: dims.height,
    blurhash: input.blurhash ?? null,
    altText: input.altText ?? null,
    moderationStatus: 'approved',
  });

  // 4. Generate + store thumb/feed/detail renditions, and record the original.
  const renditions: Array<{
    rendition: string;
    bucket: string;
    objectKey: string;
    width: number;
    height: number;
  }> = [];
  const ext = extForMime(input.mimeType);
  const labels: RenditionLabel[] = ['thumb', 'feed', 'detail'];
  for (const label of labels) {
    const target = plan[label];
    const bytes = await ctx.image.resizeEncode(stripped, target, input.mimeType);
    const key = `${user.id}/${asset.id}-${label}.${ext}`;
    await ctx.storage.upload(renditionBucket, key, bytes, input.mimeType);
    await ctx.db.insertRendition(asset.id, {
      rendition: label,
      bucket: renditionBucket,
      object_key: key,
      width: target.width,
      height: target.height,
      mimeType: input.mimeType,
    });
    renditions.push({
      rendition: label,
      bucket: renditionBucket,
      objectKey: key,
      width: target.width,
      height: target.height,
    });
  }
  await ctx.db.insertRendition(asset.id, {
    rendition: 'original',
    bucket: input.bucket,
    object_key: input.objectKey,
    width: dims.width,
    height: dims.height,
    mimeType: input.mimeType,
  });
  renditions.push({
    rendition: 'original',
    bucket: input.bucket,
    objectKey: input.objectKey,
    width: dims.width,
    height: dims.height,
  });

  // Return the full MediaAsset row plus a rendition summary (SPEC §Interface).
  return json({ asset, renditions, exifStripped: true }, 200);
}

/** GET /media/:id — visibility-aware delivery. */
export async function handleGet(ctx: MediaContext, assetId: string): Promise<Response> {
  const user = requireUser(ctx);
  if (!user) return fail(401, 'Authentication required.');

  const visible = await ctx.db.mediaVisibleTo(user.id, assetId);
  if (!visible) return fail(403, 'Not authorized to view this media.');

  const asset = await ctx.db.getAsset(assetId);
  if (!asset) return fail(404, 'Media asset not found.');

  const renditions = await ctx.db.listRenditions(assetId);
  const pick = (label: RenditionRow['rendition']): RenditionRow | undefined =>
    renditions.find((r) => r.rendition === label);
  const feed = pick('feed') ?? pick('detail') ?? pick('original');
  const thumb = pick('thumb');
  if (!feed) return fail(404, 'No renditions available.');

  const urlFor = async (r: RenditionRow): Promise<string> =>
    r.bucket === BUCKETS.publicRenditions || r.bucket === BUCKETS.shareCards
      ? ctx.storage.publicUrl(r.bucket, r.object_key)
      : ctx.storage.createSignedUrl(r.bucket, r.object_key, SIGNED_URL_TTL_SECONDS);

  const preview: MediaAssetPreview = {
    id: asset.id,
    url: await urlFor(feed),
    ...(thumb ? { thumbnailUrl: await urlFor(thumb) } : {}),
    ...(feed.width !== null ? { width: feed.width } : {}),
    ...(feed.height !== null ? { height: feed.height } : {}),
  };
  return json(preview, 200);
}

/** POST /media/attachments — ownership-enforced (E3) + per-role limits (E5). */
export async function handleAttach(ctx: MediaContext, req: Request): Promise<Response> {
  const user = requireUser(ctx);
  if (!user) return fail(401, 'Authentication required.');

  const body: unknown = await req.json().catch(() => null);
  const parsed = AttachMediaRequestSchema.safeParse(body);
  if (!parsed.success) return fail(400, 'Invalid attach request.');
  const input = parsed.data;

  const asset = await ctx.db.getAsset(input.mediaAssetId);
  if (!asset || asset.owner_id !== user.id) {
    return fail(403, 'You do not own this media asset.');
  }

  const count = await ctx.db.countAttachments(input.targetType, input.targetId, input.role);
  if (exceedsRoleLimit(input.role, count)) {
    return fail(
      409,
      `Role "${input.role}" allows at most ${attachmentRoleLimit(input.role)} attachment(s) per target.`,
    );
  }

  const created = await ctx.db.insertAttachment({
    mediaAssetId: input.mediaAssetId,
    ownerId: user.id,
    targetType: input.targetType,
    targetId: input.targetId,
    role: input.role,
    sortOrder: input.sortOrder ?? count,
  });
  return json(created, 201);
}

/** PATCH /media/attachments/reorder */
export async function handleReorder(ctx: MediaContext, req: Request): Promise<Response> {
  const user = requireUser(ctx);
  if (!user) return fail(401, 'Authentication required.');

  const body: unknown = await req.json().catch(() => null);
  if (
    typeof body !== 'object' ||
    body === null ||
    !('attachmentIds' in body) ||
    !Array.isArray((body as { attachmentIds: unknown }).attachmentIds)
  ) {
    return fail(400, 'Expected { attachmentIds: string[] }.');
  }
  const ids = (body as { attachmentIds: unknown[] }).attachmentIds.filter(
    (v): v is string => typeof v === 'string',
  );
  await ctx.db.reorderAttachments(ids, user.id);
  return json({ reordered: ids.length }, 200);
}

/** DELETE /media/attachments/:id */
export async function handleDeleteAttachment(ctx: MediaContext, id: string): Promise<Response> {
  const user = requireUser(ctx);
  if (!user) return fail(401, 'Authentication required.');
  const ok = await ctx.db.deleteAttachment(id, user.id);
  if (!ok) return fail(404, 'Attachment not found or not owned by you.');
  return new Response(null, { status: 204 });
}

/** DELETE /media/:id — soft-delete the asset (owner only). */
export async function handleDeleteAsset(ctx: MediaContext, id: string): Promise<Response> {
  const user = requireUser(ctx);
  if (!user) return fail(401, 'Authentication required.');
  const ok = await ctx.db.softDeleteAsset(id, user.id);
  if (!ok) return fail(404, 'Media asset not found or not owned by you.');
  return new Response(null, { status: 204 });
}

export type { AcceptedUploadMimeType };
