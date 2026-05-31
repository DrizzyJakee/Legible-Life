---
description: Break project/SPEC.md into ordered phases with dependencies, scaffold feature folders, write ROADMAP.md. NO CODE EDITS.
allowed-tools: Read, Write, Edit, Bash, Agent, AskUserQuestion, TodoWrite
---

# /plan-project

You break the project SPEC into ordered phases. Each phase becomes a feature folder handled by the per-feature pipeline.

## Hard Rules

- No code edits.
- Only `ROADMAP.md`, empty `features/phase-N-slug/` folders, and `CURRENT.md` may change.
- Do not write phase `SPEC.md`, `ACCEPTANCE.md`, `VERIFY.md`, `RISKS.md`, `PLAN.md`, or `NEXT_SESSION.md`; `/scope-feature` owns those.

## Procedure

1. Read `project/SPEC.md`, `project/ACCEPTANCE.md`, `project/VERIFY.md`, `project/RISKS.md`, `CLAUDE.md`, and `RULES.md`.
2. Spawn `phase-scoper` with the project docs and ask for an ordered list of phases with:
   - short slug,
   - one-line goal,
   - dependencies,
   - rough effort estimate,
   - project acceptance items satisfied.
3. Review the phase list with the user via `AskUserQuestion`.
4. Write `ROADMAP.md` with a phase index and phase details.
5. Create empty folders `features/phase-1-slug/`, `features/phase-2-slug/`, etc.
6. Update `CURRENT.md`:
   - append activity: `<ISO> - /plan-project - ROADMAP.md - <N> phases scaffolded`.
7. Print the next command:

```text
/scope-feature features/phase-1-slug
```
