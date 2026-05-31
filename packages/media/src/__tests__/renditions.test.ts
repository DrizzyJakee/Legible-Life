import { describe, expect, it } from 'vitest';

import { planRenditions } from '../renditions';

describe('planRenditions', () => {
  it('caps each rendition at its max edge while preserving aspect ratio', () => {
    const plan = planRenditions(4000, 3000); // 4:3 landscape
    expect(plan.thumb).toEqual({ width: 256, height: 192 });
    expect(plan.feed).toEqual({ width: 1080, height: 810 });
    expect(plan.detail).toEqual({ width: 1600, height: 1200 });
  });

  it('caps on the longest edge for portrait images', () => {
    const plan = planRenditions(3000, 4000); // 3:4 portrait
    expect(plan.thumb).toEqual({ width: 192, height: 256 });
    expect(plan.feed).toEqual({ width: 810, height: 1080 });
  });

  it('never upscales a source smaller than a target', () => {
    const plan = planRenditions(200, 100);
    // 200 < every max edge, so each rendition keeps the source dimensions.
    expect(plan.thumb).toEqual({ width: 200, height: 100 });
    expect(plan.feed).toEqual({ width: 200, height: 100 });
    expect(plan.detail).toEqual({ width: 200, height: 100 });
  });

  it('handles a source between thumb and feed sizes', () => {
    const plan = planRenditions(512, 512);
    expect(plan.thumb).toEqual({ width: 256, height: 256 }); // downscaled
    expect(plan.feed).toEqual({ width: 512, height: 512 }); // not upscaled
  });
});
