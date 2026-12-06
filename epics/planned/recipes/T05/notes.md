# Task notes: recipes/T05

## Orient
- Locations: voir le registre `docs/code-ledger/` de la zone (lignes et vérifications) et les idées citées dans Goal.

## Plan
Approche, un AC à la fois (tests de la zone lancés avant la première modification : back `recipes/**`, front `src/app/recipes/**`).

- AC-1 (back) : migration SQL `V6__recipes_creation_key.sql` (`recipe.creation_key UUID UNIQUE NULL`) ; `RecipeEntity.creationKey` ; `RecipeService.create(input, key)` renvoie la recette déjà créée pour une clé vue (`RecipeRepository.findByCreationKey`) ; course de deux POST même clé → l'unicité casse le second, le contrôleur relit par la clé. En-tête `Idempotency-Key` lu par `RecipeController.create` ; pas un UUID → 400 `format` sur `Idempotency-Key`. Absent → comme avant.
- AC-1 (front) : `RecipesRepository.create(input, key)` envoie l'en-tête ; clé tirée par `newCreationKey()` (data/, `crypto.getRandomValues` : marche aussi hors contexte sécurisé, téléphone sur le réseau local). La façade garde `{key, input}` tant que l'issue d'une création est inconnue (pas de réponse, 5xx, réponse illisible) : la même saisie renvoyée (« Enregistrer » de nouveau = « Réessayer ») reprend la même clé ; une saisie changée, une réponse 4xx, un succès ou `reset`/`select` → nouvelle clé.
- AC-2 : `FormRecipe` garde, pour chaque erreur affichée, la valeur du champ au moment de l'erreur ; un `effect` retire l'erreur dès que la valeur change (les autres restent).
- AC-3 : `DetailContainer.addPhoto` : un changement de photos en cours → message (`detail.photos.busy`, ui-message dans `PhotosView`, nouvelle entrée `busyNotice`), la photo n'écrase pas `lastPicked`.
- AC-4 : `NewContainer` : pendant un enregistrement, quitter attend sa fin (`hasChanges` vrai, `confirmExit` attend la promesse) — enregistré → la recette s'ouvre (pas de recette fantôme), échoué → la question habituelle. « Annuler » du formulaire indisponible (`disabled`) pendant un envoi.
- AC-5 : `RecipeValidator` refuse (too_long sur `tags[i]`) une étiquette dont le pliage dépasse `TagEntity.FOLD_KEY_LENGTH` (60, = colonne) ; `RecipeReadingCleaner` coupe une telle étiquette lue. C-8 : V2/V3 écrivent leurs longueurs en littéraux figés (500, 20, 30, 60, 13000, `'OTHER'`).
- AC-6 : `OriginFilter` (common/service, filtre servlet) : POST/PUT/PATCH/DELETE sur `/api/**` avec un en-tête `Origin` qui n'est pas l'origine de la requête (schéma+hôte+port de `Host`) → 403 `forbidden_origin` (ErrorBody écrit par le filtre, texte de `messages.properties`). Sans `Origin` (curl, tests) → accepté. Le proxy de dev garde `Host` (`changeOrigin: false`), donc l'app passe.
- AC-7 : `InputText.isText` (common) ; `RecipeValidator` : nom et unité avec caractère de contrôle → `format` ; le lecteur de photo retire ces caractères ; le front les refuse aussi (`validateInput`) avec son texte (`errors.text.format`).
- AC-8 : `RecipesRepository.wait` : `timeout(REQUEST_TIMEOUT_MS = 30 000)` sauf la lecture (ses propres délais) → statut 0.
- AC-9 : le mapper passe dans le `try` de `wait` (toute réponse mal formée → `AppError` statut 0) ; la façade convertit toute erreur qui n'est pas une `AppError` (ex. `prepare` qui lève) avant de l'écrire.
- AC-10 : `FORM_FIELD_PATTERN` accepte `category`, `tags`, `tags[n]`.
- Contrat `docs/api-recipes.md` : `Idempotency-Key`, 403 d'origine, `format` sur nom/unité, pliage d'étiquette. e2e : simulation suit la clé ; e2e réponse perdue + annuler pendant l'enregistrement.

