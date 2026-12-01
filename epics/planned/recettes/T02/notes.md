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

### Mend
Plan (avant les changements) : A1 resserrer `estMontage` (zone de la carte, `./<zone>/<zone>.routes`) et compter les montages ; R1 génération dans la façade (`select`/`reset` abandonnent un enregistrement ou une suppression en cours) + drapeau `quitte` (DestroyRef) dans les trois conteneurs, le formulaire neuf appelle `reset()` ; U1 barre collante seulement si elle prend ≤ 25 % de la hauteur visible, sinon dans le flux ; boutons empilés à grand texte, césure ; U3 `scrollIntoView({ block: 'nearest' })` au focus ; Q1/F1 et F2 focus au h1 après « Réessayer » et après « Recharger ».

## Decisions
- Reuse decision — Searched: dépôt sans code (aucun `frontend/`, aucun helper) · Found: none · Decision: create new ; seul outil réutilisé : `forge/packs/visual-qa/tools/run-ui-probe.mjs`. La frontière des zones est tracée par une seule fonction (`tools/areas-check.mjs` → `proprietaires`/`infraction`/`estMontage`), importée aussi par la règle ESLint (pas de 2e copie).
- Lib API vérifiées dans `node_modules` : `@jsverse/transloco` 8.4 (`provideTransloco`, `TranslocoTestingModule.forRoot`, `selectTranslate`), `@angular/build:unit-test` 22.3 (`include`, erreur « No tests found »), `angular-eslint` 22.8 (sélecteurs `Text`, `BoundText`, `Element > TextAttribute` lus dans `rules/i18n.js`), router `withRouterConfig({ canceledNavigationResolution: 'computed' })`.

## Code handoff
read: forge/packs/core/personas/code.md, task.md, notes.md, forge/project.md, ../feature.md, T01/task.md § Shared shapes, forge/packs/angular/personas/architect.md, rules/greenfield-blueprint.md, rules/architecture.md, rules/coding-standard.md, rules/library-first.md, templates/eslint.architecture.config.mjs, forge/packs/core/rules/areas.md (§ 1–4), forge-ui-detail/principles.md, forge-ui-detail/anatomy.md, docs/vision.md, forge/packs/core/rules/code-discipline.md · not read: pwa.md, visual-qa.md — left out by § Load (PWA plus tard, aucune référence visuelle) ; docs/lessons.md et docs/code-ledger/ n'existent pas.

**First line for main — the result won over the named command:** `npm --prefix frontend test -- --include='src/app/<zone>/**'` ne peut pas marcher avec `ng test` seul (Angular 22.3 prend *tous* les fichiers du dossier pour des specs — « No test suite found in recettes.model.ts » — et sort 1 « No tests found » sur une zone sans spec). Le script `test` est donc `node scripts/test.mjs --watch=false` : il appelle `ng test` tel quel, réduit un motif de dossier à ses specs (`…/**/*.spec.ts`) et sort 0 quand le filtre ne trouve aucune spec. La commande de `forge/project.md` reste la même.

