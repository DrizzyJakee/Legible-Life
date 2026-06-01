# VERIFY: rate-screen-polish

| Command | Purpose | Required | Last result |
| --- | --- | --- | --- |
| `pnpm --filter mobile run test -- compose.test.tsx ui.test.tsx --runInBand` | Focused Rate screen and UI primitive regression tests | yes | PASS — 2 suites / 60 tests; Jest printed the existing force-exit open-handle warning but exited 0 |
| `pnpm --filter mobile run typecheck` | Mobile TypeScript check | yes | PASS |
| `pnpm --filter mobile run lint` | Mobile lint check | yes | PASS |

Manual checks:

- M-rate-device-drag — on device/simulator, slowly drag slider from 0 to 5 and confirm it tracks the finger.
- M-rate-visual — inspect Rate screen at iPhone size for audience layout and typography.

Additional non-blocking check run:

- `pnpm --filter mobile run check:design-tokens` — FAIL, existing hardcoded hex findings in `apps/mobile/app/(tabs)/plus.tsx:17` and `apps/mobile/app/(tabs)/plus.tsx:74`; no Rate-screen files reported.
