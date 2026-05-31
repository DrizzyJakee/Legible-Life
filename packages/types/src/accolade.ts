/**
 * AccoladeDefinition row from the `accolades` table. Mirrors §10.
 *
 * `family` (Phase 9) groups the per-level rows into one progression
 * (e.g. `movie_critic` spans L1 + L2). `rule` is the raw DB JSON the SQL
 * evaluator consumes; its typed shape is {@link AccoladeRule}.
 */
export interface AccoladeDefinition {
  id: string;
  key: string;
  name: string;
  description: string;
  category: string | null;
  level: number;
  rule: Record<string, unknown>;
  icon_key: string | null;
  family?: string;
  created_at: string;
}

/**
 * A single contributing requirement of an accolade level (Phase 9, project K1).
 * The SQL evaluator counts the user's qualifying actions per requirement; a
 * level is earned only when **all** of its requirements are met. Snake_case
 * mirrors the raw `accolades.rule` JSON the evaluator reads.
 */
export type AccoladeRequirement =
  | { kind: 'rate_count'; category: string; threshold: number }
  | { kind: 'rate_count_any'; categories: string[]; threshold: number }
  | { kind: 'review_count'; category: string; threshold: number }
  | { kind: 'ranking_count'; threshold: number }
  | { kind: 'saves_received_from_friends'; threshold: number }
  | { kind: 'saves_on_low_global_items'; low_threshold_count: number; threshold: number };

/**
 * The typed shape of `accolades.rule` (Phase 9): the level's requirements plus
 * the XP needed to reach it. `requirements[0]` is the family's primary metric
 * (drives the XP bar); every requirement gates the level.
 */
export interface AccoladeRule {
  requirements: AccoladeRequirement[];
  xp_threshold: number;
}

/** One requirement's progress on the detail screen (project K4): `have / need`. */
export interface AccoladeRequirementProgress {
  label: string;
  have: number;
  need: number;
}

/** A recently-earned level for the detail "Recent Milestones" (project K4). */
export interface AccoladeMilestone {
  level: number;
  earnedAt: string;
}

/** One badge in the accolades overview grid (project K5). */
export interface AccoladeOverviewItem {
  family: string;
  name: string;
  iconKey?: string;
  level: number;
  maxLevel: number;
  earned: boolean;
  progress: number;
  threshold: number;
}

/**
 * The accolades overview (`GET /accolades/me`, project K5/K6). `totalEarned` =
 * Σ earned levels across families; `allPct` / `friendsPct` are `null` when their
 * cohort has fewer than 10 users with ≥ 1 earned accolade (the K6 floor).
 */
export interface AccoladeOverview {
  items: AccoladeOverviewItem[];
  totalEarned: number;
  allPct: number | null;
  friendsPct: number | null;
}

/** The accolade detail (`GET /accolades/:family`, project K4). */
export interface AccoladeDetail {
  family: string;
  name: string;
  iconKey?: string;
  level: number;
  maxLevel: number;
  progress: number;
  threshold: number;
  requirements: AccoladeRequirementProgress[];
  recentMilestones: AccoladeMilestone[];
  nextLevelReward: string;
}
