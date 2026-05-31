---
description: Enter plan mode, research the codebase with subagents, and write PLAN.md plus any needed VERIFY.md updates. NO CODE EDITS.
argument-hint: features/<name>/SPEC.md
allowed-tools: Read, Write, Edit, Bash, Agent, Grep, Glob, AskUserQuestion, TodoWrite, ExitPlanMode
---

# /plan-feature

You are running the plan stage of the feature pipeline.

The argument is a path to a SPEC file: `$ARGUMENTS`

## Hard Rules

- No application code edits.
- The only feature files you may write are `features/<name>/PLAN.md` and `features/<name>/VERIFY.md`.
- You may update `CURRENT.md`.
- Do not run tests, lints, formatters, codegen, migrations, or non-read-only shell commands.
- `PLAN.md` must include an `Allowed Files` table. `/goal` may edit only files listed there.
- `VERIFY.md` must contain concrete automated commands only; no placeholder commands.

## Procedure

1. Read the SPEC at `$ARGUMENTS`. Derive `FEATURE_DIR` from the path.
2. Read sibling files: `ACCEPTANCE.md`, `VERIFY.md`, `RISKS.md`, `NEXT_SESSION.md`.
3. Read `CLAUDE.md`, `RULES.md`, and `CURRENT.md`.
4. Use read-only exploration and up to 3 `codebase-explorer` subagents in parallel for non-overlapping questions:
   - relevant entry points and owners,
   - existing utilities/patterns to reuse,
   - existing tests and verification commands.
5. Draft `PLAN.md` from `.agent/templates/PLAN.md`.
6. Build the `Allowed Files` table before implementation steps. Include every source, test, config, migration, generated file, docs file, and workflow state file that `/goal` may edit.
   - Always include `CURRENT.md`.
   - Always include `features/<name>/PLAN.md`.
   - Always include `features/<name>/NEXT_SESSION.md`.
7. Ensure every ordered step references only files in `Allowed Files`.
8. Update `VERIFY.md` only as needed to replace placeholders with concrete commands discovered from the repo. Remove automated command rows that are not applicable.
9. Call `ExitPlanMode` for user approval before writing files.
10. After approval, write `PLAN.md` and any required `VERIFY.md` updates.
11. Update `CURRENT.md`:
    - set `active.stage: plan`,
    - preserve `active.feature`,
    - set `active.last_update: <ISO timestamp>`,
    - append activity: `<ISO> - /plan-feature - features/<name> - PLAN.md written; VERIFY.md normalized`.
12. Print the exact next command:

```text
/loop /goal features/<name>/ACCEPTANCE.md is fully satisfied, all required automated commands in features/<name>/VERIFY.md pass, no files outside features/<name>/PLAN.md Allowed Files are modified, diff-reviewer returns PASS, and NEXT_SESSION.md is updated with evidence or stop after 20 turns
```
