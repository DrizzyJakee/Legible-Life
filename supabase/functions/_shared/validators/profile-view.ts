import { z } from 'zod';

import {
  ProfileAccoladeSchema,
  ProfileCountsSchema,
  Top5CardSchema,
  TopGenreChipSchema,
} from './profile.ts';
import { RankingSummarySchema } from './ranking.ts';

/**
 * `GET /profiles/:username` body (project J1/B5) — the composed profile-identity
 * read. Lives in its own module (not ./profile) so ./profile stays a leaf:
 * embedding `RankingSummarySchema` there would create a runtime import cycle,
 * since ./ranking imports `PublicProfileSchema` from ./profile and Zod `const`s
 * are evaluated (not hoisted) at module load.
 */
export const ProfileViewSchema = z.object({
  id: z.string().uuid(),
  username: z.string(),
  displayName: z.string(),
  avatarUrl: z.string().optional(),
  bio: z.string().optional(),
  isCreator: z.boolean(),
  isOwnProfile: z.boolean(),
  counts: ProfileCountsSchema,
  tasteTags: z.array(z.string()),
  top5: z.array(Top5CardSchema),
  topGenres: z.array(TopGenreChipSchema),
  featuredLists: z.array(RankingSummarySchema),
  lists: z.array(RankingSummarySchema),
  accolades: z.array(ProfileAccoladeSchema),
});
