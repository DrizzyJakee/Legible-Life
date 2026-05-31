import { describe, expect, it } from 'vitest';

import { attachmentRoleLimit, exceedsRoleLimit } from '../attachments';

describe('attachmentRoleLimit', () => {
  it('caps avatar and cover at 1 and gallery at 6', () => {
    expect(attachmentRoleLimit('avatar')).toBe(1);
    expect(attachmentRoleLimit('cover')).toBe(1);
    expect(attachmentRoleLimit('gallery')).toBe(6);
  });

  it('leaves inline and thumbnail uncapped', () => {
    expect(attachmentRoleLimit('inline')).toBeUndefined();
    expect(attachmentRoleLimit('thumbnail')).toBeUndefined();
  });
});

describe('exceedsRoleLimit', () => {
  it('rejects the 2nd avatar / 2nd cover', () => {
    expect(exceedsRoleLimit('avatar', 0)).toBe(false);
    expect(exceedsRoleLimit('avatar', 1)).toBe(true);
    expect(exceedsRoleLimit('cover', 1)).toBe(true);
  });

  it('allows up to 6 gallery photos and rejects the 7th', () => {
    expect(exceedsRoleLimit('gallery', 5)).toBe(false);
    expect(exceedsRoleLimit('gallery', 6)).toBe(true);
  });

  it('never exceeds for uncapped roles', () => {
    expect(exceedsRoleLimit('inline', 999)).toBe(false);
  });
});
