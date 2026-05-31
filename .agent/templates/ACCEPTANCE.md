# ACCEPTANCE: <feature-name>

Every item is independently verifiable and gets a checkbox the `/goal` loop ticks. Avoid vague items like "code is clean" — that's not testable.

- [ ] A1 — <observable behavior with concrete inputs/outputs>
- [ ] A2 — <error path: when X happens, system does Y>
- [ ] A3 — <edge case: empty/max/concurrent inputs handled per SPEC>
- [ ] A4 — <test coverage: unit tests exist for <module> covering A1..A3>
- [ ] A5 — <integration: feature works end-to-end via <CLI/HTTP/etc>>
- [ ] A6 — <security: <auth/validation/secrets concern> addressed>
- [ ] A7 — <observability: logs/metrics added per SPEC>
