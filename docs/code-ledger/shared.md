# Registre du code — shared (maevidoo-forge)

> Ce que `/forge-code-sweep` a trouvé **dans le code partagé** (`frontend/libs`, `frontend/src/app/core`, `backend/.../common`, ressources, configuration, `tools/`), et ce qu'il en est advenu. Mode d'emploi : voir l'en-tête de `docs/code-ledger/recipes.md`.

## Important

### C-1 · Haute — La recherche de « Mes recettes » perd les lettres tapées après une pause (le focus part sur le titre)
- kind: defect · size: S
- where: `frontend/src/app/core/navigation/focus-arrival.ts:22-29`; atteint depuis `recipes/list/list-container.ts:131-141` (recherche) et `:144-150` (filtre par étiquettes); `recipes/recipes.routes.ts:12` sans `FOCUS_BY_SCREEN`
- check: taper `creme`, attendre 1 s, taper ` brulee` → le champ garde `creme`, focus sur « Mes recettes »
- status: fixed e808c6b, 3f1b126 (screen-arrival/T01)
- first seen: 2026-12-04 · last seen: 2026-12-06

### C-4 · Moyenne — L'écran « ouverture d'une recette » existe trois fois (cuisine, nutrition, fiche), et les copies ont divergé
- kind: debt · size: M
- where: `kitchen/cook/cook-states.ts` ≈ `nutrition/composition/nutrition-states.ts`; `cook-container.ts:24-26, 80-119` ≈ `nutrition-container.ts:27-29, 99-146`; `recipes/detail/detail-container.ts:26-37` + `loading-states.ts`
- check: `diff frontend/src/app/kitchen/cook/cook-states.ts frontend/src/app/nutrition/composition/nutrition-states.ts`
- status: fixed e808c6b (screen-arrival/T01) — cuisine et nutrition utilisent `core/opening/` ; la fiche recette reste à migrer (idée)
- first seen: 2026-12-04 · last seen: 2026-12-06

## Réserve — nettoyée par les tâches qui passent ici

### C-35 · Moyenne — `toAppError` et la requête annulable sont écrits une fois par zone ; la carte d'import du lint ne leur laisse aucune place commune ; les copies ont divergé
- kind: debt · size: S
- where: `recipes|kitchen|nutrition/state/*/data/*.mapper.ts` (`toAppError`) et `*.repository.ts` (`takeUntil(fromEvent(signal…`); copies cuisine et nutrition sans `fields` (`app-error.ts:25`); le message de `frontend/eslint/rules-maevidoo.mjs:28` envoie vers `src/app/core`, que le lint refuse depuis `data/`
- check: `grep -rn "export function toAppError\|takeUntil(fromEvent(signal" frontend/src`
- status: backlog — correction : une entrée `@app/shared-state/core/http` que seuls les dossiers `data/` peuvent importer
- first seen: 2026-12-04

### C-36 · Basse — Les limites de recette sont copiées trois fois côté front, sans rien qui les lie
- kind: debt · size: S
- where: `recipes.model.ts:134-140` (`LIMITS`), `kitchen/.../cooking.model.ts:25,28`, `core/format/ingredient.ts:5` (`QUANTITY_DECIMALS`)
- check: `grep -rn "QUANTITY_DECIMALS\|SERVINGS_LIMITS\|LIMITS =" frontend/src`
- status: backlog (même cause que C-35 ; voir aussi P-1 dans `whole.md`)
- first seen: 2026-12-04

### C-37 · Basse — Le contrôle des frontières ne voit pas l'import du dossier racine d'une zone (`index.ts`)
- kind: defect · size: S
- where: `tools/areas-check.mjs:45` (aussi utilisé par la règle ESLint)
- check: un `import … from '../../recipes'` dans `src/app/kitchen` ne déclenche aucune erreur ; latent, aucun `index.ts` de zone aujourd'hui
- status: backlog
- first seen: 2026-12-04

### C-38 · Basse — L'erreur partagée `stale_version` parle d'une recette, et le gestionnaire commun transforme tout conflit de version en elle
- kind: debt · size: S
- where: `backend/src/main/resources/messages.properties:9-10`; `common/service/ErrorHandler.java:62-66`; `CommonErrorCode.java:3`
- check: lire les deux lignes du message
- status: backlog
- first seen: 2026-12-04

### C-39 · Basse — Les composants ui-wrapper ont deux noms chacun, et le harnais de test inverse « dialog » et « panel »
- kind: debt · size: S
- where: `frontend/libs/ui-wrapper/index.ts:3-13`; `libs/ui-wrapper/testing/index.ts:205, 334`; ids `ui-panel-N` (`dialog.ts:37`) vs `ui-dialog-N` (`confirm-dialog.ts:64`)
- check: lire `dialog()` et `panel()` du harnais
- status: backlog
- first seen: 2026-12-04

### C-40 · Basse — Restes du passage à l'anglais dans l'outillage partagé : noms français, nom de règle périmé, variable au nom inversé
- kind: debt · size: S
- where: `tools/areas-check.mjs:12` (`zones/borders` au lieu de `maevidoo/borders-zones`); `frontend/scripts/test.mjs:34-47` (`exit` garde la sortie); jetons de design en français
- check: `grep -n "zones/borders" tools/areas-check.mjs`
- status: backlog
- first seen: 2026-12-04

### C-41 · Basse — Les messages du lint nomment des choses qui n'existent pas dans ce projet
- kind: debt · size: S
- where: `frontend/eslint.config.mjs:76, 316, 361` (`StatePersistence`, `service-worker`)
- check: `grep -rn StatePersistence frontend/libs frontend/src` → 0
- status: backlog
- first seen: 2026-12-04
