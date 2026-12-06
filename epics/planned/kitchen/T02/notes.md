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

### Mend
Plan (agent frais, l'auteur n'est plus là ; écrit avant la première modification) :
- K1 — le conteneur du mode cuisine retient, à son ouverture, d'où la personne arrive (`router.currentNavigation().previousNavigation`). Ouvert depuis la fiche de cette recette → « Quitter », « Terminer » et le lien « Quitter » des états d'ouverture reviennent en arrière dans l'historique (`Location.back()`) : l'entrée du mode cuisine n'est plus devant, la fiche n'est pas doublée. Ouvert autrement (adresse tapée, rechargement, autre page) → on garde la navigation `replaceUrl`. « Retour à mes recettes » (états d'ouverture) ne double rien (liste ≠ fiche) : inchangé.
  - `libs/ui-wrapper/link.ts` : entrée `historyBack` (défaut false) — un clic simple revient d'une entrée dans l'historique ; le lien garde son `href` (nouvel onglet, lecteur d'écran).
  - `cook-view.ts` : entrée `leaveByBack` → « Quitter » `[historyBack]`.
  - `core/opening/opening-states.ts` : entrée `backInHistory` → lien du haut `[historyBack]`.
  - `cook-container.ts` : calcule `leaveByBack`, le passe aux deux ; `finish()` → `Location.back()` ou navigation.
  - specs : `cook-container.spec.ts` (liste → fiche → cuisine → Quitter/Terminer/état d'erreur → un Retour = /recipes ; ouvert à froid → navigation), `ui-wrapper.spec.ts` (replaceUrl et historyBack), e2e `journey.spec.ts` (un Retour = /recipes).
- K4 — test du wrapper pour `replaceUrl` (et `historyBack`). La vitrine des wrappers n'existe pas dans le projet (idée `epics/ideas/page-vitrine-des-wrappers-…md`) : les deux entrées y sont ajoutées à la liste de ce qu'elle devra montrer, pas de page créée (nouvelle fonction).
- Usages : `ui-link` 22 emplois, `app-opening-states` 2 (cuisine change, nutrition no change — défaut false).

Code handoff (mend) :
read: `forge/packs/core/personas/code-fix-round.md`, `code.md`, `task.md`, `notes.md`, `review.md` § End review, `forge/packs/angular/rules/architecture.md`, `coding-standard.md` · not read: `docs/code-ledger/kitchen.md` et `backlog.mjs` — la mend ne touche que l'historique de sortie (pas de registre sur une mend).
exposes (nouveaux, aucun renommé) :
- `UiLink.historyBack` (défaut false) — la cible est la page juste avant dans l'historique : un clic simple fait `Location.back()` ; l'ancre garde son `href` (Ctrl/Maj/Cmd-clic, clic milieu : adresse normale).
- `OpeningStates.backInHistory` (défaut false) — le lien du haut (retour à la fiche) passe en `historyBack`.
- `CookView.leaveByBack` (défaut false) — « Quitter » passe en `historyBack`.
- K1 : `CookContainer` lit à sa création `router.currentNavigation().previousNavigation.finalUrl` ; si c'est la fiche de cette recette (`/recipes/<id>`, sans la requête), `leaveByBack` est vrai : « Terminer » fait `Location.back()`, « Quitter » et le « Quitter » des états d'ouverture aussi. Sinon (adresse tapée, rechargement, arrivé d'une autre page, ou passé de /cook/7 à /cook/8) : navigation `replaceUrl` comme avant. Les changements d'étape et de portions remplacent l'entrée, donc la fiche reste juste avant. « Retour à mes recettes » des états d'ouverture : inchangé (ne double rien).
- K4 : `ui-wrapper.spec.ts` « ui-link and the history » — défaut (empile), `replaceUrl` (remplace), `historyBack` (recule d'une entrée, garde l'adresse, Ctrl-clic non intercepté). La vitrine des wrappers n'existe pas dans le projet (grep « showcase / vitrine » : seulement l'idée `epics/ideas/page-vitrine-des-wrappers-…md`) : les deux entrées y sont ajoutées ; pas de page créée (ce serait une nouvelle fonction).
- `screens.testing.ts` : route `/recipes` (liste factice) et `router.setUpLocationChangeListener()` — sans lui le routeur du harnais ne suit pas `Location.back()` ; les anciennes specs AC-2 ne vérifiaient donc que `Location.path()`.
decided for you: après un rechargement dans le mode cuisine, la provenance est perdue → « Terminer »/« Quitter » remplacent l'entrée (la fiche est alors deux fois dans l'historique, comme avant la mend ; Retour ne rouvre jamais le mode cuisine). Le brief le demande ainsi. (undo / plus loin : garder la provenance dans `history.state` à chaque navigation du mode cuisine.)
assumption: « opened from the card » = la navigation réussie précédente est la fiche de la même recette (clic sur « Cuisiner », ou Retour/Avant de navigateur qui y mène) — dans les deux cas l'entrée juste avant est la fiche.

Self-check (mend) :
- Avant : kitchen + core/opening + ui-wrapper → 54/54 verts.
- `npm --prefix frontend test` → 34 fichiers, 365 tests, verts. `npm --prefix frontend run lint` → « All files pass linting ». `npm --prefix frontend run build` → OK. `node tools/areas-check.mjs` → OK, 0 import excusé.
- e2e (config locale port 4310, supprimée ; serveur arrêté par Playwright, port libre vérifié) : `e2e/kitchen` 13/13 ; suite complète 40/40.
- K1 prouvé comme le relecteur l'a montré : e2e « kitchen/T02 K1: list → card → cook → "finish"/"quit" → one Back → the list » — `/recipes` puis `/recipes/1`, Cuisiner, trois Suivant, Terminer (ou Quitter) → `/recipes/1`, un `goBack()` → `/recipes`. Specs `cook-container.spec.ts` : Terminer, Quitter après changement d'étape, Quitter d'une ouverture en échec → un Retour = `/recipes` ; ouvert depuis la liste ou à froid → `replaceUrl`, Retour ne rouvre pas le mode cuisine.
- Les tests mordent : `leaveByBack` forcé à false → 3 specs rouges et les 2 e2e K1 rouges (URL restée `/recipes/1`) ; `[replaceUrl]` du wrapper forcé à false et `preventDefault` retiré → 2 specs wrapper rouges.
- AC-2 tient toujours : aucun chemin ne laisse l'entrée du mode cuisine devant la fiche (recul quand elle est juste avant, remplacement sinon) ; e2e « opened cold … Quit » et parcours rechargé : Retour ≠ /cook/.
- Sonde UI : non relancée — rien de visible ne change : l'ancre `historyBack` porte les mêmes classes (`link link--back`, vérifié dans la spec du wrapper) et les états atteignables par adresse sont ceux d'avant ; les e2e de mise en page cuisine (layout.spec.ts) restent verts.
- Plan de la mend écrit avant la première modification : oui.
- K2 non touché (autre agent) ; K3 par main.
