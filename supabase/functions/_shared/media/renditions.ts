import { RENDITION_MAX_EDGES, type RenditionLabel } from './constants.ts';

export interface Dimensions {
  width: number;
  height: number;
}

export type RenditionPlan = Record<RenditionLabel, Dimensions>;

/**
 * Compute thumb/feed/detail target dimensions for a source image. Each
 * rendition's longest edge is capped at its max-edge target, preserving aspect
 * ratio. Never upscales: a source smaller than a target keeps its own
 * dimensions for that rendition.
 */
export function planRenditions(width: number, height: number): RenditionPlan {
  const longest = Math.max(width, height);
  const plan = {} as RenditionPlan;
  for (const label of Object.keys(RENDITION_MAX_EDGES) as RenditionLabel[]) {
    const maxEdge = RENDITION_MAX_EDGES[label];
    const scale = Math.min(1, maxEdge / longest);
    plan[label] = {
      width: Math.round(width * scale),
      height: Math.round(height * scale),
    };
  }
  return plan;
}

/**
 * Contract implemented concretely by the edge function (which has access to a
 * Deno image library). Kept here as a pure type so handler code typechecks
 * against it; the implementation lives in `supabase/functions/media/image.ts`,
 * which is excluded from `tsc` and exercised only by the live `M-media-e2e`
 * round-trip.
 */
export interface ImageProcessor {
  /** Read intrinsic pixel dimensions from encoded image bytes. */
  decode(bytes: Uint8Array): Promise<Dimensions>;
  /** Resize to `target` and re-encode (re-encoding also drops any metadata). */
  resizeEncode(bytes: Uint8Array, target: Dimensions, mimeType: string): Promise<Uint8Array>;
}
