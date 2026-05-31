/**
 * Hand-constructed image fixtures that carry genuine metadata segments — a
 * JPEG APP1 "Exif" segment, a PNG `eXIf` chunk, and a WebP `EXIF` chunk — each
 * embedding a recognizable GPS sentinel. These are real container structures
 * (valid SOI/signature/RIFF framing), not decoded photos, so the byte-surgery
 * stripper is exercised deterministically without a binary asset or an image
 * decode library.
 */

/** ASCII "GPS!" — stands in for embedded GPS coordinate bytes. */
export const GPS_SENTINEL = [0x47, 0x50, 0x53, 0x21];

/** ASCII "Exif\0\0" — the JPEG APP1 EXIF identifier. */
export const EXIF_IDENTIFIER = [0x45, 0x78, 0x69, 0x66, 0x00, 0x00];

function bytes(...nums: number[]): number[] {
  return nums;
}

/** JPEG: SOI + APP0(JFIF) + APP1(Exif+GPS) + DQT + SOS + scan + EOI. */
export function jpegWithExif(): Uint8Array {
  const soi = bytes(0xff, 0xd8);
  const app0 = bytes(
    0xff,
    0xe0,
    0x00,
    0x10, // APP0, length 16
    0x4a,
    0x46,
    0x49,
    0x46,
    0x00, // "JFIF\0"
    0x01,
    0x01,
    0x00,
    0x00,
    0x01,
    0x00,
    0x01,
    0x00,
    0x00,
  );
  const app1Payload = [...EXIF_IDENTIFIER, ...GPS_SENTINEL, 0x4d, 0x4d, 0x00, 0x2a, 0x12, 0x34];
  const app1Len = app1Payload.length + 2;
  const app1 = bytes(0xff, 0xe1, (app1Len >> 8) & 0xff, app1Len & 0xff, ...app1Payload);
  const dqt = bytes(0xff, 0xdb, 0x00, 0x04, 0x11, 0x22);
  const sos = bytes(0xff, 0xda, 0x00, 0x04, 0x01, 0x00, 0xaa, 0xbb, 0xcc);
  const eoi = bytes(0xff, 0xd9);
  return Uint8Array.from([...soi, ...app0, ...app1, ...dqt, ...sos, ...eoi]);
}

/** PNG: signature + IHDR + eXIf(GPS) + IEND. */
export function pngWithExif(): Uint8Array {
  const sig = bytes(0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a);
  const ihdr = bytes(
    0x00,
    0x00,
    0x00,
    0x0d, // length 13
    0x49,
    0x48,
    0x44,
    0x52, // "IHDR"
    0x00,
    0x00,
    0x00,
    0x01,
    0x00,
    0x00,
    0x00,
    0x01,
    0x08,
    0x02,
    0x00,
    0x00,
    0x00, // data
    0x00,
    0x00,
    0x00,
    0x00, // crc (placeholder)
  );
  const exifData = [...GPS_SENTINEL, 0x10, 0x20, 0x30];
  const exif = bytes(
    0x00,
    0x00,
    0x00,
    exifData.length, // length
    0x65,
    0x58,
    0x49,
    0x66, // "eXIf"
    ...exifData,
    0x00,
    0x00,
    0x00,
    0x00, // crc (placeholder)
  );
  const iend = bytes(0x00, 0x00, 0x00, 0x00, 0x49, 0x45, 0x4e, 0x44, 0xae, 0x42, 0x60, 0x82);
  return Uint8Array.from([...sig, ...ihdr, ...exif, ...iend]);
}

/** WebP RIFF: "RIFF" <size> "WEBP" + VP8 chunk + EXIF(GPS) chunk. */
export function webpWithExif(): Uint8Array {
  const vp8 = bytes(0x56, 0x50, 0x38, 0x20, 0x04, 0x00, 0x00, 0x00, 0x00, 0x00, 0x00, 0x00);
  const exifData = [...GPS_SENTINEL, 0x05, 0x06];
  const exif = bytes(
    0x45,
    0x58,
    0x49,
    0x46, // "EXIF"
    exifData.length,
    0x00,
    0x00,
    0x00, // size LE
    ...exifData,
  );
  const webp = bytes(0x57, 0x45, 0x42, 0x50); // "WEBP"
  const bodyLen = webp.length + vp8.length + exif.length;
  const riff = bytes(0x52, 0x49, 0x46, 0x46, bodyLen & 0xff, (bodyLen >> 8) & 0xff, 0x00, 0x00);
  return Uint8Array.from([...riff, ...webp, ...vp8, ...exif]);
}

/** True if `needle` appears contiguously anywhere in `haystack`. */
export function includesSequence(haystack: Uint8Array, needle: number[]): boolean {
  if (needle.length === 0) return true;
  outer: for (let i = 0; i + needle.length <= haystack.byteLength; i++) {
    for (let j = 0; j < needle.length; j++) {
      if (haystack[i + j] !== needle[j]) continue outer;
    }
    return true;
  }
  return false;
}
