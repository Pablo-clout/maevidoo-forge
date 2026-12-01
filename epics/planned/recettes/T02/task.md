# Task: Écrans des recettes (Angular, mobile d'abord) et carte des zones

## Meta
- status: in_progress
- type: feature
- ceremony: governed
- ceremony_reason: nouvelle application Angular (structure sous le pack angular : workspace, domaines, bibliothèques) + carte des zones et règle d'import → governed (Go avant la construction, lentilles par signal, une re-vérification) ; écrans → testeur de parcours et revue UI
- ceremony_override: none
- depends_on: []
- areas: [web]   <!-- la zone produit est « recettes » ; ici le mot nomme la part des fichiers : frontend/, tools/, areas.json -->
- product_class: complex
- orient: done
- brief_source: []

## Goal
Demande de Pablo (2026-12-01) : « Recettes : créer, modifier, supprimer » — « Je pose le squelette Angular + Spring, la carte des zones, puis la première zone : ajouter, voir, modifier et supprimer une recette sur mobile. »
Cette tâche : le squelette Angular, la carte des zones avec sa règle d'import et ses commandes, et les écrans de la zone recettes, utilisables d'une main sur un téléphone posé sur le plan de travail (`docs/vision.md` § 2 et § 5).

## Boundary / non-goals
- Pas de photo, pas de connexion, pas de catégories ni de recherche, pas de mode cuisine (`../feature.md` § Out of scope).
- Pas de PWA ni de hors-ligne, pas de bibliothèque de composants, une seule langue (français) — mais aucun texte en dur : tout passe par Transloco.
- Rien sous `backend/` ni `forge/`, ni le `.gitignore` racine : ce qu'il faut ignorer va dans `frontend/.gitignore`.

## Acceptance criteria

