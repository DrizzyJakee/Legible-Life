import { describe, expect, it } from 'vitest';

import { ACCEPTED_UPLOAD_MIME_TYPES, MAX_UPLOAD_BYTES } from '../constants';
import { validateUploadRequest } from '../validate';

describe('validateUploadRequest', () => {
  it('accepts every allowlisted MIME type at a normal size', () => {
    for (const mimeType of ACCEPTED_UPLOAD_MIME_TYPES) {
      const result = validateUploadRequest({ mimeType, byteSize: 1_000_000 });
      expect(result.ok).toBe(true);
      if (result.ok) {
        expect(result.bucket).toBe('media-originals-private');
        expect(result.mimeType).toBe(mimeType);
      }
    }
  });

  it('accepts a file exactly at the size limit', () => {
    const result = validateUploadRequest({ mimeType: 'image/jpeg', byteSize: MAX_UPLOAD_BYTES });
    expect(result.ok).toBe(true);
  });

  it('rejects a disallowed MIME type', () => {
    const result = validateUploadRequest({ mimeType: 'image/gif', byteSize: 1000 });
    expect(result.ok).toBe(false);
  });

  it('rejects a non-image MIME type', () => {
    const result = validateUploadRequest({ mimeType: 'application/pdf', byteSize: 1000 });
    expect(result.ok).toBe(false);
  });

  it('rejects a zero-byte upload', () => {
    const result = validateUploadRequest({ mimeType: 'image/png', byteSize: 0 });
    expect(result.ok).toBe(false);
  });

  it('rejects one byte over the size limit', () => {
    const result = validateUploadRequest({
      mimeType: 'image/png',
      byteSize: MAX_UPLOAD_BYTES + 1,
    });
    expect(result.ok).toBe(false);
  });

  it('rejects a non-integer byte size', () => {
    const result = validateUploadRequest({ mimeType: 'image/png', byteSize: 12.5 });
    expect(result.ok).toBe(false);
  });
});