exposes:
- `npm --prefix frontend ci` · `npm --prefix frontend start` (ng serve, port 4200, `/api` → http://localhost:8080 via `frontend/proxy.conf.json`) · `npm --prefix frontend test` (= `node scripts/test.mjs --watch=false`, se termine ; specs de `libs/` comprises) · `npm --prefix frontend test -- --include='src/app/<zone>/**'` · `npm --prefix frontend run lint` (ng lint : architecture, zones, texte en dur) · `npm --prefix frontend run build` · `npm --prefix frontend run e2e` (Playwright 1.63.0 épinglé, démarre/réutilise `npm start` sur 4200 ; Chromium `/opt/pw-browsers/chromium` s'il existe, sinon `PW_CHROMIUM` ou le navigateur de Playwright) · `node tools/areas-check.mjs` · `node tools/areas-check.mjs --changed <base>`. Aucune ligne de `forge/project.md` à changer.
- Contrat consommé : `T01` § Shared shapes tel quel (DTO dans `src/app/recettes/state/recettes/data/recettes.dto.ts`).

What changed:
- `frontend/` : Angular 22.3 zoneless, vitest (runner par défaut du CLI), alias `@app/ui-wrapper`, `@app/ui-wrapper/testing` (harnais, specs seulement), `@app/shared-state/core` ; `libs/styles` (tokens 4 px / 18 px / 48 px), `libs/shared-state/core` (`AppError`, `Ressource`/`Statut`, `DernierGagnant`), `libs/ui-wrapper` (bouton, lien, champ texte, dialogue de confirmation `<dialog>` natif, message, chargement 300 ms, barre d'actions collante) ; `src/app/core` (Transloco, titre du document, focus au h1, annonceur) ; zone `src/app/recettes` (domaine `state/recettes` au gabarit, liste, fiche, formulaire partagé, nouvelle, modification, garde) ; `public/i18n/fr.json` ; e2e `e2e/recettes/`.
- `areas.json` (forme exacte de § Shared shapes), `tools/areas-check.mjs` (modules intégrés), `frontend/eslint/regles-maevidoo.mjs` (`maevidoo/frontieres-zones`, `maevidoo/texte-en-dur`).
- Dépendances : celles approuvées par la DoD — `@ngrx/signals` 22.0.1, `@jsverse/transloco` 8.4.0, `angular-eslint` 22.8.0 (+ `typescript-eslint`, `eslint`, `@eslint/js` qu'il installe), `@playwright/test` 1.63.0 (= version présente sur la machine) ; plus ce que `ng new` génère (`jsdom`, `vitest`, `prettier`). Rien d'autre.

Decisions to judge (review):
- **Montage d'une zone par la table des routes** : `app.routes.ts` (partagé) charge la zone par `loadChildren: () => import('./recettes/recettes.routes')`. Sans cela aucune zone n'est atteignable. `areas-check` et la règle ESLint ne comptent pas ce seul `import()` dynamique, seulement dans `frontend/src/app/app.routes.ts` (`TABLE_DES_ROUTES`, `estMontage`) ; un import statique depuis ce fichier reste une infraction. Alternative : une entrée au registre `exceptions` (la forme le veut vide aujourd'hui) — `for: human`.
- Le domaine de référence reste dans `src/app/recettes/state/recettes/` (DoD) ; `libs/shared-state/README.md` le nomme ; pas de `core/store` (aucune feature de store partagée encore) ; pas de route « showcase » (aucun chemin pour elle dans la carte : elle serait « sans zone »).
- `provideRecettesDomainMock()` rend `Provider[]` ; les specs atteignent le mock par `TestBed.inject(RecettesFacade) as RecettesFacadeMock` (type seul).

assumption: focus à l'ouverture de « Nouvelle recette » sur le champ Titre (AC-3) et non sur le h1 (AC-8) — la route porte `data.focusParLEcran` ; tous les autres écrans mettent le focus au h1.
assumption: retirer la première ligne quand d'autres restent → focus sur la nouvelle première ligne (« ligne précédente » n'existe pas).
assumption: les messages d'erreur de champ restent jusqu'au prochain « Enregistrer » (pas effacés à la frappe).
assumption: textes d'erreur par code, communs à tous les champs, avec paramètres (`erreurs.trop_long` « {{max}} caractères au plus. », `hors_limites` « entre 0,001 et 1 000 000 » pour la quantité, « entre 1 et 100 » pour les portions…) ; un 400 sans champ affichable → `erreurs.saisie_invalide` (ou `requete_illisible`) au-dessus des boutons ; réseau/5xx/502/504 → `erreurs.erreur_interne` = « L'enregistrement a échoué. Votre saisie est conservée. Réessayez. ».
assumption: le message de 409/404/échec et « Recharger la recette » sont dans la barre d'actions collante, au-dessus d'« Enregistrer » (toujours visibles) ; sa hauteur est publiée en `--hauteur-barre` pour que `scroll-padding-bottom` garde le champ actif au-dessus.
assumption: « Recette supprimée » est affiché 8 s dans une région `role=status` de la coquille, au-dessus du contenu.
assumption: après un enregistrement réussi, la fiche remplace l'URL du formulaire (`replaceUrl`) : « retour » ne rouvre pas un formulaire déjà enregistré.
assumption: un rechargement après 409 qui échoue laisse le formulaire tel quel avec « Impossible d'ouvrir la recette. ».

Follow-up: le parcours contre la vraie API (AC-F1) après l'atterrissage de T01 ; `areas-check` sur le dépôt complet (main).

## Self-check
Plan écrit et commité (de9c7e7) avant le premier fichier produit (7e2c48a). Pas de suite rouge au départ (dépôt sans code).

Commands (2026-12-01, worktree, code final) :
- `npm --prefix frontend test` → 13 fichiers de spec lancés / 13 sur disque (`find src libs -name '*.spec.ts'`), 82 tests verts.
- `npm --prefix frontend test -- --include='src/app/recettes/**'` → 9/9 specs de la zone, 73 tests ; `--include='src/app/cuisine/**'` → « Aucun fichier de spec… », sortie 0.
- `npm --prefix frontend run lint` → « All files pass linting. » · `npm --prefix frontend run build` → OK (initial 303 kB).
- `npm --prefix frontend run e2e` → 2 passed (parcours complet à 360 px ; retour navigateur sur formulaire modifié).
- `node tools/areas-check.mjs` → « OK — 77 fichiers … exceptions 0 / 0 », sortie 0 (moitié frontend ; backend absent ici).
- Preuves rouges (rien de commité) : fichier `frontend/src/app/egare/a.ts` → « sans zone : … », sortie 1 · `frontend/libs/x.ts` important `../src/app/recettes/state/recettes` → « import entre zones … le partagé importe la zone « recettes » », sortie 1 · exception sans import → « exception qui n'excuse plus rien », sortie 1 · `--changed` : un fichier de `recettes` seul → `recettes` ; un fichier partagé ou de configuration `frontend/` → les 4 zones · ESLint `--stdin` : `src/app/core/x.ts` important la zone → `maevidoo/frontieres-zones` « le partagé importe la zone « recettes » » ; zone→zone prouvé sur la fonction partagée (`infraction(catalogue/a.ts, recettes/…)` → « la zone « catalogue » importe la zone « recettes » » — `catalogue` n'a pas encore de chemin, donc un fichier sous `src/app/catalogue/` est d'abord « sans zone ») · texte en dur : `<p>Bonjour</p>`, `nomAccessible="Fermer"` en `.html` et `template: '<h1>Titre</h1>'` en ligne → `maevidoo/texte-en-dur` ; aussi le gabarit d'exemple de `ng new` (10 erreurs) avant son remplacement.
- Tests mordent : `titre.length >= LIMITES.titre` → 1 test rouge (« 120 characters accepted »), remis.

AC :
- AC-1: copie neuve (`git clone` du commit 709952e) : `npm --prefix frontend ci` OK → `test` 13 fichiers / 13 sur disque, 82 verts → `run lint` « All files pass linting. » → `run build` OK ; `ng serve` sert `<app-root>` sur 4200 et `/api/recettes` part vers 8080 (« connect ECONNREFUSED 127.0.0.1:8080 », 502 : l'API n'est pas là) ; serveur arrêté.
- AC-2: `liste-container.spec.ts` (ordre API, « 1 portion »/« 4 portions », titre de 120 entier, vide = un seul bouton « Ajouter ma première recette », erreur + « Réessayer » qui recharge, chargement seulement après 300 ms) ; captures `evidence/liste-360.png`, `liste-vide-360.png`, `liste-erreur-360.png` ; « Nouvelle recette » dans la barre basse, visible sans défiler.
- AC-3: `nouvelle-container.spec.ts` + `recettes.validators.spec.ts` (max/max+1 de chaque limite, ordre des erreurs, ligne vide avant la ligne fautive, « 0,5 »/« 0.5 », trim, listes vides, 400 replacé sur la ligne affichée, focus au premier fautif, `aria-describedby`/`aria-invalid`, Entrée n'enregistre pas, focus après ajouter/retirer, noms « Retirer l'ingrédient 3 ») ; capture `evidence/nouvelle-refusee-360.png`.
- AC-4: `fiche-container.spec.ts` (« 200 g farine », « 0,5 citron », « sel », étapes numérotées avec retour à la ligne, « Modifier »/« Supprimer », lien « Mes recettes », 404 et id « abc » → « Cette recette n'existe plus » + lien, 500 → « Impossible d'ouvrir la recette. » + « Réessayer ») ; captures `fiche-360.png`, `fiche-404-360.png`, `fiche-erreur-360.png`.
- AC-5: `modification-container.spec.ts` (rempli, PUT avec version 3, 404/erreur à l'ouverture, 409 → message, saisie gardée, « Recharger la recette » seulement après confirmation puis PUT avec la nouvelle version, PUT 404 → message, rien vidé) ; facade spec (PUT avec version) ; captures `modification-409-360.png`, `modification-404-360.png`.
- AC-6: `fiche-container.spec.ts` (titre et texte de la confirmation, focus « Annuler », annuler → focus « Supprimer », Échap, confirmer → liste + `annoncer('liste.supprimee')`, double appui = 1 requête, échec → fenêtre fermée, fiche, message, focus « Supprimer ») ; facade spec (204, 404 = supprimée, 500) ; `app.spec.ts` (annonce visible ≥ 5 s, `role=status`) ; captures `fiche-confirmation-360.png`, `fiche-suppression-echec-360.png`.
- AC-7: `nouvelle-container.spec.ts` (garde : Rester/Échap restent, Quitter part, focus « Rester » ; `beforeunload` empêché seulement si modifié ; échec réseau/500/502 → message annoncé, saisie gardée, Enregistrer relance ; « Enregistrement… » occupé, 2e appui sans envoi) ; e2e : bouton retour du navigateur → confirmation, URL et saisie gardées ; capture `modification-echec-enregistrement-360.png` (502).
- AC-8: probe, `--scale "4,8,12,16,24,32,48"`, 360×740 `--mobile` et 1280×800, JSON + PNG sous `evidence/` : liste, vide, erreur, fiche (saisie la plus longue : titre 120 insécable, unité 20, quantité 1 000 000, étape 2 000 insécable), confirmation, 404, erreur, échec de suppression, nouvelle (chargé, après refus, saisie la plus longue), modification 409, 404, échec 502 → **0 High, 0 Medium** partout ; 0 erreur de page ; aucun débordement en largeur ; texte courant 18 px (`typography.bodySize` 18) ; cibles ≥ 48 px (tokens) ; action principale dans la barre collante en bas (`load.primaryAction.fromTop` 95 % sur les formulaires ; en bas des captures liste/fiche) ; focus au h1 à chaque écran (« focus on h1 … » dans chaque run ; Titre sur Nouvelle recette) ; titres du document vérifiés par specs et e2e. Gardés avec raison : `texte-200-*` (taille 200 % = 180 px utiles à 360) → libellés à plusieurs mots sur 2 lignes (« Ajouter un ingrédient ») et `squeezed-text` d'un titre de 4 mots : renvoi à la ligne, rien de coupé ni superposé (les boutons côte à côte s'empilent, aucune coupure au milieu d'un mot) ; `fiche-nom-insecable` : un nom de 120 « W » sans espace se coupe forcément (`squeezed-text`), sans débordement. Lows : `style-drift` de la carte au titre de 120 caractères (attendu). La confirmation : « focus NOT judged » (dialogue modal natif), focus sur « Annuler ».
- AC-9: `areas.json` à la forme ; `areas-check` sort 0 / 1 avec les fichiers nommés (preuves ci-dessus) ; `--changed` ; ESLint zones ; include par zone (9 specs) et zone sans spec (sortie 0). Chemins backend : écrits d'après T01, vides ici.
- AC-10: `npm --prefix frontend run e2e` → 2 passed (créer, ouvrir, modifier, supprimer à 360 px, API simulée par `page.route` selon le contrat).
- AC-11: tous les textes via `fr.json` (gabarits, titres du document, noms accessibles, fenêtres) ; erreurs choisies par `code`/`erreurs[].code` (`erreurs.<code>`), par `status` sans corps lisible (mapper spec : 502 en texte → code null) ; règle `maevidoo/texte-en-dur` et sa preuve rouge ci-dessus ; `index.html` sans titre en dur (`lang="fr"`).

Neighbours: aucun flux existant (dépôt sans code). Serveurs arrêtés (4200 et le mock 8099 du probe ne répondent plus).

### Mend
read: review.md § End review, forge/packs/core/personas/code-fix-round.md (même auteur, mémoire gardée).
- **U1 (High)** → corrigé. `ui-barre-actions` mesure sa hauteur (ResizeObserver + `visualViewport`/`resize`) : collante tant qu'elle prend ≤ 25 % de la hauteur visible (`PART_MAX_BARRE_COLLANTE`), sinon classe `en-flux` (`position: static`, en fin de page) et `--hauteur-barre` retirée. Les boutons pleine largeur ont `flex: 1 1 9rem; min-width: 0` (côte à côte à 100 %, l'un sous l'autre à 200 %), césure `hyphens: auto` + `overflow-wrap: break-word` (plus de « conserv/ée ») ; `ui-message` passe le texte sous l'icône quand il manque de place.
- **R1 (Medium)** → corrigé. Façade : compteur de génération augmenté par `select` et `reset` ; un `save`/`remove` lancé avant n'écrit plus dans l'état, rend null/false et ne bloque plus le suivant (le blocage « double appui » ne vaut que dans la même génération). Conteneurs nouvelle, modification, fiche : `DestroyRef.onDestroy` → `quitte`, plus aucune navigation, annonce ni fenêtre après la sortie. `NouvelleContainer` appelle `facade.reset()` à l'ouverture. `facade.reset()` doc mise à jour.
- **A1 (Medium)** → corrigé. `estMontage(fichier, dynamique, importe, carte)` n'accepte que `./<zone>/<zone>.routes` d'une zone de `carte.zones`, dans `frontend/src/app/app.routes.ts` ; ESLint passe le spécifiant et la carte ; le rapport dit « montages de zone par frontend/src/app/app.routes.ts : 1 ».
- **Q1/F1 (Medium)** → corrigé : « Réessayer » de la liste remet le focus au h1 (`FocusArrivee.versLeTitre()` après rendu). `FocusArrivee` cherche `main h1`, puis tout `h1` (écran rendu sans la coquille, specs).
- **F2 (Low)** → corrigé : après « Recharger » (409) et l'arrivée de la recette, focus au h1.
- **U3 (Low)** → corrigé : `ui-champ-texte` fait `scrollIntoView({ block: 'nearest' })` au focus d'une zone de texte (respecte `scroll-padding-bottom`).
- Non touchés, comme demandé : U2, U4, S3, A5, A6.
decided for you: le seuil « barre collante » est 25 % de la hauteur visible (le quart bas de AC-8) (undo: `PART_MAX_BARRE_COLLANTE`).

### Mend — Self-check
- Specs ajoutées (toutes vertes) : façade « a screen opening abandons a save still running… » et « a removal finishing after another recipe was opened… » ; nouvelle « opening the form abandons an earlier save (reset), and a save finishing after leaving does nothing » (reproduction R1 : enregistrement en attente, « Quitter », la réponse arrive → `router.navigate` jamais appelé, URL `/ailleurs`) ; fiche « a removal finishing after the person left neither navigates nor announces » ; liste « after "Réessayer" the focus goes to the heading » ; modification 409 : focus au h1 après rechargement. Morsure vérifiée : sans `if (this.quitte) return;` (nouvelle, puis fiche) et sans le focus de la liste → chaque spec correspondante rouge, remis.
- A1 prouvé : `eslint --stdin` sur `src/app/app.routes.ts` avec `import('./recettes/state/recettes/store/recettes.store')` → `maevidoo/frontieres-zones` « le partagé importe la zone « recettes » » ; même import écrit dans le fichier → `areas-check` « import entre zones … », sortie 1, « montages … : 0 » (fichier remis). Dépôt : OK, 112 fichiers, exceptions 0/0, montages 1.
- U1 prouvé comme le relecteur (probe 360, texte 200 %, JSON + PNG `evidence/mend-*`) : liste, fiche, nouvelle, refus, 409, clavier ouvert 360×440 → **0 High, overflow none (360 dans 360)** partout, 0 erreur de page ; capture `mend-texte-200-conflit-409-barre.png` : barre dans le flux, message lisible et coupé par césure, « Annuler » et « Enregistrer » l'un sous l'autre. Mediums restants à 200 % (180 px utiles) : libellés de plusieurs mots sur 2 lignes (« Ajouter un ingrédient », « Recharger la recette ») et titres de 4 mots sur 4 lignes — renvoi à la ligne, rien de coupé ni superposé.
- U3 : `mend-etape-focus-100.json` (100 %, Étape 1 focalisée) → bas de l'étape 495 px, haut de la barre 668 px, non cachée ; 0 High/Medium.
- Commandes finales : `npm --prefix frontend test` 13/13 fichiers, 87 tests verts · `run lint` « All files pass linting. » · `run build` OK · `run e2e` 2 passed · `node tools/areas-check.mjs` OK. Serveurs arrêtés (4200, mock 8099).
