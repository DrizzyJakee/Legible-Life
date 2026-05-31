import { MAX_TASTE_TAGS, SUGGESTED_TASTE_TAGS, TOP5_SURFACES } from '@legible/types';
import { z } from 'zod';

import { CategorySchema } from './category.ts';
import { VisibilitySchema } from './visibility.ts';

export const ProfileSchema = z.object({
  id: z.string().uuid(),
  username: z.string(),
  display_name: z.string(),
  bio: z.string().nullable(),
  avatar_url: z.string().nullable(),
  location_label: z.string().nullable(),
  default_visibility: VisibilitySchema,
  is_creator: z.boolean(),
  created_at: z.string(),
  updated_at: z.string(),
});

/**
 * Username rule (project B3): 3–20 chars of lowercase alphanumeric + underscore.
 * Single source of truth — reused client-side (the username-setup form) and
 * server-side (the `profiles` edge function), where uniqueness is also checked.
 */
export const UsernameSchema = z
  .string()
  .min(3)
  .max(20)
  .regex(/^[a-z0-9_]+$/, {
    message: 'username must be 3–20 characters of a–z, 0–9, or _',
  });

/**
 * `PATCH /me/profile` body (§18). Every field optional, but the refinement
 * requires at least one so an empty patch is rejected.
 */
export const UpdateProfileRequestSchema = z
  .object({
    displayName: z.string().min(1).max(50).optional(),
    bio: z.string().max(300).nullable().optional(),
    avatarMediaAssetId: z.string().uuid().nullable().optional(),
    defaultVisibility: VisibilitySchema.optional(),
    username: UsernameSchema.optional(),
  })
  .refine((v) => Object.values(v).some((field) => field !== undefined), {
    message: 'at least one field must be provided',
  });

/** Counters on a public profile header. */
export const PublicProfileCountsSchema = z.object({
  friends: z.number().int().nonnegative(),
  following: z.number().int().nonnegative(),
  ratings: z.number().int().nonnegative(),
  lists: z.number().int().nonnegative(),
});

/** `GET /profiles/:username` response (§18 `PublicProfile`). */
export const PublicProfileSchema = z.object({
  id: z.string().uuid(),
  username: z.string(),
  displayName: z.string(),
  avatarUrl: z.string().optional(),
  isCreator: z.boolean(),
  counts: PublicProfileCountsSchema,
});

// ---------------------------------------------------------------------------
// Phase 8 — profile-identity surface schemas (project B5 / J1–J5). Mirror the
// hand types in @legible/types; inline `Equals` markers in
// __tests__/profile.test.ts fail typecheck on drift. `ProfileViewSchema` (which
// embeds `RankingSummarySchema`) lives in ./profile-view.ts so this module stays
// a leaf — importing ranking here would form a runtime cycle (ranking.ts imports
// `PublicProfileSchema` from here, and Zod `const`s are not hoisted).
// ---------------------------------------------------------------------------

const SUGGESTED_TASTE_TAG_SET: ReadonlySet<string> = new Set(SUGGESTED_TASTE_TAGS);

/** A Top-5 surface (project J2) — exactly the five locked surfaces. */
export const Top5SurfaceSchema = z.enum(TOP5_SURFACES);

/** One slot in a Top-5 card (project J2). */
export const Top5ItemSchema = z.object({
  itemId: z.string().uuid(),
  title: z.string(),
  imageUrl: z.string().optional(),
  category: CategorySchema,
  ratingValue: z.number().optional(),
  position: z.number().int().positive(),
});

/** One Top-5 card (project J2). */
export const Top5CardSchema = z.object({
  surface: Top5SurfaceSchema,
  label: z.string(),
  curated: z.boolean(),
  items: z.array(Top5ItemSchema),
});

/** A Top Genres / Categories chip (project J5). */
export const TopGenreChipSchema = z.object({
  label: z.string(),
  pct: z.number().int().min(0).max(100),
  kind: z.enum(['tag', 'category']),
});

/** A read-only accolade on the profile Accolades tab (project J4/B5). */
export const ProfileAccoladeSchema = z.object({
  key: z.string(),
  name: z.string(),
  level: z.number().int().nonnegative(),
  iconKey: z.string().optional(),
  earned: z.boolean(),
});

/** The full profile stats row (project J1) — adds reviews + followers. */
export const ProfileCountsSchema = z.object({
  ratings: z.number().int().nonnegative(),
  reviews: z.number().int().nonnegative(),
  lists: z.number().int().nonnegative(),
  followers: z.number().int().nonnegative(),
  following: z.number().int().nonnegative(),
  friends: z.number().int().nonnegative(),
});

/** `PATCH /me/top5` body (project J2) — up to 5 unique item ids for a surface. */
export const UpdateTop5RequestSchema = z.object({
  surface: Top5SurfaceSchema,
  itemIds: z
    .array(z.string().uuid())
    .max(5)
    .refine((ids) => new Set(ids).size === ids.length, { message: 'itemIds must be unique' }),
});

/** `PATCH /me/taste-tags` body (project J3) — tags must be from the suggested set. */
export const UpdateTasteTagsRequestSchema = z.object({
  tags: z
    .array(z.string())
    .max(MAX_TASTE_TAGS)
    .refine((tags) => tags.every((t) => SUGGESTED_TASTE_TAG_SET.has(t)), {
      message: 'taste tags must be from the suggested set',
    }),
});
