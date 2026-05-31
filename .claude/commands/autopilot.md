---
description: Unattended multi-phase driver. Runs scope -> plan -> goal-loop -> handoff for a range of roadmap phases in dependency order, with NO human interview and NO plan-approval gate. Derives scope from existing docs. Halts the whole chain on the first failed gate. NO opportunistic code edits beyond each phase's own PLAN.
argument-hint: <start phase, e.g. features/phase-9-accolades-engine | 9 | 9-12 | remaining>
allowed-tools: Read, Write, Edit, Bash, Agent, Grep, Glob, TodoWrite
---

# /autopilot

You are the **unattended pipeline driver**. The user has explicitly authorized you to run the full feature pipeline — scope → plan → goal-loop → handoff — across multiple roadmap phases **with nobody at the keyboard**. Run straight through. Do not stop to ask the user anything. The only thing that stops you is a failed gate (see [Halt policy](#halt-policy)) or finishing the requested phases.

The argument is the starting point: `$ARGUMENTS`

## What this command is for

Normal operation runs one stage at a time with a human in the loop: `/scope-feature` interviews you, `/plan-feature` waits for your approval via `ExitPlanMode`, then `/loop /goal` and `/handoff`. `/autopilot` removes those two human gates so the run can proceed while you are away, and chains every remaining phase end-to-end.

## Authorization & rule deltas

This command deviates from two parts of the standard workflow **by explicit user authorization**, and from nothing else:

1. **No scope interview (delta vs. the `/scope-feature` model).** Instead of spawning `spec-interviewer` and asking `AskUserQuestion`, you **derive** each phase's scope from existing on-disk docs (see [Stage A](#stage-a--autonomous-scope)). You still write only docs — no code — so RULES **R4** (no code in scope/plan) is honored.
2. **No plan-approval gate.** You skip the `ExitPlanMode` approval pause in `/plan-feature` and proceed straight to writing `PLAN.md`. Nothing else about planning changes.

**Every other rule in `RULES.md` stays fully in force.** In particular you MUST honor:

- **R1** fresh-context contract — re-read state from disk at the start of every `/goal` iteration.
- **R2 / R3** — keep `CURRENT.md` current; state files are append-mostly.
- **R5** — `/goal` edits only files in the active `PLAN.md` `Allowed Files` table.
- **R6** — the hard 20-turn brake per phase.
- **R7** — verifier must pass before any handoff.
- **R8** — no unresolved placeholders in executable areas (`VERIFY.md` command table, `PLAN.md` allowed-files/steps, `NEXT_SESSION.md` paste-prompt).
- **R9** — `diff-reviewer` must return `PASS` before a phase is complete.

You never ask the user a question and you never wait for approval. If you reach a decision you cannot resolve, follow the [ambiguity rule](#ambiguity-rule); if it would force a placeholder into an executable area, that is a **halt** condition, not a question.

## Resolve the phase queue

1. Read `ROADMAP.md` (the `## Phase Index` table) and `CURRENT.md`.
2. Parse `$ARGUMENTS`:
   - A path or bare number (`features/phase-9-accolades-engine`, `9`) → start at that phase, run through the last phase in the roadmap.
   - A range (`9-12`) → start and end inclusive.
   - `remaining` / `all` → start at the first phase whose Status is not `done`.
3. Build the ordered queue from the Phase Index rows, in roadmap order (dependencies are already encoded by ordering). **Skip any phase already marked `done`.** Confirm each queued phase's `Deps` are all `done` before you start it; if a dep is not done, that is a **halt** condition.
4. Announce the queue (phase slugs, in order) before starting. Then begin Stage A of the first phase.

For each phase in the queue, run Stages A→D in order. Only advance to the next phase after a phase's handoff (Stage D) completes cleanly.

---

## Stage A — autonomous scope

Goal: produce the same five files `/scope-feature` would (`SPEC.md`, `ACCEPTANCE.md`, `VERIFY.md`, `RISKS.md`, `NEXT_SESSION.md`) for `features/<phase-slug>/`, **without an interview**, by deriving from authoritative docs.

1. Read, for this phase:
   - the phase's row + `### Phase N` detail block in `ROADMAP.md`,
   - `project/SPEC.md`, `project/ACCEPTANCE.md` (the exact acceptance items this phase owns, per the ROADMAP coverage table), `project/VERIFY.md`, `project/RISKS.md`,
   - `legible_life_agentic_context_v1_1.md` (the design context) for the relevant section,
   - the **most recent completed phase's** `SPEC.md`, `ACCEPTANCE.md`, `VERIFY.md`, `PLAN.md` as the pattern to match (command shapes, doc structure, verification style),
   - `PROJECT_STATE.md`, `DECISIONS.md`, `KNOWN_GOTCHAS.md` for constraints and prior decisions.
2. Load templates from `.agent/templates/` for the five files.
3. Write the five docs:
   - **`SPEC.md`** — scope, goals, non-goals, the resolved design decisions for this phase. Where the ROADMAP/design doc leaves a fork, pick the most defensible default consistent with prior phases and **record the decision and its rationale in the SPEC**; record genuine unknowns in `RISKS.md` open-questions, not here.
   - **`ACCEPTANCE.md`** — one independently verifiable item per project acceptance item this phase owns (e.g. K1–K6 for Phase 9), expanded into concrete sub-items as prior phases did. Every item must be checkable by an automated command or a clearly-labeled manual check.
   - **`VERIFY.md`** — a markdown command table (`Command | Purpose | Required | Last result`) of **concrete, runnable** commands reusing this repo's established checks (repo `install`/`lint`/`typecheck`/`format:check`/`test`; package-level `test`; `supabase` `typecheck` / `check:vendor-sync` / `db:reset` / `test:functions-boot`; plus any phase-specific psql assert scripts the plan will author, named concretely). **No placeholder commands (R8).** Manual-only checks go in a separate prose list, not the command table.
   - **`RISKS.md`** — the phase's risks from `project/RISKS.md` + an **Open questions / assumptions** section capturing every fork you defaulted, so a human can audit the autonomous choices later.
   - **`NEXT_SESSION.md`** — frontmatter `feature: <slug>`, `turn: 0`, `status: in-progress`, `last_run_at: null`; empty acceptance checklist mirroring `ACCEPTANCE.md`; concrete next paste-prompt.
4. Validate (same bar as `/scope-feature` step 7): all five files exist and are non-empty; acceptance items are independently verifiable; the `VERIFY.md` command table has **zero** executable placeholders; unknowns live only in prose.
5. Update `CURRENT.md`: `active.feature: features/<slug>`, `active.stage: scope`, `active.turn: 0`, `active.last_update: <ISO>`; append activity `<ISO> — /autopilot:scope — features/<slug> — autonomously scoped from docs`.

**Ambiguity rule.** If a fork has a defensible default → choose it, log it in SPEC + RISKS open-questions, proceed. If an unknown is genuinely blocking — you cannot write a concrete VERIFY command or a real acceptance item without it (R8 would be violated) — **halt** (see below); do not emit a placeholder and do not ask the user.

---

## Stage B — plan (auto-approved)

Run the `/plan-feature` procedure for `features/<slug>/SPEC.md` exactly as defined in `.claude/commands/plan-feature.md`, with **one change**: do **not** call `ExitPlanMode` and do **not** wait for approval — proceed straight to writing the files after research.

- Read-only research (you may spawn up to 3 `codebase-explorer` subagents in parallel for non-overlapping questions).
- Write `PLAN.md` from the template with a complete `Allowed Files` table (every source/test/config/migration/generated/docs/state file `/goal` may touch — always including `CURRENT.md`, this phase's `PLAN.md`, and `NEXT_SESSION.md`). Every ordered step references only allowed files.
- Normalize `VERIFY.md` only to replace any placeholder with a concrete command discovered in the repo. No placeholders remain (R8).
- Update `CURRENT.md`: `active.stage: plan`, preserve `active.feature`, `active.last_update: <ISO>`; append activity `<ISO> — /autopilot:plan — features/<slug> — PLAN.md written (auto-approved)`.

---

## Stage C — goal loop

Drive implementation by repeating the `/goal` per-iteration procedure from `.claude/commands/goal.md` until the phase's completion criteria are met or the brake fires. This is the in-process equivalent of `/loop /goal …`.

Each iteration:

1. **Fresh-context contract (R1):** re-read `CLAUDE.md`, `RULES.md`, `CURRENT.md`, and this phase's `SPEC`/`ACCEPTANCE`/`VERIFY`/`RISKS`/`PLAN`/`NEXT_SESSION` from disk before acting. Disk wins over memory.
2. **Brake check (R6):** if `NEXT_SESSION.md` `turn >= 20` and completion criteria are not all met → set `status: blocked`, record remaining items + failing checks, update `CURRENT.md`, and **halt**.
3. Implement the smallest coherent next `PLAN.md` step, editing only `Allowed Files` (R5). If a needed file is missing from `Allowed Files`, add it to `PLAN.md` and end the iteration without editing it.
4. Spawn `verifier` for `VERIFY.md`; spawn `diff-reviewer` for the feature folder.
5. Fix blocking findings if they touch only allowed files and sit within the current plan; otherwise record them and let the next iteration handle them.
6. Update `NEXT_SESSION.md` (increment `turn`, set `last_run_at`, tick only verified items, paste verifier + diff-reviewer evidence, refresh paste-prompt) and append the per-turn line to `CURRENT.md`.
7. Evaluate the `/goal` completion criteria (all six). If all pass → `status: done`, advance to Stage D. Otherwise iterate again.

Do not make opportunistic refactors. Do not mark done unless verifier passes **and** the latest `diff-reviewer` verdict is `PASS`.

---

## Stage D — handoff

Run the `/handoff` procedure from `.claude/commands/handoff.md` for `features/<slug>`:

1. `verifier` re-runs the whole `VERIFY.md`. If the verdict is not `PASS` → **halt** (do not update durable state; R7).
2. `diff-reviewer` reviews the feature diff. If the verdict is not `PASS` → **halt** (R9).
3. On both PASS: finalize `NEXT_SESSION.md` (`status: done`), append to `PROJECT_STATE.md` (Completed), `DECISIONS.md`, `KNOWN_GOTCHAS.md`; update `CURRENT.md` (clear `active`, add to Completed today, append activity); set the phase's `ROADMAP.md` Status to `done`.

Then advance to the next phase in the queue (back to Stage A), or finish if the queue is empty.

---

## Halt policy

**Stop the entire chain — do not start any further phase — on the first of:**

- a queued phase whose `Deps` are not all `done`;
- a genuinely blocking scope unknown that would require a placeholder in an executable area (Stage A ambiguity rule);
- the 20-turn brake firing before a phase's acceptance is complete (R6);
- `verifier` not returning `PASS` at handoff (R7);
- `diff-reviewer` not returning `PASS` at handoff (R9).

On halt:

1. Leave on-disk state clean and truthful: the in-flight phase keeps `active` set in `CURRENT.md` with the correct `stage`; `NEXT_SESSION.md` reflects `blocked` (or the precise failure) with evidence; **do not** mark the phase `done` and **do not** touch `PROJECT_STATE.md` / `DECISIONS.md` / `KNOWN_GOTCHAS.md` / `ROADMAP.md` for an unfinished phase.
2. Append a halt entry to the `CURRENT.md` activity log: `<ISO> — /autopilot:halt — features/<slug> — <one-line reason>`.
3. Print a clear final report (see below) and stop. Do not retry, do not skip ahead, do not ask the user.

## Final report (halt or completion)

Print a concise summary the user will read when they return:

- **Phases completed** (slugs + acceptance coverage + that each passed verifier + diff-reviewer PASS).
- **Where it stopped** and **why** (the exact halt condition), if halted — including the failing checks or remaining acceptance items and the blocking evidence.
- **Autonomous scope decisions** worth a human's eyes — the defaulted forks you logged in each phase's `RISKS.md` open-questions.
- **The exact next command** to resume (e.g. re-run a `/goal` loop on the blocked phase, or `/autopilot features/phase-N-slug` to continue from the next phase).

## Launch note

The user typically launches this and walks away. Begin immediately: resolve the queue, announce it, then start Stage A of the first phase. Do not pause for confirmation.