Lieux concernés (usages) :
- `RecipeService.create` — 1 appelant (`RecipeController.create`) : change.
- `RecipesRepository.create` — 1 appelant (façade `save`) : change ; specs façade (`repository.create` x3) : adaptées.
- `errorsOfFields`/`FORM_FIELD_PATTERN` — new + edit : changent tous deux par la fonction (rien dans les conteneurs).
- `wait()` du repository — 10 méthodes : toutes passent par `wait`, `readPhoto` garde son délai.
- `RecipeEntity.TAG_LENGTH`, `CATEGORY_LENGTH`, `TitleSortKey.MAX_LENGTH`, `SearchText.MAX_LENGTH` dans les migrations V2/V3 : figés (littéraux) ; les entités gardent leurs constantes.
- `NutritionValidator.isText` : no change — zone nutrition (nutrition/T04 en parallèle) ; copie notée en suite.
- Écritures `/api/**` des autres zones (nutrition, kitchen) : couvertes par le filtre commun, sans changement de leur code.

## Code handoff
read: `task.md`, `notes.md`, `forge/packs/core/personas/code.md`, `docs/code-ledger/recipes.md` (C-8 à C-21), `docs/api-recipes.md`, `forge/packs/java/rules/architecture.md`, `forge/packs/java/rules/coding-standard.md`, `forge/packs/angular/rules/architecture.md`, `forge/packs/angular/rules/coding-standard.md`, `backlog.mjs show photos/T02` et `show recipes/T04`, `frontend/public/i18n/fr.json`, C-30 de `docs/code-ledger/nutrition.md` · not read: le reste de `docs/code-ledger/nutrition.md` — exclu par § Load ; `docs/lessons.md` — n'existe pas.

exposes: en-tête HTTP `Idempotency-Key` sur `POST /api/recipes` (§ Shared shapes, documenté) ; `InputText.isText` / `InputText.withoutControls` (common) ; code d'erreur `forbidden_origin` (403, `ErrorKind.FORBIDDEN`) pour toute écriture `/api/**` d'une autre origine ; `RecipesRepository.creationKey()` ; `REQUEST_TIMEOUT_MS` (30 s) du modèle recettes.

Ce qui a changé :
- Back : migration `V6__recipes_creation_key.sql` (`recipe.creation_key UUID`, unique) ; `RecipeService.create(input, key)` + `created(key)` ; le contrôleur lit `Idempotency-Key` et, sur la course de deux POST même clé (contrainte unique), relit la recette créée. `OriginCheck` (intercepteur `/api/**`, `CorsUtils.isCorsRequest`) → `ForbiddenOriginException` → 403 via `ErrorHandler`. `RecipeValidator` : `format` sur nom/unité avec caractère de contrôle, `too_long` sur `tags[i]` quand le pliage dépasse `TagEntity.FOLD_KEY_LENGTH` (60) ; `RecipeReadingCleaner` retire ces caractères et raccourcit une telle étiquette (le brouillon lu reste dans les limites). C-8 : V2/V3 écrivent leurs longueurs en littéraux figés.
- Front : façade — clé d'idempotence gardée tant que l'issue d'une création est inconnue (statut 0 ou ≥ 500) et que la même saisie est renvoyée ; `asAppError` dans tous les `catch` ; `prepare` qui lève → photo `unreadable`. Repository — `timeout` 30 s sur tout (lecture : ses délais), mapper dans le `try`. `FormRecipe` — une erreur disparaît dès que son champ change (effect), « Annuler » indisponible pendant un envoi. `NewContainer` — quitter pendant un enregistrement attend sa fin : enregistré → la fiche s'ouvre (nouvelle entrée d'historique si l'on est parti par « retour »), échoué → la question habituelle. `DetailContainer`/`PhotosView` — photo choisie pendant un autre changement : message `detail.photos.busy`, `lastPicked` inchangé. `errorsOfFields` accepte `category`, `tags`, `tags[n]`. `validateInput` refuse aussi les caractères de contrôle (texte `errors.text.format`).
- Contrat `docs/api-recipes.md` : origine des écritures, attente 30 s, clé de création, `forbidden_origin`, pliage d'étiquette, caractères de contrôle, brouillon lu. e2e : simulation qui suit la clé (`creation.answersToLose`), deux parcours ajoutés.

