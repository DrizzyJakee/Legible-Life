# CLAUDE.md - Legible Life

This file tells Claude Code how work flows in this repo. Read it before touching anything.

The non-negotiable rules live in `RULES.md` and are imported here:

@RULES.md

---

## Workflow

Every feature and every project phase goes through the same four stages. Do not skip stages and do not merge them.

| # | Stage | Command | Touches code? |
| --- | --- | --- | --- |
| 1 | Scope | `/scope-feature <name>` | No. Writes feature docs only. |
| 2 | Plan | `/plan-feature features/<name>/SPEC.md` | No. Writes `PLAN.md` and may normalize `VERIFY.md`. |
| 3 | Goal | `/loop /goal <goal-statement referencing features/<name>>` | Yes. Edits only files listed in `PLAN.md` `Allowed Files`. |
| 4 | Handoff | `/handoff features/<name>` | No. Requires verifier PASS and diff-reviewer PASS before updating state. |

For multi-phase projects, two project-level commands can run first:

- `/scope-project` fills `project/SPEC.md`, `project/ACCEPTANCE.md`, `project/VERIFY.md`, and `project/RISKS.md`.
- `/plan-project` breaks the project SPEC into ordered phases, writes `ROADMAP.md`, and scaffolds empty `features/phase-N-slug/` folders.

Phases are features. After `/plan-project`, run the standard feature workflow for each phase folder.

---

## Doc Map

| Doc | Path | Owner | Purpose |
| --- | --- | --- | --- |
| Project conventions | `CLAUDE.md` | manual | Workflow and conventions. |
| Project rules | `RULES.md` | manual | Non-negotiable rules imported into `CLAUDE.md`. |
| Current pointer | `CURRENT.md` | every command | Always-current active-work pointer. |
| Project state | `PROJECT_STATE.md` | `/handoff` | High-level snapshot of completed work. |
| Decisions log | `DECISIONS.md` | `/handoff` | ADR-lite architectural/product decisions. |
| Known gotchas | `KNOWN_GOTCHAS.md` | `/handoff` | Pitfalls discovered during work. |
| Roadmap | `ROADMAP.md` | `/plan-project` | Ordered phase index. |
| Feature docs | `features/<name>/{SPEC,ACCEPTANCE,VERIFY,RISKS,PLAN,NEXT_SESSION}.md` | per-stage commands | Per-feature lifecycle. |
| Templates | `.agent/templates/*.md` | commands | Defaults for feature/project docs. |
| Repo commands | `.claude/commands/*.md` | manual | Portable Claude Code slash commands. |
| Repo agents | `.claude/agents/*.md` | manual | Portable Claude Code subagents. |

---

## Stack Conventions

This workflow is stack-neutral. Project-specific language, framework, test, lint, typecheck, build, deployment, and observability conventions should be recorded during `/scope-project` or in feature docs.

Do not assume Python, Node, mobile, web, or backend conventions unless the repo already proves them or the user explicitly chooses them.

---

## Slash Command Reference

- `/scope-feature <name>`: interview-drive feature scope; writes `SPEC.md`, `ACCEPTANCE.md`, `VERIFY.md`, `RISKS.md`, `NEXT_SESSION.md`; no code.
- `/plan-feature features/<name>/SPEC.md`: read-only research; writes `PLAN.md` and may normalize `VERIFY.md`; no code.
- `/loop /goal <goal>`: implementation loop; verifies, reviews, updates `NEXT_SESSION.md`; hard brake at 20 turns.
- `/handoff features/<name>`: final verifier and diff-reviewer gate; updates durable state only after both pass.
- `/scope-project`: project-level interview; writes project docs.
- `/plan-project`: breaks project docs into phases and writes `ROADMAP.md`.
- `/autopilot <start-phase|range|remaining>`: **unattended** driver that chains scope → plan → goal-loop → handoff across roadmap phases in order. Removes the scope interview (derives scope from existing docs) and the plan-approval gate; keeps every other rule (R1, R5–R9) in force. Halts the whole chain on the first failed gate and reports. Use when you want to start a phase and walk away.

## Subagents

- `spec-interviewer`: drives scope interviews and writes scoped docs.
- `codebase-explorer`: read-only parallel research during `/plan-feature`.
- `verifier`: parses and runs automated commands from `VERIFY.md`.
- `diff-reviewer`: reviews diff against `SPEC`, `ACCEPTANCE`, `VERIFY`, `RISKS`, and `PLAN`.
- `phase-scoper`: breaks project scope into ordered phases.
