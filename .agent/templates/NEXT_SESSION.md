---
feature: <name>
turn: 0
status: in-progress
last_run_at: null
---

# NEXT_SESSION: <feature-name>

## What Was Done This Iteration

- No implementation iterations have run yet.

## Acceptance Progress

Mirror `features/<name>/ACCEPTANCE.md`. Tick items only when verified.

- [ ] A1 - <text>

## Verification Evidence

Most recent verifier run:

```text
Not run.
```

## Diff Review Evidence

Most recent diff-reviewer run:

```text
Not run.
```

## Decisions Made This Iteration

- None.

## Blockers / Open Questions

- None.

## Next Paste-Prompt

```text
/loop /goal features/<name>/ACCEPTANCE.md is fully satisfied, all required automated commands in features/<name>/VERIFY.md pass, no files outside features/<name>/PLAN.md Allowed Files are modified, diff-reviewer returns PASS, and NEXT_SESSION.md is updated with evidence or stop after 20 turns
```

When status flips to `done`, replace the paste-prompt with `/handoff features/<name>`.
