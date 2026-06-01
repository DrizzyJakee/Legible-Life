# VERIFY: search-discovery-redesign

Every automated command in the table below is parsed by the verifier subagent. A feature is verified only when every required automated command exits 0.

## Automated Commands

| Command | Purpose | Required | Last result |
| --- | --- | --- | --- |
| `pnpm --filter mobile run test -- search.test.tsx ui.test.tsx tab-shell.test.tsx` | Focused RNTL coverage for Search, icons, and tab shell | yes | PASS 2026-06-01 |
| `pnpm --filter mobile run typecheck` | TypeScript check for the mobile app | yes | PASS 2026-06-01 |
| `pnpm --filter mobile run lint` | ESLint check for edited mobile files | yes | PASS 2026-06-01 |

## Manual Checks

- M-search-visual-review - Open the Search tab in a simulator/device and compare the empty-query page to the provided mockup.

## Evidence Log

### 2026-06-01

- `pnpm --filter mobile run test -- search.test.tsx ui.test.tsx tab-shell.test.tsx` exited 0. Result: 3 suites passed, 60 tests passed. Jest printed the existing force-exit/open-handle warning after success.
- `pnpm --filter mobile run typecheck` exited 0.
- `pnpm --filter mobile run lint` exited 0.
- Extra hygiene: targeted `prettier --check` exited 0; `git diff --check` exited 0.
