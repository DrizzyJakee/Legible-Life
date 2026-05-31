import { describe, expect, it } from 'vitest';

import { isJpeg, isPng, isWebp, stripExif } from '../exif';

import {
  EXIF_IDENTIFIER,
  GPS_SENTINEL,
  includesSequence,
  jpegWithExif,
  pngWithExif,
  webpWithExif,
} from './fixtures';

describe('stripExif — JPEG', () => {
  const input = jpegWithExif();

  it('the fixture really carries EXIF + GPS bytes', () => {
    expect(includesSequence(input, EXIF_IDENTIFIER)).toBe(true);
    expect(includesSequence(input, GPS_SENTINEL)).toBe(true);
  });

  it('removes the EXIF/GPS segment but stays a valid JPEG', () => {
    const out = stripExif(input, 'image/jpeg');
    expect(includesSequence(out, EXIF_IDENTIFIER)).toBe(false);
    expect(includesSequence(out, GPS_SENTINEL)).toBe(false);
    expect(isJpeg(out)).toBe(true); // still starts FF D8
    expect(out[out.byteLength - 2]).toBe(0xff); // EOI preserved
    expect(out[out.byteLength - 1]).toBe(0xd9);
    expect(out.byteLength).toBeLessThan(input.byteLength);
  });

  it('preserves non-EXIF segments (JFIF APP0 and scan data)', () => {
    const out = stripExif(input, 'image/jpeg');
    expect(includesSequence(out, [0x4a, 0x46, 0x49, 0x46])).toBe(true); // "JFIF"
    expect(includesSequence(out, [0xaa, 0xbb, 0xcc])).toBe(true); // scan bytes
  });
});

describe('stripExif — PNG', () => {
  const input = pngWithExif();

  it('removes the eXIf chunk but keeps IHDR/IEND', () => {
    expect(includesSequence(input, GPS_SENTINEL)).toBe(true);
    const out = stripExif(input, 'image/png');
    expect(includesSequence(out, GPS_SENTINEL)).toBe(false);
    expect(isPng(out)).toBe(true);
    expect(includesSequence(out, [0x49, 0x48, 0x44, 0x52])).toBe(true); // IHDR
    expect(includesSequence(out, [0x49, 0x45, 0x4e, 0x44])).toBe(true); // IEND
  });
});

describe('stripExif — WebP', () => {
  const input = webpWithExif();

  it('removes the EXIF chunk, keeps VP8, and fixes the RIFF size', () => {
    expect(includesSequence(input, GPS_SENTINEL)).toBe(true);
    const out = stripExif(input, 'image/webp');
    expect(includesSequence(out, GPS_SENTINEL)).toBe(false);
    expect(isWebp(out)).toBe(true);
    expect(includesSequence(out, [0x56, 0x50, 0x38, 0x20])).toBe(true); // "VP8 "
    const riffSize = new DataView(out.buffer, out.byteOffset, out.byteLength).getUint32(4, true);
    expect(riffSize).toBe(out.byteLength - 8);
  });
});

describe('stripExif — passthrough', () => {
  it('returns HEIC/unknown bytes unchanged', () => {
    const heicish = Uint8Array.from([0x00, 0x00, 0x00, 0x18, 0x66, 0x74, 0x79, 0x70]);
    expect(stripExif(heicish, 'image/heic')).toEqual(heicish);
  });
});
