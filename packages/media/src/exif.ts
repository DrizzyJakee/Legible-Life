/**
 * Pure, dependency-free EXIF/metadata stripping for JPEG, PNG, and WebP.
 *
 * GPS coordinates live in a JPEG APP1 "Exif" segment, a PNG `eXIf` chunk, or a
 * WebP `EXIF` chunk. This module removes those metadata segments by
 * byte-surgery — no image decode/encode library — so it runs identically in
 * Node and the Deno edge runtime and is deterministically testable. The result
 * is a still-valid image with the same pixels and no EXIF/GPS.
 *
 * HEIC is not strippable in pure code here; the edge function re-encodes HEIC
 * to JPEG during rendition generation, which drops metadata. See SPEC §Open
 * questions #1. `stripExif` returns HEIC/unknown inputs unchanged.
 */

function view(bytes: Uint8Array): DataView {
  return new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
}

function concat(parts: Uint8Array[]): Uint8Array {
  let total = 0;
  for (const p of parts) total += p.byteLength;
  const out = new Uint8Array(total);
  let offset = 0;
  for (const p of parts) {
    out.set(p, offset);
    offset += p.byteLength;
  }
  return out;
}

function fourCC(bytes: Uint8Array, offset: number): string {
  const dv = view(bytes);
  return String.fromCharCode(
    dv.getUint8(offset),
    dv.getUint8(offset + 1),
    dv.getUint8(offset + 2),
    dv.getUint8(offset + 3),
  );
}

export function isJpeg(bytes: Uint8Array): boolean {
  return bytes.byteLength >= 2 && bytes[0] === 0xff && bytes[1] === 0xd8;
}

export function isPng(bytes: Uint8Array): boolean {
  const sig = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a];
  if (bytes.byteLength < 8) return false;
  return sig.every((b, i) => bytes[i] === b);
}

export function isWebp(bytes: Uint8Array): boolean {
  return bytes.byteLength >= 12 && fourCC(bytes, 0) === 'RIFF' && fourCC(bytes, 8) === 'WEBP';
}

/** True when the bytes at `offset` begin with the ASCII identifier "Exif\0\0". */
function isExifIdentifier(bytes: Uint8Array, offset: number): boolean {
  const exif = [0x45, 0x78, 0x69, 0x66, 0x00, 0x00];
  if (offset + exif.length > bytes.byteLength) return false;
  return exif.every((b, i) => bytes[offset + i] === b);
}

function stripJpeg(bytes: Uint8Array): Uint8Array {
  const dv = view(bytes);
  const len = bytes.byteLength;
  const parts: Uint8Array[] = [bytes.subarray(0, 2)]; // SOI
  let i = 2;
  while (i + 1 < len) {
    if (dv.getUint8(i) !== 0xff) {
      parts.push(bytes.subarray(i));
      break;
    }
    const marker = dv.getUint8(i + 1);
    // Start of Scan / End of Image: copy the remainder verbatim (compressed
    // pixel data follows, which must not be parsed as markers).
    if (marker === 0xda || marker === 0xd9) {
      parts.push(bytes.subarray(i));
      break;
    }
    // Standalone markers with no length payload.
    if (marker === 0x01 || (marker >= 0xd0 && marker <= 0xd7)) {
      parts.push(bytes.subarray(i, i + 2));
      i += 2;
      continue;
    }
    if (i + 3 >= len) {
      parts.push(bytes.subarray(i));
      break;
    }
    const segLen = dv.getUint16(i + 2, false);
    const segEnd = i + 2 + segLen;
    const isApp1Exif = marker === 0xe1 && isExifIdentifier(bytes, i + 4);
    if (!isApp1Exif) {
      parts.push(bytes.subarray(i, Math.min(segEnd, len)));
    }
    i = segEnd;
  }
  return concat(parts);
}

const PNG_METADATA_CHUNKS = new Set(['eXIf', 'tEXt', 'iTXt', 'zTXt']);

function stripPng(bytes: Uint8Array): Uint8Array {
  const dv = view(bytes);
  const len = bytes.byteLength;
  const parts: Uint8Array[] = [bytes.subarray(0, 8)]; // PNG signature
  let i = 8;
  while (i + 8 <= len) {
    const chunkLen = dv.getUint32(i, false);
    const type = fourCC(bytes, i + 4);
    const total = 12 + chunkLen; // length(4) + type(4) + data + crc(4)
    if (i + total > len) {
      parts.push(bytes.subarray(i));
      break;
    }
    if (!PNG_METADATA_CHUNKS.has(type)) {
      parts.push(bytes.subarray(i, i + total));
    }
    i += total;
  }
  return concat(parts);
}

const WEBP_METADATA_CHUNKS = new Set(['EXIF', 'XMP ']);

function stripWebp(bytes: Uint8Array): Uint8Array {
  const dv = view(bytes);
  const len = bytes.byteLength;
  const body: Uint8Array[] = [];
  let i = 12; // after "RIFF" <size> "WEBP"
  while (i + 8 <= len) {
    const cc = fourCC(bytes, i);
    const csize = dv.getUint32(i + 4, true);
    const padded = csize + (csize % 2 === 1 ? 1 : 0);
    const total = 8 + padded;
    if (i + total > len) {
      body.push(bytes.subarray(i));
      break;
    }
    if (!WEBP_METADATA_CHUNKS.has(cc)) {
      body.push(bytes.subarray(i, i + total));
    }
    i += total;
  }
  const bodyLen = body.reduce((sum, p) => sum + p.byteLength, 0);
  const header = new Uint8Array(12);
  header.set(bytes.subarray(0, 12));
  // RIFF size = everything after the first 8 bytes (i.e. "WEBP" + chunks).
  new DataView(header.buffer).setUint32(4, 4 + bodyLen, true);
  return concat([header, ...body]);
}

/**
 * Strip EXIF/GPS metadata from an image. Supports JPEG, PNG, and WebP; returns
 * other formats (incl. HEIC) unchanged.
 */
export function stripExif(bytes: Uint8Array, _mime?: string): Uint8Array {
  if (isJpeg(bytes)) return stripJpeg(bytes);
  if (isPng(bytes)) return stripPng(bytes);
  if (isWebp(bytes)) return stripWebp(bytes);
  return bytes;
}
