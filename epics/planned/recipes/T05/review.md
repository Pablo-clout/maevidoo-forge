# Review — recipes/T05

## End review
Package : `evidence/review-run.diff` (3a4cc4d..643e8a3, lots recipes/T05 + nutrition/T04 + kitchen/T02). Relecteurs : light tester, adversaire, ensemble, flow, UI (qa-ux), sécurité, correctness, architecture. Verdict : aucun bloquant.

- R1 Medium (sécurité, adversaire) — `common/service/OriginCheck.java:39` : DNS rebinding — `Host: evil.test:8080` + `Origin: http://evil.test:8080` passe (201, puis DELETE 204). Correctif proposé : liste blanche de `Host`. → for: human (change le modèle de menace, risque de casser l'accès depuis le téléphone sur le réseau local).
- R2 Medium (light tester, adversaire) — `new/new-container.ts` : Retour du navigateur pendant l'enregistrement quitte aussitôt, la réponse est jetée et la recette existe sans le dire ; après un délai dépassé (30 s, issue inconnue), « Quitter » pose la question habituelle sans dire que la recette a peut-être été enregistrée. Contredit AC-4.
- R3 Low (adversaire, correctness, flow) — `recipes.facade.impl.ts:216` : réponse perdue puis texte corrigé → nouvelle clé, deuxième recette sans le dire. → for: human (garder la clé = la correction perdue en silence ; nouvelle clé = doublon).
- R4 Medium (UI, correctness, flow, light tester) — `detail/detail-container.ts:166` : le message `detail.photos.busy` reste après la fin de l'envoi (« en cours » faux, à côté de « Photo ajoutée ») ; même aspect `info` que la progression.
- R5 Low (UI) — `fr.json` : « Caractère invisible refusé » alors que Chromium dessine le caractère.
- R6 Low (correctness) — `form/messages.ts:64` : `tags[n]` `too_long` d'un mot hangul de 30 caractères affiche « 30 caractères au plus » (faux pour la personne).
- R7 Low (sécurité) — `common/business/InputText.java:52` : U+001C–U+001F passent (`isWhitespace`).
- R8 Low (sécurité, adversaire) — caractères de contrôle encore acceptés dans titre, étapes, étiquettes. → for: human (hors AC-7).
- R9 Medium (architecture) — `RecipeController.java:~79` : la course de la clé (DataIntegrityViolationException) est réglée dans le contrôleur, à mettre dans le service.
- R10 Low (architecture) — `RecipeValidator` importe `data.TagEntity` pour `FOLD_KEY_LENGTH` (flèche vers data).
- R11 Low (architecture) — `ForbiddenOriginException` / `ErrorKind.FORBIDDEN` dans `common/business` : souci web, à mettre côté service.
- R12 Low (architecture) — `form-recipe.ts:~178` : effect qui réécrit `errors` ; un computed suffit.
- R13 Medium (ensemble, architecture ; seam avec kitchen/T02) — réponse 200 mal formée : recettes = statut 0 silencieux, cuisine = 500 `malformed_answer` journalisé, nutrition = comme recettes. Une seule règle dans `libs/shared-state/core`.
- R14 Medium (ensemble ; seam avec nutrition/T04) — `ApiOriginTest` est dans recipes et n'essaie que /api/recipes ; à déplacer dans `common/service` avec une écriture nutrition.
- R15 Medium (architecture) — Meta : `areas: [recipes]` alors que la tâche change du code partagé (`common/`, OriginCheck sur tout /api).
- R16 Low (ensemble, architecture) — délai de 30 s seulement dans recipes. → suite, for: human.
- R17 Low (ensemble) — origine jamais essayée à travers le vrai proxy de dev : le flow tester a fait POST /api/recipes à travers :4200 → 403 attendu sur une origine étrangère ; les écritures normales de l'app à travers le proxy ont réussi (light tester, flow, UI ont créé des recettes). Vérifié.
- Hors tâche (UI, Low) : « Enregistrement… » se coupe en deux lignes à 360 px, la barre grandit (existait avant).

## Mend
Un tour, agent frais (l'auteur n'était plus joignable), commit b00309f.
- R2 corrigé : Retour dans l'app attend l'enregistrement ; issue inconnue → « la recette a peut-être déjà été enregistrée, vérifiez la liste ». Limite : sur une page ouverte directement, Retour quitte le document et seule la question du navigateur peut apparaître.
- R4 corrigé (message effacé à la fin du changement, variante `warning`) ; R5, R6, R7, R9, R11, R12, R13 (règle unique `malformedAnswer` dans libs/shared-state/core, 500 `malformed_answer` journalisé, pour recettes, cuisine et nutrition), R14 corrigés.
- R10 disputé : `LayerBordersTest` interdit data → business ; la limite est déclarée une fois dans api (`RecipeInput.TAG_FOLDED_MAX`). Pour le propriétaire.
- R15 : zones partagées déclarées par main dans Meta.
- Pour le propriétaire (non corrigés) : R1 (liste blanche de Host contre le DNS rebinding), R3 (réponse perdue puis texte corrigé → doublon), R8 (caractères de contrôle dans titre/étapes/étiquettes), R16 (délai de 30 s pour toute l'app).
- Contrôles après les reprises : backend verify vert, front 376 tests, lint, build, areas-check verts ; e2e 41/42 puis le test « searching with a pause… » vert 3 fois sur 3 seul (instable sous charge, à surveiller).
