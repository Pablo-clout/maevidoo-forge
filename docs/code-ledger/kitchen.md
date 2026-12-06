# Registre du code — kitchen (maevidoo-forge)

> Ce que `/forge-code-sweep` a trouvé **dans la zone cuisine**, et ce qu'il en est advenu. Une tâche qui travaille ici lit ce fichier et aucun autre. Mode d'emploi : voir l'en-tête de `docs/code-ledger/recipes.md`.

## Important

(aucun — l'écran « ouverture d'une recette » copié était `shared.md` C-4, corrigé le 2026-12-06)

## Réserve — nettoyée par les tâches qui passent ici

### C-22 · Moyenne — `touch-action: pan-y` empêche le zoom à deux doigts sur le texte de l'étape
- kind: defect · size: S
- where: `frontend/src/app/kitchen/cook/cook.css:61` (sur `.scroller.swipe`, `cook-view.ts:49-57`)
- check: `grep -n touch-action frontend/src/app/kitchen/cook/cook.css`; correction : `pan-y pinch-zoom`
- status: backlog
- first seen: 2026-12-04

### C-23 · Moyenne — Au changement d'étape, ni le focus ni le retour en haut ne sont testés
- kind: debt · size: S
- where: `FOCUS_BY_SCREEN` seulement dans les routes ; `screens.testing.ts:16-19` sans `data`; `e2e/kitchen/journey.spec.ts:23,73`; `layout.spec.ts:59-60`
- check: `grep -rn "FOCUS_BY_SCREEN\|scrollTop" frontend/src/app/kitchen frontend/e2e/kitchen`
- status: backlog
- first seen: 2026-12-04

### C-24 · Basse — Glisser à la souris pour sélectionner le texte change d'écran
- kind: defect · size: S
- where: `frontend/src/app/kitchen/cook/cook-view.ts:212-214` (pas de test de `pointerType`); helper de spec `cook-container.spec.ts:25-36`
- check: lire `swipeStart`
- status: backlog
- first seen: 2026-12-04

### C-25 · Basse — « Quitter » et « Terminer » ajoutent une entrée d'historique : Retour depuis la fiche rouvre le mode cuisine
- kind: defect · size: S
- where: `core/opening/opening-states.ts` (ex-`cook-states.ts:26`), `cook-view.ts:43` (routerLink), `cook-container.ts:144-146` (sans `replaceUrl`)
- check: ouvrir le mode cuisine, Quitter, puis Retour du téléphone
- status: backlog — change un comportement : demander avant de corriger
- first seen: 2026-12-04

### C-26 · Basse — Une réponse d'API mal formée s'affiche « erreur réseau, réessayer », sans trace
- kind: debt · size: S
- where: `kitchen/state/cooking/data/cooking.repository.ts:21-25`; `cooking.mapper.ts:21`
- check: aucun `console`/`ErrorHandler` dans `src/app/kitchen`
- status: backlog
- first seen: 2026-12-04

### C-27 · Basse — Le singulier/pluriel de « portion » est écrit à la main en cinq endroits, dans trois zones
- kind: debt · size: S
- where: `cook-view.ts:196`, `nutrition-view.ts:231`, `recipes/detail/detail-view.ts:22`, `recipes/list/list-view.ts:108`, `e2e/kitchen/journey.spec.ts:6`
- check: `grep -rn "< 2 ?" frontend/src frontend/e2e`
- status: backlog
- first seen: 2026-12-04

### C-28 · Basse — Code mort dans le point chaud : `focusIngredients()` sans appelant, trois exports utilisés seulement dans leur fichier
- kind: debt · size: S
- where: `cook-view.ts` (`focusIngredients`, `SWIPE_MIN_PX`, `NavigationKey`) — la partie `idFrom` est partie avec screen-arrival/T01
- check: `grep -rn "focusIngredients\|SWIPE_MIN_PX\|NavigationKey" frontend/src`
- status: fixed 2026-12-06 (kitchen/T02) — `focusIngredients()` et sa référence `#ingredientsButton` retirés, `SWIPE_MIN_PX` et `NavigationKey` ne sont plus exportés
- first seen: 2026-12-04

### C-29 · Basse — « screen » désigne trois choses différentes
- kind: debt · size: S
- where: `kitchen/state/cooking/facade/cooking.facade.impl.ts:14` (`screen = inject(ScreenWakeLock)`), `screenWake` du store, « screen » = numéro d'étape du conteneur
- check: `grep -rn "screen" frontend/src/app/kitchen --include=*.ts`
- status: backlog
- first seen: 2026-12-04