assumption: AC-1 — la clé n'est reprise que pour la même saisie (comme « la même photo » de photos/T02) : une saisie modifiée après une réponse perdue part avec une nouvelle clé (risque de doublon visible plutôt qu'une modification perdue en silence). Rejouer une clé connue répond 201 + la recette telle qu'elle est, quel que soit le corps.
assumption: AC-4 — voie « la sortie attend la fin et ouvre la recette » ; « Annuler » est en plus indisponible pendant l'envoi (Nouvelle et Modifier, le formulaire est partagé).
assumption: AC-6 — sans en-tête `Origin` (curl, tests), la requête passe ; les lectures ne sont pas contrôlées. Le filtre est commun : il couvre aussi nutrition et cuisine.
assumption: AC-5 — l'erreur est `too_long` sur `tags[i]` ; le front affiche le texte existant « 30 caractères au plus par étiquette » (imprécis pour 30 syllabes hangul, cas rare).
assumption: AC-9 — une réponse 200 mal formée devient « pas de réponse » (statut 0), comme la lecture de photo le faisait déjà : « Réessayer » reste offert et une création reste rejouable avec sa clé.

Suites (non faites) :
- `NutritionValidator.isText` est maintenant une copie de `InputText.isText` : la faire déléguer quand nutrition/T04 aura atterri (zone nutrition, en parallèle).
- `docs/api-nutrition.md` ne mentionne pas le 403 d'origine (commun) : à ajouter par une tâche nutrition.
- Modifier : quitter pendant un enregistrement (bouton retour) demande encore « Quitter sans enregistrer ? » alors que le PUT aboutira (pas de recette fantôme, mais message trompeur) — même traitement que Nouvelle possible (C-20 : flux copiés).
- Le message `detail.photos.busy` reste jusqu'au prochain choix de photo.

