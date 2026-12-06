# Task notes: kitchen/T02

## Orient
- Locations: voir le registre `docs/code-ledger/` de la zone (lignes et vérifications) et les idées citées dans Goal.

## Plan
Approche (écrit avant la première modification du code produit) :
1. AC-1 — `cook-view.ts` : une garde « un changement d'écran par 400 ms » (horodatage `Date.now()`, front montant : le premier appui agit, les suivants à moins de 400 ms du dernier accepté sont ignorés) sur les boutons Précédent / Suivant / Terminer et le glissement. Les touches ← / → restent sans garde (la répétition du clavier est voulue).
2. AC-3 — `cook.css` : `touch-action: pan-y pinch-zoom` ; un second doigt (pointeur non principal) annule le glissement en cours (déjà le cas : `swipeStart` remet à null) — testé.
3. AC-4 — `cook-view.ts` `swipeStart` : `pointerType === 'mouse'` ne commence pas de glissement ; e2e : le glissement passe par des événements `pointerType: 'touch'`.
4. AC-2 — `libs/ui-wrapper/link.ts` : entrée `replaceUrl` (défaut false) passée à `routerLink` ; `cook-view.ts` « Quitter » l'active ; `cook-container.ts` `finish()` navigue avec `replaceUrl: true` ; `core/opening/opening-states.ts` : entrée `replaceUrl` (défaut false) pour ses liens qui quittent l'écran, activée par le mode cuisine seulement.
5. AC-5 — `cooking.repository.ts` / `cooking.mapper.ts` : la réponse lue est vérifiée (`isRecipeDto`) ; mal formée → `console.error` + `AppError` 500 code `malformed_answer` (l'écran montre « Impossible d'ouvrir la recette. ») ; une erreur de transport reste `toAppError` (annulation = 0, sans trace).
6. e2e `journey.spec.ts` : glissement au toucher, Retour après Terminer / Quitter ne rouvre pas le mode cuisine, `touch-action`.

