// Concrete ImageProcessor for the Deno edge runtime. EXCLUDED from
// `tsc -p functions/tsconfig.json` (it imports a Deno image library tsc cannot
// resolve). Exercised by the manual `M-media-e2e` check.
//
// Uses ImageScript (pure WASM/TS, Deno-friendly) for JPEG/PNG decode + resize +
// encode. Re-encoding also drops any residual metadata, which covers HEIC once
// the client transcodes to JPEG pre-upload (SPEC §Open questions #1 / B-image-lib).

import { decode, Image } from 'https://deno.land/x/imagescript@1.2.15/mod.ts';

import type { Dimensions, ImageProcessor } from '@legible/media';

export function makeImageProcessor(): ImageProcessor {
  return {
    async decode(bytes: Uint8Array): Promise<Dimensions> {
      const img = await decode(bytes);
      return { width: img.width, height: img.height };
    },
    async resizeEncode(
      bytes: Uint8Array,
      target: Dimensions,
      _mimeType: string,
    ): Promise<Uint8Array> {
      const decoded = await decode(bytes);
      const img = decoded instanceof Image ? decoded : decoded.frames[0];
      const resized = img.resize(target.width, target.height);
      return resized.encodeJPEG(85);
    },
  };
}
