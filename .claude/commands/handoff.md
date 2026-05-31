---
description: Finalize a feature session after verifier and diff-reviewer pass. Updates NEXT_SESSION, PROJECT_STATE, DECISIONS, KNOWN_GOTCHAS, and CURRENT.md.
argument-hint: features/<name>
allowed-tools: Read, Write, Edit, Bash, Agent, Grep, Glob, TodoWrite
---

# /handoff

You are running the handoff stage. The argument is the feature folder: `$ARGUMENTS`

## Hard Rules

- Do not modify application code.
- Only process docs may change: `NEXT_SESSION.md`, `PROJECT_STATE.md`, `DECISIONS.md`, `KNOWN_GOTCHAS.md`, `CURRENT.md`, and `ROADMAP.md` if updating phase status.
- If verifier fails, stop without marking completion.
- If diff-reviewer does not return `PASS`, stop without marking completion.

## Procedure

1. Resolve `FEATURE_DIR = $ARGUMENTS` and strip a trailing slash.
2. Read `SPEC.md`, `ACCEPTANCE.md`, `VERIFY.md`, `RISKS.md`, `PLAN.md`, and `NEXT_SESSION.md`.
3. Read `CLAUDE.md`, `RULES.md`, `CURRENT.md`, `PROJECT_STATE.md`, `DECISIONS.md`, `KNOWN_GOTCHAS.md`, and `ROADMAP.md` if present.
4. Spawn `verifier` to re-run `VERIFY.md`.
5. If verifier verdict is not `PASS`, record the failure in `NEXT_SESSION.md`, print the failed checks, and stop.
6. Spawn `diff-reviewer` for the feature folder.
7. If diff-reviewer verdict is not `PASS`, record the findings in `NEXT_SESSION.md`, print them, and stop.
8. Finalize `NEXT_SESSION.md`:
   - set `status: done`,
   - preserve final verifier evidence,
   - preserve final diff-reviewer evidence,
   - replace the next paste-prompt with the next feature prompt or a note that no next feature is selected.
9. Append to `PROJECT_STATE.md` under `Completed`:
   - feature name,
   - ISO date,
   - spec path,
   - verification summary,
   - files touched from `git diff --name-only`.
10. Append to `DECISIONS.md` any architectural decisions recorded in `NEXT_SESSION.md`.
11. Append to `KNOWN_GOTCHAS.md` any recurring implementation pitfalls discovered.
12. Update `CURRENT.md`:
    - clear `active`,
    - add the feature to `Completed today`,
    - append activity: `<ISO> - /handoff - features/<name> - done; verified; reviewed`.
13. If this is a roadmap phase, update `ROADMAP.md` status for the phase to `done`.
14. Print the literal next paste-prompt.
