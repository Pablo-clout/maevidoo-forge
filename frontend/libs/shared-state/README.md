# libs/shared-state

State shared between features, and the contracts every domain uses.

- `core/` — `@app/shared-state/core`: the error model (`AppError`), the status of an async resource
  (`Ressource<T>`, `Statut`). No state library here. The store-features entry point
  (`core/store`, `@app/shared-state/core/store`) is created with the first store feature two
  domains need — none yet.
- No shared domain yet.

**Reference domain:** `src/app/recettes/state/recettes/` — the one to copy for a new domain
(facade, store, data, model, testing, providers, index). It stays in its feature because the area
map (`areas.json`) forbids the shared code to hold an area's code.
