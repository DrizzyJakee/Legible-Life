import {
  ACCEPTED_UPLOAD_MIME_TYPES,
  type AcceptedUploadMimeType,
  BUCKETS,
  MAX_UPLOAD_BYTES,
} from './constants.ts';

export interface UploadValidationInput {
  mimeType: string;
  byteSize: number;
}

export type UploadValidationResult =
  | { ok: true; bucket: string; mimeType: AcceptedUploadMimeType }
  | { ok: false; reason: string };

function isAcceptedMime(mime: string): mime is AcceptedUploadMimeType {
  return (ACCEPTED_UPLOAD_MIME_TYPES as readonly string[]).includes(mime);
}

/**
 * Server-side gate for `POST /media/upload-url`. Accepts only the allowlisted
 * MIME types at `1 ≤ byteSize ≤ MAX_UPLOAD_BYTES`. The client is never trusted;
 * this runs before any signed URL is minted.
 */
export function validateUploadRequest(input: UploadValidationInput): UploadValidationResult {
  if (!isAcceptedMime(input.mimeType)) {
    return {
      ok: false,
      reason: `Unsupported MIME type: ${input.mimeType}. Accepted: ${ACCEPTED_UPLOAD_MIME_TYPES.join(', ')}.`,
    };
  }
  if (!Number.isInteger(input.byteSize) || input.byteSize < 1) {
    return { ok: false, reason: `byteSize must be a positive integer, got ${input.byteSize}.` };
  }
  if (input.byteSize > MAX_UPLOAD_BYTES) {
    return {
      ok: false,
      reason: `byteSize ${input.byteSize} exceeds the ${MAX_UPLOAD_BYTES}-byte limit.`,
    };
  }
  return { ok: true, bucket: BUCKETS.originals, mimeType: input.mimeType };
}
