# PLAN: <feature-name>

## Strategy

One paragraph describing the smallest safe implementation path.

## Allowed Files

`/goal` may edit only files listed in this table. Include source, tests, configs, migrations, docs, generated files, and feature-local workflow docs that may change.

| File | Why it may change | Acceptance link |
| --- | --- | --- |
| CURRENT.md | Track active stage, turn, timestamp, and activity log | All |
| features/<feature-name>/PLAN.md | Record approved scope updates if `/goal` discovers a required file outside the current allowed set | All |
| features/<feature-name>/NEXT_SESSION.md | Track turn status, evidence, blockers, and next prompt | All |

## Reused Utilities

| Utility | Used by step | Notes |
| --- | --- | --- |

## Steps Ordered

### Step 1 - <verb-led short title>

- Files: `path/from/repo`
- Change: <what changes and why, one paragraph max>
- Reuses: n/a
- Acceptance link: A<n>

### Step 2 - <verb-led short title>

- Files: `path/from/repo`
- Change: <what changes and why, one paragraph max>
- Reuses: n/a
- Acceptance link: A<n>

## Test Plan

| Test file or command | Coverage | Acceptance link |
| --- | --- | --- |

## Verification Sequence

Mirror the required automated commands in `VERIFY.md` and list the order they should be run during `/goal`.

1. <command from VERIFY.md>

## Rollback Plan

- <how to revert this feature safely>

## Deferred Work

- None.
