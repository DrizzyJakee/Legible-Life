---
description: Interview the user to fully specify a feature, then write SPEC/ACCEPTANCE/VERIFY/RISKS/NEXT_SESSION to features/<name>/. NO CODE EDITS.
argument-hint: <feature-name>
allowed-tools: Read, Write, Edit, Bash, Agent, AskUserQuestion, TodoWrite
---

# /scope-feature

You are running the scope stage of the feature pipeline: scope -> plan -> goal -> handoff.

The argument the user passed is the feature name or feature path: `$ARGUMENTS`

## Hard Rules

- No code edits. You may only create or edit files under `features/<name>/` and update `CURRENT.md`.
- Do not run lints, tests, or non-read-only shell commands.
- Before finishing, all five files must exist and be non-empty: `SPEC.md`, `ACCEPTANCE.md`, `VERIFY.md`, `RISKS.md`, `NEXT_SESSION.md`.
- `VERIFY.md` must contain no placeholder commands in its automated command table.

## Procedure

1. Resolve the feature slug from `$ARGUMENTS`. Accept either `name` or `features/name`; compute `FEATURE_DIR = features/<slug>/`.
2. Create `FEATURE_DIR` if missing.
3. Load templates from `.agent/templates/` for `SPEC.md`, `ACCEPTANCE.md`, `VERIFY.md`, `RISKS.md`, and `NEXT_SESSION.md`. Fall back to the inline defaults in this command only if templates are missing.
4. Spawn the `spec-interviewer` subagent. Brief it with:
   - feature slug and feature directory,
   - project `CLAUDE.md` and `RULES.md`,
   - the required output files,
   - the rule that executable VERIFY commands must be concrete and runnable.
5. Ask questions until the feature is sufficiently specified or unresolved items are explicitly recorded as blockers/open questions.
6. Ensure `NEXT_SESSION.md` exists with frontmatter:
   - `feature: <slug>`
   - `turn: 0`
   - `status: in-progress`
   - `last_run_at: null`
7. Validate scope output:
   - all five files exist and are non-empty,
   - acceptance criteria are independently verifiable,
   - VERIFY automated command table has no unresolved executable placeholders,
   - unresolved unknowns are in prose blockers/open questions, not runnable commands.
8. Update `CURRENT.md`:
   - set `active.feature: features/<slug>`,
   - set `active.stage: scope`,
   - set `active.turn: 0`,
   - set `active.last_update: <ISO timestamp>`,
   - append activity: `<ISO> - /scope-feature - features/<slug> - scoped; feature docs written`.
9. Print the exact next command:

```text
/plan-feature features/<slug>/SPEC.md
```

## Inline Defaults

Use these only if `.agent/templates/` is missing.

### VERIFY.md command rule

Automated commands must be in a markdown table with columns:

```markdown
| Command | Purpose | Required | Last result |
| --- | --- | --- | --- |
| `actual command here` | why this proves the feature | yes | Not run |
```

Do not leave placeholder commands in this table.
