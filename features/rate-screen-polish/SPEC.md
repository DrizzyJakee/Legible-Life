# SPEC: rate-screen-polish

## Goal

Polish the mobile Rate screen after device review:

- make the rating slider track the finger smoothly;
- make star rendering match the exact numeric rating, including two-decimal typed values;
- fix the "Who can see this?" selector layout;
- reduce oversized typography and tighten alignment so the screen feels more premium.

## Context

This is a focused UI follow-up on top of `features/rating-precise-entry`. Official design references checked before implementation:

- Apple HIG Sliders: horizontal track, filled leading segment, optional exact text entry.
- Apple HIG Accessibility: iOS interactive targets should be at least 44 by 44 pt.
- Apple HIG Typography: use typography to create hierarchy without oversized dense controls.
- Material sliders: mobile slider touch area should respect minimum touch size.

## Scope

In scope:

- Rate screen presentation and touch behavior.
- Shared `StarRating` visual fill behavior and gesture measurement.
- Focused RNTL tests for the changed behavior.

Out of scope:

- Rating API, database precision, validators, Supabase functions, and migrations.
- Feed/profile/post-detail layout changes beyond shared `StarRating` rendering.
