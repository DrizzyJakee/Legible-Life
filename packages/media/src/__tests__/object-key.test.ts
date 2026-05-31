import { describe, expect, it } from 'vitest';

import { generateObjectKey } from '../object-key';

const OWNER = 'aaaa1111-1111-4111-8111-111111111111';
const KEY_SHAPE =
  /^[0-9a-f-]{36}\/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\.(jpg|png|webp|heic)$/;

describe('generateObjectKey', () => {
  it('produces a key shaped <ownerId>/<uuid>.<ext>', () => {
    const key = generateObjectKey(OWNER, 'image/jpeg');
    expect(key).toMatch(KEY_SHAPE);
    expect(key.startsWith(`${OWNER}/`)).toBe(true);
    expect(key.endsWith('.jpg')).toBe(true);
  });

  it('derives the extension from MIME, not a filename', () => {
    expect(generateObjectKey(OWNER, 'image/png').endsWith('.png')).toBe(true);
    expect(generateObjectKey(OWNER, 'image/webp').endsWith('.webp')).toBe(true);
    expect(generateObjectKey(OWNER, 'image/heic').endsWith('.heic')).toBe(true);
  });

  it('never embeds a user-supplied filename', () => {
    // generateObjectKey takes no filename argument; assert the key carries no
    // filename-like token beyond the owner prefix and the random UUID.
    const key = generateObjectKey(OWNER, 'image/jpeg');
    expect(key.toLowerCase()).not.toContain('my-secret-photo');
    expect(key.toLowerCase()).not.toContain('img_');
  });

  it('generates 1000 unique, well-formed keys (unpredictability)', () => {
    const keys = new Set<string>();
    for (let i = 0; i < 1000; i++) {
      const key = generateObjectKey(OWNER, 'image/jpeg');
      expect(key).toMatch(KEY_SHAPE);
      keys.add(key);
    }
    expect(keys.size).toBe(1000);
  });
});
