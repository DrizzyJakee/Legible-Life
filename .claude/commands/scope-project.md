---
description: Deep interview to scope a whole project. Writes project/SPEC, ACCEPTANCE, VERIFY, RISKS. NO CODE EDITS.
allowed-tools: Read, Write, Edit, Bash, Agent, AskUserQuestion, TodoWrite
---

# /scope-project

You are scoping an entire project, not a single feature. Output lives under `project/`.

## Hard Rules

- No code edits. Only files under `project/` and `CURRENT.md` may be created or modified.
- Be more thorough than `/scope-feature`.
- Project-level `VERIFY.md` must contain concrete commands or clearly state that project-level verification will be defined by phases.

## Procedure

1. Ensure `project/` exists.
2. Spawn `spec-interviewer` with a project-level briefing:
   - product vision,
   - users and top journeys,
   - non-goals,
   - tech stack and versions,
   - deployment target,
   - data sources and integrations,
   - performance/scale targets,
   - security/compliance constraints,
   - observability,
   - success metrics.
3. Progressively fill `project/SPEC.md`, `project/ACCEPTANCE.md`, `project/VERIFY.md`, and `project/RISKS.md`.
4. Confirm the four docs with the user via `AskUserQuestion`.
5. Update `CURRENT.md`:
   - append activity: `<ISO> - /scope-project - project/ - project docs written`,
   - leave `active` empty.
6. Print the next command:

```text
/plan-project
```