| Id | Behaviour | Evidence |
|----|-----------|----------|
| AC-1 | Sur une copie neuve : `npm --prefix frontend ci`, puis `npm --prefix frontend test`, `npm --prefix frontend run lint` et `npm --prefix frontend run build` passent ; le nombre de fichiers de spec lancés égale le nombre sur disque (specs de `libs/` compris). `npm --prefix frontend start` sert l'app sur `http://localhost:4200` et relaie `/api` vers `http://localhost:8080`. | sortie des commandes, les deux nombres |
| AC-2 | **Liste** (`/recettes` ; `/` y mène) : chaque recette avec son titre et ses portions, dans l'ordre rendu par l'API ; toucher une recette ouvre sa fiche. Sans recette : un état vide qui invite à ajouter la première. Pendant le chargement : un état de chargement, qui n'apparaît qu'après 300 ms. API injoignable ou en erreur : « Impossible de charger vos recettes. Vérifiez la connexion. » et « Réessayer ». Sans recette : « Aucune recette pour l'instant. » et un seul bouton « Ajouter ma première recette ». L'action « Nouvelle recette » est visible sans défiler. « 1 portion » / « 4 portions ». Un titre de 120 caractères s'affiche en entier, sur plusieurs lignes. | specs du conteneur et de la vue ; captures 360 px des états liste, vide, erreur |
| AC-3 | **Créer** (`/recettes/nouvelle`) : titre, portions (4 par défaut), ingrédients (quantité, unité, nom ; ajouter, retirer), étapes (texte sur plusieurs lignes, numérotées ; ajouter, retirer). Un formulaire neuf montre une ligne d'ingrédient et une ligne d'étape vides. Le focus est sur le titre à l'ouverture. Portions : clavier numérique ; quantité : clavier décimal, « 0,5 » et « 0.5 » acceptés. « Ajouter un ingrédient » / « Ajouter une étape » met le focus dans la nouvelle ligne ; « Retirer » a un nom accessible qui désigne la ligne (« Retirer l'ingrédient 3 ») et après retrait le focus va à la ligne précédente, ou au bouton « Ajouter » s'il n'en reste aucune. Entrée dans un champ d'une ligne n'enregistre pas. Les blancs autour des textes sont retirés avant la validation, comme l'API. « Enregistrer » valide avec les limites de `T01/task.md` § Shared shapes : chaque champ fautif montre son message sous lui et le focus va au premier ; sinon `POST`, puis la fiche de la recette créée. Une ligne d'ingrédient ou d'étape laissée entièrement vide est ignorée à l'enregistrement ; il faut au moins un ingrédient et une étape remplis, sinon un message sous la liste concernée. Une erreur 400 du serveur s'affiche sous la ligne que la personne voit, même quand des lignes vides ont été ignorées avant l'envoi (le formulaire garde la correspondance index envoyé → ligne affichée). Les messages d'erreur sont liés au champ (`aria-describedby`, `aria-invalid`). | specs du formulaire (validation, cas limites max et max + 1, ordre, ligne vide avant la ligne fautive, « 0,5 ») ; capture après un enregistrement refusé |
| AC-4 | **Fiche** (`/recettes/:id`) : titre, portions, ingrédients (« 200 g farine », quantité et unité omises quand vides, décimales à la française « 0,5 »), étapes numérotées dans l'ordre ; actions « Modifier » (principale) et « Supprimer ». Une étape garde ses retours à la ligne. Un lien « Mes recettes » en haut ramène à la liste (aussi sur les formulaires). Chargement (après 300 ms) ; API injoignable ou 500 : « Impossible d'ouvrir la recette. » et « Réessayer » ; 404 ou id non numérique : « Cette recette n'existe plus » et un lien vers la liste. | specs ; capture 360 px |
| AC-5 | **Modifier** (`/recettes/:id/modifier`) : le formulaire de AC-3 rempli avec la recette ; « Enregistrer » envoie `PUT` avec la `version` lue, puis la fiche à jour. Ouvrir la modification suit les mêmes états que la fiche (chargement, 404, erreur avec « Réessayer »). Réponse 409 : « Cette recette a été modifiée ailleurs. Votre saisie est conservée. », la saisie reste, et « Recharger la recette » remplace la saisie seulement après confirmation. `PUT` → 404 : « Cette recette a été supprimée entre-temps. », la saisie reste à l'écran, rien n'est vidé. | specs (200, 404 à l'ouverture, 404 au PUT, 409) |
| AC-6 | **Supprimer** : depuis la fiche, la confirmation « Supprimer « <titre> » ? » — « Elle sera supprimée définitivement. » — « Annuler » / « Supprimer » ; confirmer → `DELETE`, retour à la liste sans elle et « Recette supprimée » (annoncé, visible au moins 5 s) ; annuler → rien ne change, le focus revient au bouton « Supprimer ». `DELETE` → 404 : traité comme supprimée. Échec (réseau, 500) : la confirmation se ferme, la fiche reste, « La recette n'a pas pu être supprimée. Réessayez. ». Un double appui n'envoie qu'une requête. | specs (204, 404, 500) ; capture de la confirmation à 360 px |
| AC-7 | **On ne perd jamais une saisie** : quitter un formulaire modifié (lien, bouton retour du navigateur, « Annuler ») demande « Quitter sans enregistrer ? Vos modifications seront perdues. » — « Rester » / « Quitter » ; fermer ou recharger l'onglet déclenche l'alerte du navigateur ; un enregistrement en échec (réseau, 500, 502/504 en texte brut du proxy) laisse le formulaire rempli avec « L'enregistrement a échoué. Votre saisie est conservée. Réessayez. » (annoncé), et « Enregistrer » se relance. Pendant l'envoi le bouton affiche « Enregistrement… » et reste désactivé : un double appui n'envoie qu'une requête. Les fenêtres de confirmation s'ouvrent avec le focus sur « Annuler » ou « Rester », le gardent, et Échap ferme sans agir. | specs de la garde et du formulaire |
| AC-8 | **Une main, en cuisine** : à 360 × 740 aucune page ne défile en largeur, même avec la saisie la plus longue permise ; texte courant ≥ 18 px ; chaque cible tactile ≥ 48 × 48 px ; l'action principale de chaque écran est visible sans défiler, dans le quart bas de l'écran à 360 × 740, et ne masque jamais le champ actif quand le clavier est ouvert. À chaque changement d'écran, le focus va au h1 et le titre du document change (« Mes recettes », « Nouvelle recette », le titre de la recette, « Modifier — <titre> »). À 200 % de taille de texte, rien n'est coupé ni superposé. Lisible aussi à 1280 px. `node forge/packs/visual-qa/tools/run-ui-probe.mjs` ne laisse aucun High ni Medium (`--mobile` et 1280, états chargé, après refus, saisie la plus longue). | sorties JSON du probe et captures sous `evidence/` |
| AC-9 | **Zones** : `areas.json` (forme § Shared shapes) décrit la zone recettes et le code partagé, front et back. `node tools/areas-check.mjs` sort 0 quand chaque fichier de `frontend/src`, `frontend/libs`, `backend/src` appartient à une seule zone ou au partagé, et ≠ 0 en nommant le fichier sinon ; `--changed <base>` liste les zones touchées depuis `<base>` (le partagé = toutes). ESLint refuse l'import d'une zone par une autre et d'une zone par le partagé, prouvé une fois par un import volontairement faux (non commité). `npm --prefix frontend test -- --include='src/app/recettes/**'` ne lance que les specs de la zone, et la même commande sur une zone prévue sans spec passe (aucun test = pas d'échec). Après l'atterrissage des deux tâches, `areas-check` passe sur le dépôt complet (main le lance). | sortie des commandes ; preuves rouges notées dans `notes.md` |
| AC-11 | **Aucun texte en dur** : chaque texte visible (libellés, boutons, messages, titres du document, noms accessibles, textes des fenêtres) vient de `frontend/public/i18n/fr.json` par une clé Transloco ; les textes cités dans ces AC sont les valeurs de ce fichier. Les messages d'erreur sont choisis par le front d'après le `code` de l'erreur et `erreurs[].code` (clés `erreurs.<code>` de `fr.json`), jamais recopiés du serveur ; sans corps lisible (réseau, 502/504 du proxy), d'après le `status`. Une règle de lint ou un test échoue sur un texte littéral dans un gabarit. | la règle (ou le test) et sa preuve rouge notée dans `notes.md` ; `fr.json` |
| AC-10 | Un parcours Playwright (`npm --prefix frontend run e2e`) : créer une recette, l'ouvrir, la modifier, la supprimer, à 360 px, l'API étant simulée selon le contrat de `T01/task.md` § Shared shapes (`page.route`). | sortie de la commande |

## Shared shapes
- **Contrat HTTP** : `T01/task.md` § Shared shapes, tel quel — DTO dans `data/`, jamais passés aux vues.
- **Carte des zones** `areas.json` (racine du dépôt), lue par `tools/areas-check.mjs` et par Forge (`forge/project.md` → `areas.map`) :
  ```json
  {
    "zones": {
      "recettes":  { "statut": "active",  "chemins": ["frontend/src/app/recettes/", "frontend/e2e/recettes/", "backend/src/main/java/app/maevidoo/recettes/", "backend/src/test/java/app/maevidoo/recettes/"] },
      "catalogue": { "statut": "prevue", "chemins": [] },
      "cuisine":   { "statut": "prevue", "chemins": [] },
      "nutrition": { "statut": "prevue", "chemins": [] }
    },
    "partage": ["frontend/libs/", "frontend/src/app/core/", "frontend/src/app/app*", "frontend/src/*.*", "frontend/src/environments/", "backend/src/main/java/app/maevidoo/commun/", "backend/src/main/java/app/maevidoo/MaevidooApplication.java", "backend/src/test/java/app/maevidoo/commun/", "backend/src/test/java/app/maevidoo/*.java", "backend/src/main/resources/", "backend/src/test/resources/"],
    "exceptions": []
  }
  ```
  Dialecte des chemins : un `/` final = tout ce qui commence par ce préfixe ; `*` reste dans un seul segment ; sinon le chemin exact. `tools/areas-check.mjs` n'utilise que les modules intégrés de Node (pas de `package.json` à la racine). `exceptions` : `{ "fichier": "...", "importe": "...", "pourquoi": "..." }[]`, vide ; chaque exception est comptée par `areas-check` (une de plus que le registre → échec ; une qui n'excuse plus rien → échec).
- Les commandes que `forge/project.md` nomme (écrites par main au plan) : `npm --prefix frontend start | test | run lint | run build | run e2e` — le script `test` est `ng test --watch=false` (il se termine) et accepte `-- --include=…` —, `node tools/areas-check.mjs [--changed <base>]`. Une commande qui doit changer → `exposes:` dans le handoff.

## Touches
- T01 : le contrat HTTP (T01 le sert) ; `areas.json` nomme les chemins de `backend/` que T01 crée — T02 les écrit d'après T01 § Shared shapes, sans toucher `backend/`.
- alone: l'app s'ouvre et montre l'erreur « Réessayer » sur la liste tant que l'API n'est pas là ; rien ne se perd. Sans T01, `areas.boundary`, `test` et `dev` de `forge/project.md` échouent (pas de `backend/pom.xml`) et les chemins backend de `areas.json` sont vides : l'auteur lance seulement la moitié npm de chaque commande et `areas-check` sur `frontend/` ; main lance les commandes entières quand les deux ont atterri.

## For the owner
- Photos, connexion, saisie des ingrédients : questions posées à Pablo ; en attendant, ingrédients structurés, ni photo ni connexion (`../feature.md` § Decisions).
- Récupérer une saisie quand la recette a été supprimée ailleurs (« Enregistrer comme nouvelle recette ») : à décider ; en attendant la saisie reste à l'écran, rien de plus.
- Annuler une suppression quelques secondes après : à décider ; en attendant, confirmation seulement.
- Bibliothèque de composants, PWA : décidés sans demander (aucune, plus tard) ; chacun se change par une tâche à part.

## Load
- `forge/packs/angular/personas/architect.md` — pack angular, nouveau workspace (stack, hors budget)
- `forge/packs/angular/rules/greenfield-blueprint.md` — squelette d'un workspace neuf (stack, hors budget)
- `forge/packs/angular/rules/architecture.md` — façades, une porte par technologie (stack, hors budget)
- `forge/packs/angular/rules/coding-standard.md` — `.ts` / `.html` / `.css` (stack, hors budget)
- `forge/packs/angular/rules/library-first.md` — nouvelles dépendances npm (stack, hors budget)
- `forge/packs/angular/templates/eslint.architecture.config.mjs` — règles ESLint à copier et adapter (stack, hors budget)
- `forge/packs/core/rules/areas.md` § 1, § 2, § 3 — `areas.decision: mapped`, la carte et la règle d'import créées ici
- `forge/packs/core/skills/forge-ui-detail/principles.md` — écrans neufs
- `forge/packs/core/skills/forge-ui-detail/anatomy.md` § page, header, field, button, icon-button, card, dialog, message, empty state — les composants construits
- `../feature.md` § Decisions & risks — les décisions qui lient les deux tâches
- `docs/vision.md` § 2 et § 5 — une main, lisible de loin, sobre et aéré
- `forge/packs/core/rules/code-discipline.md` — tâche governed
- `T01/task.md` § Shared shapes — le contrat HTTP
- left out: `forge/packs/angular/rules/pwa.md` (PWA plus tard), `forge/packs/visual-qa/rules/visual-qa.md` (aucune référence visuelle)

## Reuse / prior art
- Already exists?: no — dépôt sans code
- Candidate paths: —

## Visual (UI only)
- visual_fidelity: none
- visual_refs: []
- viewports: [360x740, 1280x800]
- interaction_states: [chargement, vide, erreur, saisie refusée, saisie la plus longue, confirmation de suppression, conflit 409, 404 à la modification, texte système à 200 %]

## DoD
- [ ] Dépendances approuvées par cette tâche : Angular et son CLI (dernière version stable, runner de tests par défaut du CLI), `@ngrx/signals`, `@jsverse/transloco`, `angular-eslint` / `typescript-eslint`, Playwright (version déjà présente sur la machine si le projet n'en épingle pas d'autre) ; rien d'autre sans le dire dans le handoff
- [ ] Domaine `recettes` au gabarit du blueprint (`facade/ store/ data/ model/ testing/`), dans `frontend/src/app/recettes/state/recettes/`
- [ ] All AC ids above have evidence
- [ ] Reuse decision recorded in `notes.md` (if new helpers)
- [ ] Tests / commands evidenced
- [ ] Captures et JSON du probe sous `evidence/` du dossier de la tâche
- [ ] `exposes:` dans le handoff : les commandes telles qu'elles marchent vraiment

## Gate
- [x] Human approved plan (Go) — gate: Go — /forge, 2026-12-01 (Pablo : « ok go ! »)

## Notes
- means: wrappers maison sur les éléments natifs dans `frontend/libs/ui-wrapper` — because aucune bibliothèque de composants choisie (blueprint, question 1).
- means: tokens CSS dans `frontend/libs/styles` (espacements sur une échelle de 4 px, texte 18 px, cibles 48 px) — because vision § 5 et AC-8.
- assumption: portions à 4 par défaut — usage courant d'une recette familiale.
