# VERIFY: <feature-name>

Every automated command in the table below is parsed by the `verifier` subagent. A feature is verified only when every required automated command exits 0.

## Automated Commands

| Command | Purpose | Required | Last result |
| --- | --- | --- | --- |
|  |  | yes | Not run |

Rules for this table:

- Put each executable command in backticks in the `Command` column.
- Replace blank rows before `/scope-feature` or `/plan-feature` finishes.
- Do not leave placeholder commands in this table.
- Keep optional or manual checks out of this table unless they are safe for the verifier to run.

## Manual Checks

Document anything that cannot be automated. Manual checks are not parsed or run by the verifier, but `/handoff` must surface them.

- None.

## Evidence Log

Newest first. The verifier or `/goal` updates this with exact commands, exit codes, and relevant output excerpts.

### Not run yet

- No verification evidence recorded yet.