Ce qui est concerné (usages.mjs OpeningStates --deep 2 ; grep `<ui-link`, `replaceUrl`) :
- `UiLink` (7 fichiers l'utilisent) — change : entrée optionnelle, défaut inchangé → no change ailleurs.
- `OpeningStates` : `cook-container.ts` change (replaceUrl) ; `nutrition-container.ts` no change — la page nutrition est une page ordinaire, l'empiler est voulu.
- `cook-view.ts` swipe/boutons, `cook-container.ts` finish — change.
- `cook-container.spec.ts` helper `swipe` — change (pointerType).
- `e2e/kitchen/journey.spec.ts` : glissement souris et « goBack revient à l'étape 3 » contredits par AC-4 / AC-2 — change.
Réutilisé : `screens.testing.ts` `open`, helpers ui-wrapper/testing, `simulateApi`.

## Code handoff
read: `docs/code-ledger/kitchen.md` (C-22 à C-29), `forge/packs/angular/rules/architecture.md`, `forge/packs/angular/rules/coding-standard.md`, `backlog.mjs show kitchen/T01`, `frontend/src/app/core/opening/` (opening.ts, opening-states.ts/.css/.spec.ts) · not read: packs Java — front seulement (§ Load les laisse de côté) ; `docs/lessons.md` n'existe pas.

exposes:
- `UiLink` — nouvelle entrée `replaceUrl` (défaut `false`) : le lien remplace la page courante dans l'historique.
- `OpeningStates` — nouvelle entrée `replaceUrl` (défaut `false`) pour ses liens qui quittent l'écran (retour à la fiche, retour à mes recettes).
- `SCREEN_CHANGE_GAP_MS` (cook-view.ts, 400) ; `isRecipeDto`, `malformedAnswer`, `MALFORMED_ANSWER` (cooking.mapper.ts, internes à data/).

Ce qui a changé :
- AC-1 : `CookView.move()` — un changement d'écran (Précédent, Suivant, Terminer, glissement) moins de 400 ms après le dernier accepté est ignoré. Un double appui sur Suivant à l'avant-dernière étape ne termine donc plus non plus.
- AC-2 : « Quitter » (`ui-link [replaceUrl]`), « Terminer » (`router.navigate(…, { replaceUrl: true })`) et, dans le mode cuisine seulement, les liens des états d'ouverture (chargement/erreur/introuvable) remplacent l'entrée du mode cuisine.
- AC-3 : `.swipe { touch-action: pan-y pinch-zoom }` ; un second doigt annule le glissement (déjà dans le code, maintenant testé).
- AC-4 : `swipeStart` ignore `pointerType === 'mouse'` (toucher et stylet glissent).
- AC-5 : le dépôt vérifie la forme de la réponse (`isRecipeDto`) ; mal formée → `console.error` (adresse + réponse) et rejet `AppError { status: 500, code: 'malformed_answer' }` → l'écran montre « Impossible d'ouvrir la recette. » avec « Réessayer ». Les erreurs de transport ne sont pas journalisées (inchangé).
- e2e `journey.spec.ts` : le glissement passe par des événements `pointerType: 'touch'` (le glissement souris est maintenant vérifié sans effet) ; « Retour après Terminer revient à l'étape 3 » (ancien AC-6 de kitchen/T01) devient « Retour revient à la fiche » (AC-2) ; horloge de la page (`page.clock`) avancée de 400 ms entre deux gestes du parcours, au lieu d'attendre.

assumption: les touches ← / → ne passent pas par la garde des 400 ms (la répétition du clavier maintenu est voulue ; la tâche parle d'appui et de glissement).
assumption: une réponse mal formée est une faute du serveur (500, code `malformed_answer`), pas « pas de réponse » (0) ; le message visible du mode cuisine est le même pour toute erreur ≠ 404.
assumption: les liens « Retour à mes recettes » des états d'ouverture du mode cuisine remplacent aussi l'entrée (on quitte le mode cuisine par eux) ; la page nutrition garde le comportement d'avant (défaut `false`).
assumption: la garde est au front montant, sur `Date.now()` (le premier appui agit tout de suite).
loaded during the work: `frontend/libs/ui-wrapper/link.ts` et `testing/index.ts` — l'entrée `replaceUrl` ; `recipes.mapper.ts` — le précédent de `toAppError`.
Follow-up : C-22, C-24, C-25, C-26 à marquer à la clôture (DoD) — non touchés dans le registre par moi. C-23, C-27, C-29 laissés (C-27 touche trois zones, C-29 un renommage).

Backlog picked up: C-28 fixed — `frontend/src/app/kitchen/cook/cook-view.ts` (`focusIngredients()` et `#ingredientsButton` retirés, `SWIPE_MIN_PX` / `NavigationKey` non exportés), `docs/code-ledger/kitchen.md`.

## Self-check
- Avant la 1re modification : `npm --prefix frontend test -- --include='src/app/kitchen/**'` → 40/40 ; `core/opening` → 8/8.
- `npm --prefix frontend test` → 33 fichiers, 332 tests, tous verts. `npm --prefix frontend run lint` → « All files pass linting ». `npm --prefix frontend run build` → OK. `node tools/areas-check.mjs` → OK, 0 import excusé.
- e2e (config locale port 4310, API simulée) : `e2e/kitchen` 11/11, suite complète 35/35.
- Tests mordent : garde, `pointerType`, `replaceUrl` retirés un à un → 5 specs rouges ; garde retirée → l'e2e double appui rouge (« Étape 3 sur 3 » reçu).
- AC-1 : `cook-container.spec.ts` « a double tap on Next… » / « a double tap on Previous, or a swipe right after a tap… » (Date simulée : 399 ms ignoré, 400 ms accepté ; Terminer ignoré juste après l'arrivée à la dernière étape) ; e2e `dblclick` sur Suivant → une étape, puis +400 ms → la suivante. Vu dans l'app (sonde, 360) : deux clics à 30 ms depuis l'étape 1 → « Étape 2 sur 3 ».
- AC-2 : specs « "Finish" takes the place… » et « "Quit" too, and the links that leave a failed opening » (`Location.back()` → /recipes/7) ; e2e : Terminer puis Retour → la fiche ; Quitter (ouvert à froid) puis Retour → plus dans /cook/.
- AC-3 : `cook.css` `pan-y pinch-zoom` ; e2e `toHaveCSS('touch-action', 'pan-y pinch-zoom')` ; spec : un second doigt annule le glissement, le glissement au toucher change toujours d'étape.
- AC-4 : spec « a mouse drag selects text and never swipes; a finger and a pen do… » ; e2e : glissement souris réel (`page.mouse`) et `pointerType: 'mouse'` sans effet, `touch` change d'étape.
- AC-5 : `cooking.repository.spec.ts` — 6 réponses mal formées → `console.error` une fois avec la réponse, rejet `{ status: 500, code: 'malformed_answer' }` ; 502 de transport non journalisé. Écran : 500 → « Impossible d'ouvrir la recette. » + Réessayer (spec existante « unreachable or 500 »).
- Voisins : parcours e2e cuisine (ingrédients, portions, panneau, touches, rechargement, verrou d'écran, introuvable/erreur/Réessayer) verts après ; nutrition et recettes (35/35) inchangés. Avant : suite kitchen verte au départ.
- Sonde UI (backend local :8310 + ng serve :4310, arrêtés ensuite) : `/cook/1?step=1` à 360, 390, 1280 → 0 High, 0 Medium, 0 Low, pas de débordement, focus sur le h1, 0 erreur de page ; écran ingrédients 360 → idem ; après double appui 360 → idem. Pas de `--scale` (pas d'échelle trouvée dans docs/ui-canon.md). Pas de formulaire.
- Plan écrit dans notes.md avant la première modification du code produit : oui.
- Prettier : les 8 fichiers touchés étaient déjà « non conformes » à `npx prettier --check` avant ma modification (base 3a4cc4d) ; non reformatés (pas de refactor de passage).
