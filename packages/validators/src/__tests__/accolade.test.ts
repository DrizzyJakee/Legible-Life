import type {
  AccoladeDetail,
  AccoladeMilestone,
  AccoladeOverview,
  AccoladeOverviewItem,
  AccoladeRequirement,
  AccoladeRequirementProgress,
  AccoladeRule,
  AssertTrue,
  Equals,
} from '@legible/types';
import { describe, expect, it } from 'vitest';
import type { z } from 'zod';

import {
  AccoladeDetailSchema,
  AccoladeMilestoneSchema,
  AccoladeOverviewItemSchema,
  AccoladeOverviewSchema,
  AccoladeRequirementProgressSchema,
  AccoladeRequirementSchema,
  AccoladeRuleSchema,
} from '../accolade';

// ---------------------------------------------------------------------------
// Compile-time parity between the @legible/types DTOs and the Zod schemas;
// referenced below so eslint keeps the aliases.
// ---------------------------------------------------------------------------
type _Req = AssertTrue<Equals<AccoladeRequirement, z.infer<typeof AccoladeRequirementSchema>>>;
type _Rule = AssertTrue<Equals<AccoladeRule, z.infer<typeof AccoladeRuleSchema>>>;
type _ReqProg = AssertTrue<
  Equals<AccoladeRequirementProgress, z.infer<typeof AccoladeRequirementProgressSchema>>
>;
type _Milestone = AssertTrue<Equals<AccoladeMilestone, z.infer<typeof AccoladeMilestoneSchema>>>;
type _OverItem = AssertTrue<
  Equals<AccoladeOverviewItem, z.infer<typeof AccoladeOverviewItemSchema>>
>;
type _Over = AssertTrue<Equals<AccoladeOverview, z.infer<typeof AccoladeOverviewSchema>>>;
type _Detail = AssertTrue<Equals<AccoladeDetail, z.infer<typeof AccoladeDetailSchema>>>;

const _equivalenceMarkers: ReadonlyArray<unknown> = [
  null as unknown as _Req,
  null as unknown as _Rule,
  null as unknown as _ReqProg,
  null as unknown as _Milestone,
  null as unknown as _OverItem,
  null as unknown as _Over,
  null as unknown as _Detail,
];

describe('accolade rule schema (project K1)', () => {
  it('accepts a compound rule (Movie Critic L2 — rate 75 movies AND write 10 reviews)', () => {
    const rule = {
      requirements: [
        { kind: 'rate_count', category: 'movie', threshold: 75 },
        { kind: 'review_count', category: 'movie', threshold: 10 },
      ],
      xp_threshold: 750,
    };
    expect(AccoladeRuleSchema.parse(rule)).toEqual(rule);
  });

  it('accepts each single-kind requirement', () => {
    expect(
      AccoladeRequirementSchema.safeParse({ kind: 'ranking_count', threshold: 3 }).success,
    ).toBe(true);
    expect(
      AccoladeRequirementSchema.safeParse({
        kind: 'saves_on_low_global_items',
        low_threshold_count: 10,
        threshold: 5,
      }).success,
    ).toBe(true);
  });

  it('rejects an unknown rule kind', () => {
    expect(AccoladeRequirementSchema.safeParse({ kind: 'nope', threshold: 1 }).success).toBe(false);
  });

  it('rejects a non-positive threshold', () => {
    expect(
      AccoladeRequirementSchema.safeParse({ kind: 'ranking_count', threshold: 0 }).success,
    ).toBe(false);
    expect(
      AccoladeRuleSchema.safeParse({
        requirements: [{ kind: 'ranking_count', threshold: -3 }],
        xp_threshold: 75,
      }).success,
    ).toBe(false);
  });
});

describe('accolade overview schema (project K6 percentile null-vs-number)', () => {
  const item = {
    family: 'movie_critic',
    name: 'Movie Critic',
    level: 1,
    maxLevel: 2,
    earned: true,
    progress: 260,
    threshold: 750,
  };

  it('accepts null percentiles (cohort < 10)', () => {
    expect(
      AccoladeOverviewSchema.safeParse({
        items: [item],
        totalEarned: 1,
        allPct: null,
        friendsPct: null,
      }).success,
    ).toBe(true);
  });

  it('accepts numeric percentiles', () => {
    expect(
      AccoladeOverviewSchema.safeParse({
        items: [item],
        totalEarned: 1,
        allPct: 3.5,
        friendsPct: 12,
      }).success,
    ).toBe(true);
  });

  it('rejects a string percentile', () => {
    expect(
      AccoladeOverviewSchema.safeParse({
        items: [item],
        totalEarned: 1,
        allPct: 'top',
        friendsPct: null,
      }).success,
    ).toBe(false);
  });
});

describe('accolade detail schema (project K4)', () => {
  it('accepts a full detail payload', () => {
    const detail = {
      family: 'movie_critic',
      name: 'Movie Critic',
      iconKey: 'movie-critic',
      level: 1,
      maxLevel: 2,
      progress: 260,
      threshold: 750,
      requirements: [{ label: 'Rate movies', have: 26, need: 75 }],
      recentMilestones: [{ level: 1, earnedAt: '2026-05-30T00:00:00Z' }],
      nextLevelReward: 'Movie Critic L2 badge',
    };
    expect(AccoladeDetailSchema.parse(detail)).toEqual(detail);
  });

  it('keeps the parity markers referenced', () => {
    expect(_equivalenceMarkers).toHaveLength(7);
  });

  it('validates the leaf component schemas', () => {
    expect(
      AccoladeRequirementProgressSchema.safeParse({ label: 'Rate movies', have: 1, need: 25 })
        .success,
    ).toBe(true);
    expect(
      AccoladeMilestoneSchema.safeParse({ level: 1, earnedAt: '2026-05-30T00:00:00Z' }).success,
    ).toBe(true);
    expect(
      AccoladeOverviewItemSchema.safeParse({
        family: 'movie_critic',
        name: 'Movie Critic',
        level: 0,
        maxLevel: 2,
        earned: false,
        progress: 0,
        threshold: 250,
      }).success,
    ).toBe(true);
  });
});
