/**
 * MVP item categories. Mirrors `legible_life_agentic_context_v1_1.md` §9.
 *
 * `bar` and `restaurant` are kept as distinct categories (rather than a
 * single `place` with subtype) because UX surfaces and accolade rules treat
 * them differently.
 */
export const CATEGORY_VALUES = [
  'movie',
  'show',
  'album',
  'song',
  'book',
  'restaurant',
  'bar',
  'place',
  'event',
  'podcast',
  'game',
  'other',
] as const;

export type Category = (typeof CATEGORY_VALUES)[number];
