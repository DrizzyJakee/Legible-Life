import type { Category } from './category.ts';
import type { RankingSummary } from './ranking.ts';
import type { Visibility } from './visibility.ts';

/**
 * Profile row from the `profiles` table. Field shapes mirror
 * `legible_life_agentic_context_v1_1.md` §10 (`profiles`).
 */
export interface Profile {
  id: string;
  username: string;
  display_name: string;
  bio: string | null;
  avatar_url: string | null;
  location_label: string | null;
  default_visibility: Visibility;
  is_creator: boolean;
  created_at: string;
  updated_at: string;
}

/**
 * `PATCH /me/profile` body (§18). Every field is optional but at least one must
 * be present (enforced by the Zod schema). `username` is re-validated + checked
 * for uniqueness server-side (project B3); `avatarMediaAssetId` attaches an
 * `avatar`-role `media_attachment` through the Phase 2 pipeline (finishes B1).
 */
export interface UpdateProfileRequest {
  displayName?: string;
  bio?: string | null;
  avatarMediaAssetId?: string | null;
  defaultVisibility?: Visibility;
  username?: string;
}

/** Denormalized counters shown on a public profile header. */
export interface PublicProfileCounts {
  friends: number;
  following: number;
  ratings: number;
  lists: number;
}

/**
 * Public-facing profile header + counts (§18 `PublicProfile`). Phase 4 returns
 * only this minimal shape; the full identity surface (Top 5s, taste tags, Top
 * Genres, featured lists) lands in Phase 8.
 */
export interface PublicProfile {
  id: string;
  username: string;
  displayName: string;
  avatarUrl?: string;
  isCreator: boolean;
  counts: PublicProfileCounts;
}

// ---------------------------------------------------------------------------
// Phase 8 — profile-identity surface DTOs (project B5 / J1–J5). Pure TS; the
// Zod schemas in @legible/validators mirror these one-to-one (compile-time
// `Equals`). The Activity tab reuses `FeedPage` (lazy + paginated) — no new DTO
// here. Curated Top 5 picks are owner-chosen identity (always shown); the Top 5
// fallback + Top Genres are visibility-scoped server-side (see SPEC §privacy).
// ---------------------------------------------------------------------------

/** The five Top-5 surfaces (project J2) — exactly these, in this order. */
export const TOP5_SURFACES = ['movies', 'albums', 'books', 'restaurants', 'date_spots'] as const;
export type Top5Surface = (typeof TOP5_SURFACES)[number];

/**
 * The suggested taste-identity tags (project J3). The owner selects from this
 * fixed set; a value outside it is rejected server-side. Behaviour-inferred tags
 * are future work (SPEC non-goal).
 */
export const SUGGESTED_TASTE_TAGS = [
  'Thoughtful',
  'Cinematic',
  'Adventurous',
  'NYC Native',
  'Indie Leaning',
  'Food Explorer',
  'Nightlife Scout',
  'Hidden Gem Hunter',
  'Bookworm',
  'Audiophile',
  'Globetrotter',
  'Homebody',
] as const;
export type SuggestedTasteTag = (typeof SUGGESTED_TASTE_TAGS)[number];

/** Max taste tags a profile may select / display (project J3). */
export const MAX_TASTE_TAGS = 6;

/** One slot in a Top-5 card (project J2): the item preview + the owner's rating. */
export interface Top5Item {
  itemId: string;
  title: string;
  imageUrl?: string;
  category: Category;
  ratingValue?: number;
  position: number;
}

/**
 * One Top-5 card (project J2). `curated` is true when the owner hand-picked the
 * items (curation wins); false when the slots fall back to highest-rated.
 */
export interface Top5Card {
  surface: Top5Surface;
  label: string;
  curated: boolean;
  items: Top5Item[];
}

/**
 * A Top Genres / Categories chip (project J5). `pct` is normalized to the user's
 * own peak (0–100, integer). `kind` records whether the chip came from the
 * rating-tag signal or the category-distribution fallback.
 */
export interface TopGenreChip {
  label: string;
  pct: number;
  kind: 'tag' | 'category';
}

/**
 * A read-only accolade on the profile Accolades tab (project J4/B5). The engine,
 * percentile stats, and detail screen are Phase 9 (K1–K6).
 */
export interface ProfileAccolade {
  key: string;
  name: string;
  level: number;
  iconKey?: string;
  earned: boolean;
}

/** The full profile stats row (project J1) — adds reviews + followers to the public counts. */
export interface ProfileCounts {
  ratings: number;
  reviews: number;
  lists: number;
  followers: number;
  following: number;
  friends: number;
}

/**
 * The full profile-identity read (`GET /profiles/:username`, project J1/B5),
 * visibility-scoped to the caller server-side. The Activity tab is fetched
 * lazily (reuses `FeedPage`). `isOwnProfile` drives the owner affordances.
 */
export interface ProfileView {
  id: string;
  username: string;
  displayName: string;
  avatarUrl?: string;
  bio?: string;
  isCreator: boolean;
  isOwnProfile: boolean;
  counts: ProfileCounts;
  tasteTags: string[];
  top5: Top5Card[];
  topGenres: TopGenreChip[];
  featuredLists: RankingSummary[];
  lists: RankingSummary[];
  accolades: ProfileAccolade[];
}

/** `PATCH /me/top5` body (project J2) — set/replace the curated items for a surface. */
export interface UpdateTop5Request {
  surface: Top5Surface;
  itemIds: string[];
}

/** `PATCH /me/taste-tags` body (project J3) — replace the owner's taste tags. */
export interface UpdateTasteTagsRequest {
  tags: string[];
}