Backlog picked up: none — tâche `governed` (C-8 traité parce que AC-5 l'exige ; C-9, C-10, C-16, C-17, C-18 et C-30 sont les AC eux-mêmes, à marquer à la clôture).

## Self-check
- Plan écrit dans notes.md avant la première modification de code produit : oui. Tests de la zone lancés avant : back `recipes/**` vert, front `src/app/recipes/**` 13 fichiers / 213 tests verts.
- `mvn -f backend/pom.xml verify` (JDK 25) : vert, 343 tests, 0 échec (bornes `ZoneBordersTest`/`LayerBordersTest` comprises).
- `npm --prefix frontend test` : 34 fichiers, 346 tests verts. `npm --prefix frontend run lint` : vert. `npm --prefix frontend run build` : vert, initial 330 kB (86,7 kB transférés). `node tools/areas-check.mjs` : OK, 0 import entre zones.
- e2e (config locale port 4330, API simulée) : 36/36 verts (recettes, cuisine, nutrition). Config locale supprimée, serveur arrêté.
- Les nouveaux tests mordent : effect AC-2 retiré → 2 échecs ; `timeout` retiré → 4 échecs.
- AC-1 : `RecipeCreationKeyApiTest` (deux POST même clé → une recette, même id, `Location` ; clé en majuscules ; 400 ne consomme pas la clé ; clé non UUID → 400 `format` sur `Idempotency-Key`) ; course même clé → `RecipeUnexpectedErrorTest.theSameKeyTwiceAtOnceAnswersTheFirstRecipe` (201) ; specs façade « Idempotency-Key » (même clé après 0/500/504, nouvelle après 4xx, saisie changée, reset) et repository (en-tête envoyé, UUID v4) ; e2e « a lost answer, then Save again: one recipe, and its card opens ».
- AC-2 : spec `new-container` « a field error goes as soon as that field is changed » (titre, nom de ligne, liste d'étapes ; les autres restent) + erreur serveur sur les étiquettes qui part quand l'étiquette est retirée.
- AC-3 : spec `photos.spec` « a picture chosen while another send runs is not sent, and the card says so » (message `status`, « Réessayer » renvoie la première photo).
- AC-4 : specs `new-container` (retour pendant l'envoi : pas de question, la fiche 12 s'ouvre ; échec → « Quitter sans enregistrer ? » ; « Annuler » `aria-disabled` pendant l'envoi) ; e2e « back while a creation runs… » (une recette, fiche ouverte, puis retour → la liste).
- AC-5 : `RecipeInvalidInputTest.aTagFoldedLongerThanItsColumnIs400OnItNever500` (30 × « 각 » → 400 `too_long` sur `tags[1]`, 20 syllabes → 201) ; lecteur : `RecipeReadingCleanerTest` (étiquette raccourcie à 20) ; C-8 : `grep TAG_LENGTH|MAX_LENGTH` dans `data/migration` → plus aucune constante vivante (littéraux 500/20/30/60/13 000/'OTHER'), tests de migration verts.
- AC-6 : `ApiOriginTest` (POST/PUT/DELETE/photo avec `Origin` étranger, `null`, autre port ou schéma → 403 `forbidden_origin`, rien d'écrit ; même origine, sans `Origin`, proxy de dev `localhost:4200` → passent ; GET non contrôlé). e2e verts (API simulée : le proxy réel n'a pas été exercé avec le back — `changeOrigin: false` garde `Host`).
- AC-7 : `RecipeInvalidInputTest.aNameOrAUnitWithAControlCharacterIsRefused` (BEL, NUL, DEL, demi-surrogate → 400 `format`, message « contient un caractère invalide ») et tabulation/espace insécable acceptés ; `InputTextTest` ; front : `isText` spec + spec `new-container` (refus avant envoi, texte `errors.text.format`).
- AC-8 : spec repository (fake timers) : sans réponse à 30 s → `{status: 0}` et requête annulée ; la lecture garde ses 150 s.
- AC-9 : spec repository (200 mal formé → AppError statut 0, jamais TypeError) ; specs façade (erreur non-AppError à l'enregistrement → statut 0 ; `prepare` qui lève → `unreadable` ; `selectCover` TypeError → `network`, la fiche ne casse pas).
- AC-10 : `server-errors.spec.ts` (`tags`, `tags[3]`, `category` gardés ; `version`, `Idempotency-Key`, `category[0].name` écartés) + spec `new-container` (erreurs serveur `tags[1]` et `category` sous leur champ, pas de message de barre).
- Voisins : parcours e2e recettes (création, modification, suppression, photos, import photo, recherche) verts avant (base, idem) et après ; import photo (`locked`, `frozen`) : 20 specs `new-container` import + 7 e2e import verts.
- Sonde UI `/recipes/new` à 360, 390, 1280, chargé et après un enregistrement refusé (nom/unité avec caractère de contrôle) : 0 High, 0 Medium, 1 Low (`cramped-chevron` du select, préexistant, idée `bug-chevron-du-select-categorie…`), aucun débordement, 0 erreur de page. Texte `errors.text.format` raccourci après capture (5 lignes sous l'unité à 360 px). Écran fiche (message photo occupé) non sondé : pas de back en local, état couvert par la spec.

### Mend
Agent frais (l'auteur n'est plus là) : lu `code-fix-round.md`, `code.md`, `task.md`, `notes.md`, `review.md` § End review, les règles java/angular (architecture, coding-standard). Constats traités : R2, R4, R5, R6, R7, R9, R10, R11, R12, R13, R14 (pas R1, R3, R8, R15, R16, R17 : liste du propriétaire / hors mend).

**Plan** — un constat à la fois, le plus petit changement : back (R7, R11, R10, R9, R14) puis front (R5, R6, R2, R4, R12, R13), specs de chaque endroit touché.

**Code handoff**
- R2 : reproduit. Retour du navigateur *dans l'app* (arrivé par un lien) attendait déjà l'enregistrement (e2e existant vert). Le cas qui « quitte aussitôt » : `/recipes/new` ouvert par un chargement de page (adresse tapée, rechargement) — le retour change de document, aucune garde de route ne peut attendre ; le navigateur pose alors sa propre question (`beforeunload` du formulaire, déjà là) : Playwright sans écouteur de dialogue l'accepte en silence, d'où le « quitte aussitôt » du testeur. Nouveau e2e : la question du navigateur est posée, « Rester » → la recette s'ouvre. Issue inconnue (statut 0, délai, ≥ 500, réponse illisible) : « Quitter » / retour disent maintenant « Quitter ? — L'enregistrement n'a pas pu être confirmé : la recette a peut-être déjà été enregistrée. Vérifiez la liste avant de la saisir de nouveau. » (`form.exit.maybeSaved.*`) ; `FormRecipe.confirmExit(maybeSaved)`, décidé par `saveOutcomeUnknown` (modèle, partagé avec la façade : plus de copie dans la façade). Limite : sur un retour qui change de document, le texte du navigateur ne peut pas être choisi.
- R4 : `busyNotice = pickIgnored && changement en cours` : le message part dès la fin du changement qui gênait (ou un nouveau changement, ou « Réessayer » de la fiche). Aspect `warning` : nouvelle variante de `ui-message` (wrapper + jetons `--colour-warning` #8a4b00 / `--colour-warning-background` #fdf1de, contrastes 6,8:1 et 15:1), icône « ! ».
- R5 : `errors.text.format` → « Caractère spécial non autorisé : retapez le texte. »
- R6 : une erreur serveur `tags[n]` garde son index (`toDisplayedLines` ne le réécrit plus, `fieldKey` le montre sous les étiquettes) ; `too_long` sur `tags[n]` → `errors.tags.entry_too_long` « Étiquette trop longue : raccourcissez-la. » (le front vérifie déjà les 30 caractères, c'est donc le pliage). Les autres codes de `tags[n]` gardent les textes `errors.tags.*`.
- R7 : `InputText.isText`/`withoutControls` : seuls tabulation, CR, LF parmi les caractères de contrôle (U+001C–U+001F, VT, FF refusés) ; espace insécable accepté. Même règle dans `isText` du front (miroir), `docs/api-recipes.md` (deux phrases) à jour.
- R9 : la course de la clé est dans `RecipeService.create` (non `@Transactional`, écriture dans un `TransactionTemplate` comme `NutritionService.choose`, relecture `created(key)` en lecture seule) ; `RecipeController.create` n'attrape plus rien ; `created(String)` public retiré.
- R10 : décidé autrement que la consigne, voir *disputed*. La limite est déclarée une fois dans `recipes/api/RecipeInput.TAG_FOLDED_MAX` (60) ; `RecipeValidator` et `TagEntity` y renvoient ; plus d'import business → data pour elle.
- R11 : `ForbiddenOriginException` dans `common/service` (package-private, `RuntimeException`), traitée par `ErrorHandler.forbiddenOrigin` → 403 `forbidden_origin` (mêmes clés de texte) ; `CommonErrorCode.FORBIDDEN_ORIGIN` et `ErrorKind.FORBIDDEN` retirés.
- R12 : `errors` est un `computed` sur `found` (les erreurs trouvées) filtrées par la valeur actuelle de chaque champ ; l'effect est retiré. Seule différence : un champ remis exactement à la valeur fautive remontre son erreur (la valeur est encore fausse).
- R13 : `malformedAnswer(request, answer)` + `MALFORMED_ANSWER` dans `libs/shared-state/core/app-error.ts` (console.error une fois, AppError 500 `malformed_answer`). Recettes : `wait` sépare transport (→ `toAppError`) et lecture (→ `malformedAnswer`) ; la façade garde la clé de création pour ≥ 500 (spec). Cuisine : `malformedAnswer`/`MALFORMED_ANSWER` locaux retirés, `isRecipeDto` gardé, seule la ligne du rejet change. Nutrition : seul le corps de `send` change (pas les appels ; libellé générique « An answer of the nutrition API » pour ne pas toucher d'autres lignes).
- R14 : `ApiOriginTest` dans `backend/src/test/java/app/maevidoo/common/service/` ; sans import de zone (`ZoneBordersTest` vérifie aussi les tests : corps de recette et PNG écrits dans le test) ; + `PUT /api/nutrition/choices` d'une origine étrangère → 403, rien d'écrit.

disputed: R10 — la consigne « déclarée dans business, `TagEntity` y renvoie » est impossible ici : `LayerBordersTest.dataUsesOnlyApi` interdit data → business (et business → data est la flèche normale du projet : `RecipeService` importe `RecipeEntity`). Construit : une seule déclaration dans `api` (lisible par les deux), aucun import business → data pour cette limite. Annuler : remettre la constante dans `TagEntity`.
exposes (changés) : `malformedAnswer`, `MALFORMED_ANSWER` (`@app/shared-state/core`) ; `MessageVariant` gagne `warning` ; `saveOutcomeUnknown`, `TAG_ENTRY` (index recettes) ; `RecipeInput.TAG_FOLDED_MAX` ; `TagEntity.FOLD_KEY_LENGTH`, `RecipeService.created(String)`, `CommonErrorCode.FORBIDDEN_ORIGIN`, `ErrorKind.FORBIDDEN` retirés.

**Self-check**
- `mvn -f backend/pom.xml verify` (JDK 25) : vert, 355 tests, 0 échec (dont `ApiOriginTest` 9, `InputTextTest` 5, `RecipeUnexpectedErrorTest.theSameKeyTwiceAtOnceAnswersTheFirstRecipe`, `LayerBordersTest`, `ZoneBordersTest`, `MessagesTest`).
- `npm --prefix frontend test` : 35 fichiers, 365 tests verts. Lint vert. Build vert. `node tools/areas-check.mjs` : OK, 0 import entre zones.
- e2e (config locale port 4330, supprimée ensuite, serveurs arrêtés) : 39/39 verts, dont le nouveau « opened by its address, back while a creation runs » et « a lost answer » qui vérifie le texte `maybeSaved`.
- Reproductions du relecteur, maintenant passantes : R2 (retour d'un `/recipes/new` chargé seul : question du navigateur, puis la recette s'ouvre ; issue inconnue → texte « peut-être déjà enregistrée », specs ×3) ; R4 (spec `photos.spec` : le message part à la fin de l'envoi, variante `warning` ; capture e2e `*-mend-photo-busy-after.png`) ; R6 (spec `new-container` : `tags[1]` `too_long` → « Étiquette trop longue », sans « 30 ») ; R7 (`InputTextTest`, spec `isText`).
- Les tests mordent : `busyNotice` remplacé par `pickIgnored` → spec photos rouge ; la règle `tags[n]` retirée → spec new-container rouge.
- Captures (`evidence/qa/`, 360/390/1280) : `*-mend-exit-maybe-saved.png`, `*-mend-photo-busy.png`, `*-mend-photo-busy-after.png` — dialogue lisible à 360, message d'avertissement ambre distinct de la progression verte. Sonde UI non relancée (pas d'état simulable par l'outil) : états vérifiés par captures.
