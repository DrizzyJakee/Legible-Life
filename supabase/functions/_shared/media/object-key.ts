import { type AcceptedUploadMimeType, MIME_EXTENSION } from './constants.ts';

/**
 * Generate an unpredictable storage object key. The key is
 * `<ownerId>/<random-uuid>.<ext>` where the extension is derived only from the
 * MIME type — never from the user-supplied filename (agentic context §30:
 * "Use unpredictable object keys, not user-provided filenames"). The owner
 * prefix lets storage RLS scope writes to the uploader.
 *
 * Uses the Web Crypto `crypto.randomUUID()`, available in both Node 20 and the
 * Deno edge runtime.
 */
export function generateObjectKey(ownerId: string, mimeType: AcceptedUploadMimeType): string {
  const ext = MIME_EXTENSION[mimeType];
  return `${ownerId}/${crypto.randomUUID()}.${ext}`;
}
