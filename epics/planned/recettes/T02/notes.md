# Task notes: recettes/T02

> **Agent working file.** Orient, Code and Debug append their section here — one writer at a time; each author of a team writes only the `notes.md` of its own task.
> Humans read `task.md`. This file is disposable: the close keeps one sentence and at most three decisions of it (`backlog.mjs close`), and deletes it.

## Orient
- Request (one line): Pablo, 2026-12-01 — « Recettes : créer, modifier, supprimer » (squelette Angular + Spring, carte des zones, zone recettes sur mobile).
- code_root: . — `backend/` (Spring) et `frontend/` (Angular) à créer
- Briefs / visual refs read: aucun brief ; `docs/vision.md` lu (statut confirmed 2026-11-27)
- Locations: dépôt sans code — AGENTS.md, README.md, docs/vision.md, epics/, forge/
- Already exists? / reuse candidates: rien ; outils Forge seulement (`forge/packs/visual-qa/tools/run-ui-probe.mjs` pour le probe)
- Existing flows on the screen or module touched: aucun
- Recommended location for new work: voir `task.md` § Shared shapes
- Environnement vérifié (2026-12-01, conteneur cloud) : Java 21, Maven 3.9.11, Node 22, npm 10 ; Maven Central et registry.npmjs.org joignables ; start.spring.io bloqué (403 du proxy) → écrire le `pom.xml` à la main ; pas de PostgreSQL ni Docker → H2. Chromium + Playwright préinstallés (`require('playwright')`, ne pas lancer `playwright install`).
- Navigation gaps: —
- Questions for Align: photos, connexion, saisie des ingrédients — posées à Pablo ; construites sur la recommandation en attendant

## Product lenses
- class: complex (nouvelle fonctionnalité visible + governed)
- loaded: po ← écriture des AC ; ux ← écrans, formulaires, états vide/erreur ; bo ✗ ← ni argent ni opérations
- mode: panel (po, ux) — fusion par main dans task.md

## Plan
Écrit avant le premier fichier produit (2026-12-01). Gabarit suivi : `forge/packs/angular/rules/greenfield-blueprint.md` (aucun domaine voisin : `recettes` devient le domaine de référence).

Pre-flight (architect) :
- greenfield : oui → blueprint. Domaine `recettes` dans `src/app/recettes/state/recettes/` (une seule feature ; la DoD le place là ; `libs/shared-state/README.md` le nomme domaine de référence — la carte des zones interdit au partagé de contenir une zone).
- durée de vie : `provideRecettesDomain()` dans les `providers` de la route `recettes` ; le routeur garde l'injecteur (pas de nettoyage activé) → l'état vit tant que l'app tourne ; chaque écran recharge ce qu'il montre à l'arrivée.
- forme : liste (`load`) + détail (`select(id)`, `save`, `remove`, `reset`), un statut par ressource (`idle|loading|success|error`).
- portes : `@ngrx/signals` dans `store/` et `libs/shared-state/core/store` ; HttpClient + RxJS dans `data/` et `src/app/core/` (chargeur Transloco, titre) ; aucun framework de composants (wrappers natifs dans `libs/ui-wrapper`).
- persistance : aucune.
- i18n / a11y : Transloco, `public/i18n/fr.json`, règle ESLint maison qui refuse un texte littéral dans un gabarit ; erreurs liées (`aria-describedby`, `aria-invalid`), focus au h1 à chaque écran.
- tests : store, façade (dépôt simulé), mapper, validateurs, conteneurs (façade simulée), wrappers ; e2e Playwright (`page.route`).

Étapes :
1. `ng new` (Angular 22.3, zoneless, vitest par défaut) dans `frontend/` ; `frontend/.gitignore` ; alias `@app/*` (tsconfig `paths`), `include` des specs `../libs/**/*.spec.ts`, proxy `/api` → 8080, script `test` (voir assumption), `lint`, `e2e`.
2. `libs/styles` (tokens : échelle 4 px, texte 18 px, cibles 48 px), `libs/shared-state/core` (modèle d'erreur `AppError`, type `Statut`) + `core/store` (feature de statut), `libs/ui-wrapper` (bouton, lien, champ texte/zone de texte, dialogue de confirmation, message, chargement différé 300 ms) + harnais de test `@app/ui-wrapper/testing`.
3. `src/app/core/` : Transloco (chargeur HTTP), stratégie de titre (clé → texte, titre libre posé par l'écran), focus au h1 après navigation, annonceur (`role=status` dans la coquille, message ≥ 5 s).
4. Domaine `recettes` : model (types + `validerSaisie` pur : trim, lignes vides ignorées, « 0,5 », limites T01, correspondance index envoyé → ligne affichée ; format « 200 g farine »), data (dto, mapper DTO → modèle et HttpErrorResponse → AppError par status, dépôt Promise + AbortSignal), store, façade, mock, providers.
5. Écrans `src/app/recettes/` : liste, fiche, formulaire partagé (nouvelle / modification), garde de sortie (CanDeactivate + `beforeunload`), routes.
6. `areas.json`, `tools/areas-check.mjs` (modules intégrés ; fichiers sans zone, imports entre zones, registre d'exceptions compté, `--changed`), règle ESLint `zones` qui lit la même carte avec la même fonction (pas de 2e copie).
7. e2e Playwright `frontend/e2e/recettes/` à 360 px, API simulée selon le contrat.
8. Probe UI 360/1280 × états ; captures sous `evidence/`.

Lieux concernés (dépôt sans code — `usages.mjs` sans objet) : tout est créé ; rien d'existant à changer.
Réutilisation : rien dans le dépôt ; `run-ui-probe.mjs` de Forge pour le probe.

## Decisions

## Code handoff

## Self-check
