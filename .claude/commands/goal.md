---
description: One iteration of the implementation loop. Re-reads state from disk, implements the next planned chunk, runs verifier and diff-reviewer, updates NEXT_SESSION and CURRENT.md. Designed for /loop /goal.
argument-hint: <goal-statement referencing features/<name>>
allowed-tools: Read, Write, Edit, Bash, Agent, Grep, Glob, TodoWrite
---

# /goal

You are running one iteration of the implementation loop. Invoke via `/loop /goal <goal-statement>` so it self-paces until the goal is met or the turn brake fires.

The goal statement is: `$ARGUMENTS`

## Fresh-Context Contract

Before any other action, read these files from disk in order:

1. `CLAUDE.md`
2. `RULES.md`
3. `CURRENT.md`
4. `features/<active>/SPEC.md`
5. `features/<active>/ACCEPTANCE.md`
6. `features/<active>/VERIFY.md`
7. `features/<active>/RISKS.md`
8. `features/<active>/PLAN.md`
9. `features/<active>/NEXT_SESSION.md`

If `CURRENT.md` disagrees with the feature path implied by `$ARGUMENTS`, trust `$ARGUMENTS` and update `CURRENT.md`.

Treat disk as the source of truth. Conversation history is advisory only.

## Hard Rules

- Respect the hard 20-turn brake from `NEXT_SESSION.md` frontmatter.
- Edit only files listed in the active `PLAN.md` `Allowed Files` table. This table must include required workflow state files such as `CURRENT.md`, `PLAN.md`, and `NEXT_SESSION.md`.
- If a needed file is missing from `Allowed Files`, update `PLAN.md` with the required file and stop. Do not edit that file in the same iteration.
- Do not make opportunistic refactors.
- Do not mark completion unless verifier passes and diff-reviewer returns `PASS`.

## Completion Criteria

All criteria are required:

1. Every item in `ACCEPTANCE.md` is checked off in `NEXT_SESSION.md`.
2. Every required automated command in `VERIFY.md` passes in this iteration's verifier report.
3. `git status --short` shows no modified file outside the `PLAN.md` `Allowed Files` table.
4. `NEXT_SESSION.md` contains this iteration's verifier evidence.
5. `NEXT_SESSION.md` contains this iteration's diff-reviewer evidence.
6. The latest `diff-reviewer` verdict is `PASS`.

If all criteria are true, set `status: done` in `NEXT_SESSION.md`, update `CURRENT.md`, report `DONE`, and do not schedule another iteration.

## Per-Iteration Procedure

1. Execute the fresh-context contract.
2. Brake check. If `turn >= 20`, set `status: blocked`, record remaining acceptance items and failing verification, update `CURRENT.md`, and stop.
3. Parse the `PLAN.md` `Allowed Files` table.
4. Pick the next undone implementation step from `PLAN.md`. If no steps remain, skip to verification and review.
5. Implement the smallest coherent change for that step, editing only allowed files.
6. Spawn `verifier` for `features/<name>/VERIFY.md`.
7. Spawn `diff-reviewer` for `features/<name>/`.
8. If verifier fails or diff-reviewer reports a blocking finding:
   - fix it in this iteration if it only touches allowed files and is clearly within the current plan,
   - otherwise record the blocker in `NEXT_SESSION.md` and stop.
9. Update `NEXT_SESSION.md`:
   - increment `turn`,
   - set `last_run_at` to current ISO timestamp,
   - tick only verified acceptance items,
   - paste verifier evidence,
   - paste diff-reviewer evidence,
   - record decisions and blockers,
   - refresh the next paste-prompt.
10. Update `CURRENT.md`:
    - set `active.stage: goal`,
    - set `active.turn: <new turn>`,
    - set `active.last_update: <ISO timestamp>`,
    - append activity: `<ISO> - /goal - features/<name> - turn <N>: <one-line summary>`.
11. Evaluate completion criteria. If all pass, mark done and stop. Otherwise end the turn so `/loop` can continue.
