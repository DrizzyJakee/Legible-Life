// Avatar/media upload via the Phase-2 pipeline: upload-url → signed PUT →
// complete. Returns the created MediaAsset; the caller then references its id
// as `avatarMediaAssetId` on PATCH /me/profile. The live PUT is exercised by
// `M-auth-e2e`; the automated gate only typechecks this glue.

import type {
  AcceptedUploadMimeType,
  MediaAsset,
  MediaAttachmentTarget,
  MediaUploadUrlResponse,
} from '@legible/types';

import { apiFetch } from './client';

export interface LocalImage {
  uri: string;
  mimeType: AcceptedUploadMimeType;
  byteSize: number;
  fileName?: string;
  width?: number;
  height?: number;
  intendedTargetType?: MediaAttachmentTarget;
}

export async function uploadImageAsset(token: string, image: LocalImage): Promise<MediaAsset> {
  const signed = await apiFetch<MediaUploadUrlResponse>(token, 'media/upload-url', {
    method: 'POST',
    body: JSON.stringify({
      filename: image.fileName ?? 'upload.jpg',
      mimeType: image.mimeType,
      byteSize: image.byteSize,
      intendedTargetType: image.intendedTargetType ?? 'profile',
    }),
  });

  const fileResponse = await fetch(image.uri);
  const blob = await fileResponse.blob();
  const put = await fetch(signed.signedUrl, {
    method: 'PUT',
    headers: { 'content-type': image.mimeType },
    body: blob,
  });
  if (!put.ok) throw new Error(`Image upload failed (${put.status}).`);

  return apiFetch<MediaAsset>(token, 'media/complete', {
    method: 'POST',
    body: JSON.stringify({
      bucket: signed.bucket,
      objectKey: signed.objectKey,
      originalFilename: image.fileName,
      mimeType: image.mimeType,
      byteSize: image.byteSize,
      width: image.width,
      height: image.height,
      intendedVisibility: 'public',
    }),
  });
}
