import { z } from 'zod';

export const AccoladeDefinitionSchema = z.object({
  id: z.string().uuid(),
  key: z.string(),
  name: z.string(),
  description: z.string(),
  category: z.string().nullable(),
  level: z.number().int().min(1),
  rule: z.record(z.unknown()),
  icon_key: z.string().nullable(),
  family: z.string().optional(),
  created_at: z.string(),
});

const PositiveInt = z.number().int().positive();

/** A single contributing requirement of an accolade level (project K1). */
export const AccoladeRequirementSchema = z.discriminatedUnion('kind', [
  z.object({ kind: z.literal('rate_count'), category: z.string(), threshold: PositiveInt }),
  z.object({
    kind: z.literal('rate_count_any'),
    categories: z.array(z.string()).min(1),
    threshold: PositiveInt,
  }),
  z.object({ kind: z.literal('review_count'), category: z.string(), threshold: PositiveInt }),
  z.object({ kind: z.literal('ranking_count'), threshold: PositiveInt }),
  z.object({ kind: z.literal('saves_received_from_friends'), threshold: PositiveInt }),
  z.object({
    kind: z.literal('saves_on_low_global_items'),
    low_threshold_count: PositiveInt,
    threshold: PositiveInt,
  }),
]);

/** The typed `accolades.rule` JSON (project K1). */
export const AccoladeRuleSchema = z.object({
  requirements: z.array(AccoladeRequirementSchema).min(1),
  xp_threshold: PositiveInt,
});

/** One requirement's `have / need` progress on the detail screen (project K4). */
export const AccoladeRequirementProgressSchema = z.object({
  label: z.string(),
  have: z.number().int().nonnegative(),
  need: PositiveInt,
});

/** A recently-earned level for the detail "Recent Milestones" (project K4). */
export const AccoladeMilestoneSchema = z.object({
  level: PositiveInt,
  earnedAt: z.string(),
});

/** One badge in the accolades overview grid (project K5). */
export const AccoladeOverviewItemSchema = z.object({
  family: z.string(),
  name: z.string(),
  iconKey: z.string().optional(),
  level: z.number().int().nonnegative(),
  maxLevel: PositiveInt,
  earned: z.boolean(),
  progress: z.number().int().nonnegative(),
  threshold: PositiveInt,
});

/** The accolades overview (`GET /accolades/me`, project K5/K6). */
export const AccoladeOverviewSchema = z.object({
  items: z.array(AccoladeOverviewItemSchema),
  totalEarned: z.number().int().nonnegative(),
  allPct: z.number().nullable(),
  friendsPct: z.number().nullable(),
});

/** The accolade detail (`GET /accolades/:family`, project K4). */
export const AccoladeDetailSchema = z.object({
  family: z.string(),
  name: z.string(),
  iconKey: z.string().optional(),
  level: z.number().int().nonnegative(),
  maxLevel: PositiveInt,
  progress: z.number().int().nonnegative(),
  threshold: PositiveInt,
  requirements: z.array(AccoladeRequirementProgressSchema),
  recentMilestones: z.array(AccoladeMilestoneSchema),
  nextLevelReward: z.string(),
});
