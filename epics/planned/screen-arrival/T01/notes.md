# Task notes: screen-arrival/T01

> **Agent working file.** Orient, Code and Debug append their section here — one writer at a time.
> Humans read `task.md`. This file is disposable: the close keeps one sentence and at most three decisions of it.

## Orient
- Request (one line): `/forge fix batch B-1 of epics/sweeps/code-2026-12-04.md` (C-1 + C-4).
- code_root: `frontend/`
- Briefs / visual refs read: `epics/sweeps/code-2026-12-04.md` § C-1, § C-4; `/tmp/cs/checked/shared.md` (C-1 rejoué par le vérificateur : focus sur `H1 Mes recettes`, valeur `creme`).
- Locations:
  - `frontend/src/app/core/navigation/focus-arrival.ts:22-29` — `start()` appelle `focusTitle()` à chaque `NavigationEnd` sauf route `FOCUS_BY_SCREEN` ; ne distingue pas changement de chemin et changement de requête.
  - `frontend/src/app/recipes/list/list-container.ts:129-150` — `search()` navigue `?q=` après `SEARCH_DELAY_MS` avec `replaceUrl` ; `filterTags()` navigue `?tag=` (nouvelle entrée d'historique).
  - `frontend/src/app/recipes/recipes.routes.ts:12` — la liste n'a pas `FOCUS_BY_SCREEN`.
  - `frontend/src/app/kitchen/kitchen.routes.ts:14-17` — la cuisine a `FOCUS_BY_SCREEN` (changement d'étape = requête seule).
  - `frontend/src/app/kitchen/cook/cook-states.ts` ≡ `frontend/src/app/nutrition/composition/nutrition-states.ts` à des noms près (diff : clés Transloco `cook.*` / `nutrition.*`, `class="title"` sur le h1 côté cuisine, styleUrl).
  - `frontend/src/app/kitchen/cook/cook-container.ts:24-26` (`idFrom`), `:76-80` (`opening`), `:88-112` (effets select + titre/focus), `:114-117` (`retry`) ≈ `frontend/src/app/nutrition/composition/nutrition-container.ts:27-29, 99-146`.
  - Écart : nutrition referme son sélecteur sur changement d'id, cuisine ne referme pas `panelOpen` (seulement dans `go()`).
- Already exists? / reuse candidates: `FocusArrival.focusTitle()`; `HttpStatus` de `@app/shared-state/core`; `ui-wrapper` (`UiButton`, `UiLink`, `UiLoading`).
- Existing flows on the screen or module touched: liste (recherche, filtre catégorie, filtre étiquettes, « Voir plus de recettes », ouvrir une fiche) ; mode cuisine (ouvrir, Ingrédients, étapes suivante/précédente, glisser, portions, panneau ingrédients, Quitter, Terminer, états chargement/introuvable/erreur + Réessayer) ; nutrition (ouvrir, par portion/recette entière, choisir un aliment, états d'ouverture + Réessayer).
- Recommended location for new work: `frontend/src/app/core/navigation/` pour `idFrom` / l'état d'ouverture ; un composant d'états d'ouverture dans `frontend/src/app/core/` (ex. `core/opening/`).
- Closed work checked: kitchen/T01 (FOCUS_BY_SCREEN sur la cuisine, « never on a change of step »), nutrition/T02.
- Navigation gaps: aucune.
- Questions for Align: aucune — rien ne change un critère visible au-delà de ce que la revue demande.

## Product lenses
- class: standard
- loaded: none — correction technique sans nouveau parcours ; accessibilité (focus) couverte par les AC.

## Plan
- Approach:
- Files to touch:
- Reuse:

## Decisions

## Code handoff

## Self-check
