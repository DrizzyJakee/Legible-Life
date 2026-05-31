# RULES

Non-negotiable rules for working in this repo. Every slash command enforces these. If a tool or response seems to require breaking a rule, stop and surface the conflict; do not silently violate it.

---

## R1. Fresh-context contract for `/goal`

Each `/goal` iteration MUST begin by re-reading these files from disk before any other action:

1. `CLAUDE.md` and `RULES.md` (this file)
2. `CURRENT.md` (at repo root), the always-current pointer to active work
3. `features/<active>/SPEC.md`
4. `features/<active>/ACCEPTANCE.md`
5. `features/<active>/VERIFY.md`
6. `features/<active>/RISKS.md`
7. `features/<active>/PLAN.md`
8. `features/<active>/NEXT_SESSION.md`

Treat conversation history as advisory only. Disk is the source of truth. If memory conflicts with what is on disk, disk wins. Do not skip any read because you remember the contents.

`/loop /goal` does not literally reset Claude's conversation context between iterations. Re-reading from disk is what makes each iteration deterministic and lets a fresh session resume.

Between long `/goal` runs, use `/clear` and re-run `/loop /goal ...` when context feels stale.

---

## R2. `CURRENT.md` is the always-current pointer

Every command updates `CURRENT.md` at repo root:

| Command | What it writes |
| --- | --- |
| `/scope-feature` | sets `active.feature`, `active.stage = scope`, `active.turn = 0`, appends one activity entry |
| `/plan-feature` | sets `active.stage = plan`, appends one activity entry |
| `/goal` | sets `active.stage = goal`, increments `active.turn`, appends one activity entry |
| `/handoff` | moves `active` into `Completed today`, clears `active`, appends one activity entry |

A brand-new session can read `CURRENT.md` and know what is in flight.

---

## R3. State files are append-mostly

`PROJECT_STATE.md`, `DECISIONS.md`, `KNOWN_GOTCHAS.md`, and the activity log in `CURRENT.md` are append-mostly. Do not rewrite earlier entries.

`NEXT_SESSION.md` is the exception: its frontmatter, acceptance checklist, verification evidence, blockers, and next paste-prompt are intentionally refreshed each `/goal` iteration.

---

## R4. No code in scope/plan stages

`/scope-feature`, `/plan-feature`, `/scope-project`, and `/plan-project` never edit application code. They only touch workflow docs under `features/<name>/`, `project/`, `ROADMAP.md`, or `CURRENT.md`.

If you find implementation work while scoping or planning, record it in `PLAN.md`; do not do it.

---

## R5. `/goal` diff is bounded by `PLAN.md` allowed files

`/goal` only edits files listed in the active `PLAN.md` `Allowed files` table. Every source, test, config, migration, docs, and generated file that may change must be listed there before it is edited.

If a needed change is outside the allowed-files table, stop and update `PLAN.md` first. Do not edit the newly needed file until a later iteration. The `diff-reviewer` subagent flags any modified file outside the allowed-files table as a blocker.

---

## R6. Hard 20-turn brake

`/goal` stops after 20 iterations regardless of completeness. The turn counter lives in `NEXT_SESSION.md` frontmatter and survives session restarts.

If the brake fires before all acceptance items are checked, record blockers in `NEXT_SESSION.md` and report that the feature needs re-planning or user input.

---

## R7. Verification before handoff

`/handoff` re-runs every automated command in `VERIFY.md` via the `verifier` subagent before doing anything else. If any required command fails, handoff refuses completion.

On verification failure, do not update `PROJECT_STATE.md`, `DECISIONS.md`, `KNOWN_GOTCHAS.md`, or completion markers in `CURRENT.md`.

---

## R8. No unresolved placeholders in executable areas

Before `/scope-feature`, `/plan-feature`, `/goal`, or `/handoff` reports success, executable workflow areas must contain no unresolved placeholders such as angle-bracket package names, placeholder test paths, or placeholder smoke checks.

This applies especially to:

- `VERIFY.md` automated command table
- `PLAN.md` allowed-files table
- `PLAN.md` ordered implementation steps
- `NEXT_SESSION.md` next paste-prompt

Unknowns belong in prose sections labeled as blockers or open questions, not in commands that an agent will parse and run.

---

## R9. Final review gate

A feature is not complete until `diff-reviewer` returns `PASS` after reading the current diff against `SPEC.md`, `ACCEPTANCE.md`, `VERIFY.md`, `RISKS.md`, and `PLAN.md`.

Actionable findings must be fixed or explicitly moved back into `PLAN.md` before completion. No alternate verdict counts as complete.
