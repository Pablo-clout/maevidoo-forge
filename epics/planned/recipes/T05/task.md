# Task: Corriger les bugs de la zone recettes (fiche, formulaire, API)

## Meta
- status: in_progress
- type: bug
- ceremony: governed
- ceremony_reason: auto — ajoute une clé d'idempotence à la création (contrat HTTP public changé) et la stocke (migration)
- ceremony_override: none
- depends_on: []
- areas: [recipes, shared:backend-common, shared:frontend-core]
- product_class: standard
- orient: done
- brief_source: [epics/sweeps/code-2026-12-04.md, docs/code-ledger/recipes.md]

## Goal
Pablo (2026-12-06) : « ok, concentre toi sur la correction des bugs. Commence par me poser les questions ouvertes et ensuite travail de manière automatique », puis « ok » aux recommandations 7, 8, 9 (questions du fil). Bugs de la zone recettes : idées `decide-une-reponse-perdue-puis-reessayer-cree-la-recette-en`, `decide-les-erreurs-de-champ-restent-affichees-jusqu-au-proch`, `prevenir-quand-une-photo-choisie-pendant-un-envoi-est-ignore`, `bug-annuler-pendant-un-enregistrement-d-une-nouvelle-recette` ; registre `docs/code-ledger/recipes.md` C-9, C-10, C-16, C-17, C-18 ; `docs/code-ledger/nutrition.md` C-30 (côté recettes).

## Boundary / non-goals
- Pas de nouvelle fonction ; pas de changement de mise en page.
- C-11 (cache des photos) : choix déjà accepté par Pablo, hors tâche.

## Acceptance criteria

| Id | Behaviour | Evidence |
|----|-----------|----------|
| AC-1 | Créer une recette dont la réponse se perd, puis « Réessayer » : une seule recette existe, et l'écran ouvre celle-ci. Le front envoie une clé d'idempotence par tentative de création (la même clé pour « Réessayer ») ; le serveur, pour une clé déjà vue, renvoie la recette déjà créée au lieu d'en créer une autre. | test d'API (deux POST même clé → une recette, même id) + spec façade + e2e réponse perdue |
| AC-2 | Une erreur de champ affichée après « Enregistrer » disparaît dès que ce champ est modifié ; les autres erreurs restent. | spec formulaire |
| AC-3 | Choisir une photo pendant qu'un autre envoi de photo est en cours affiche un message (texte i18n en français) au lieu de l'ignorer en silence. | spec conteneur fiche |
| AC-4 | Nouvelle recette : « Annuler » pendant un enregistrement puis « Quitter » ne laisse pas une recette créée en silence — soit la sortie attend la fin de l'enregistrement et ouvre la recette, soit la recette créée est signalée ; jamais une recette fantôme sans le dire. | spec + e2e |
| AC-5 | Une étiquette de 30 caractères dont le pliage dépasse la colonne (ex. 30 syllabes hangul) donne une erreur de champ 400 (`tags[n]`), jamais un 500. Les valeurs de colonne des migrations V2/V3 ne sont pas élargies par une constante vivante (C-8). | test d'API |
| AC-6 | Les requêtes d'écriture (POST/PUT/DELETE, photos comprises) venant d'une autre origine que l'app sont refusées (403) ; l'app elle-même (même origine, proxy de dev) fonctionne. | test d'API avec en-tête `Origin` étranger → 403 ; e2e verts |
| AC-7 | Les noms d'ingrédient et d'unité avec caractère de contrôle sont refusés par l'API recettes (400, comme la nutrition), donc une recette enregistrée peut toujours être composée. | test d'API |
| AC-8 | Une requête HTTP du front qui ne répond pas après un délai (≈ 30 s) échoue comme une erreur réseau, ce qui débloque « Réessayer ». | spec (fake timers) |
| AC-9 | Une réponse 200 mal formée ne casse pas la fiche : elle devient une erreur affichable. | spec repository/façade |
| AC-10 | Les erreurs serveur sur `tags`, `tags[n]` et `category` s'affichent sur leur champ. | spec `server-errors` |

## Shared shapes
- En-tête HTTP `Idempotency-Key` (UUID) sur `POST /api/recipes` ; documenté dans `docs/api-recipes.md`.

## Touches
- alone: les écrans recettes corrigés ; aucune autre tâche n'en dépend.

## For the owner
- 

## Load
- `docs/code-ledger/recipes.md` — C-8 à C-21 (lignes et vérifications)
- `docs/api-recipes.md` — contrat à compléter (idempotence, 403 d'origine)
- `forge/packs/java/rules/architecture.md`, `forge/packs/java/rules/coding-standard.md`
- `forge/packs/angular/rules/architecture.md`, `forge/packs/angular/rules/coding-standard.md`
- `node forge/packs/core/tools/backlog.mjs show photos/T02` et `show recipes/T04` — décisions photos et formulaire verrouillé
- `frontend/public/i18n/fr.json` — textes
- left out: `docs/code-ledger/nutrition.md` (seul C-30 compte, cité ici)

## Visual (UI only)
- visual_fidelity: none
- viewports: [360, 390, 1280]

## DoD
- [ ] All AC ids above have evidence
- [ ] Contrat `docs/api-recipes.md` à jour ; registre : C-9, C-10, C-16, C-17, C-18 (recipes) et C-30 (nutrition) marqués à la clôture

## Gate
- [x] Human approved plan (Go) — gate: Go — Pablo : « ok » aux recommandations et « travaille de manière automatique » (2026-12-06 20:05–20:08 Paris)

## Notes
- assumption: la clé d'idempotence est gardée en base (nouvelle migration, colonne unique sur `recipe` ou petite table) — pas de nettoyage automatique pour l'instant.
- assumption: AC-4 — la voie la plus simple qui ne crée rien en silence (ex. « Quitter » indisponible pendant l'envoi, ou attendre puis ouvrir la recette).
