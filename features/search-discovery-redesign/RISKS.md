# RISKS: search-discovery-redesign

## Risks

- R1 - The provided mockup includes a Watches tab, but the current backend search contract only supports `top`, `people`, `lists`, `titles`, and `places`.
  - Mitigation: Keep the UI tab visible and map Watches queries to the existing Titles path for this pass; document true watch search as future work.

- R2 - Discovery seed content may look real before a recommendation API exists.
  - Mitigation: Keep it local to the UI and avoid creating backend/persistence assumptions.

- R3 - Hiding the native tab header for Search could regress the shared tab shell.
  - Mitigation: Scope the header override to the Search route and keep the tab-shell test focused on the locked bottom tabs/header bell.

- R4 - Remote editorial images can fail to load in offline/dev environments.
  - Mitigation: All cards have text-first content and placeholder art fallbacks where needed.
