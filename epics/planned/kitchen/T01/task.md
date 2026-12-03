# Task: Mode cuisine — suivre une recette pas à pas, en grand, écran allumé

## Meta
- status: in_progress
- type: feature
- ceremony: standard
- ceremony_reason: auto — nouvel écran et nouvelle zone (kitchen) activée, pas de migration ni de donnée sensible, pas de changement d'API ; standard = un auteur, revue de fin (light tester, adversary, flow, UI), un mend
- ceremony_override: none
- depends_on: []
- areas: [kitchen, recipes, shared:app]   <!-- kitchen : le mode cuisine ; recipes : le bouton « Cuisiner » de la fiche ; shared:app : la route montée dans app.routes.ts, areas.json, le formatage d'ingrédient partagé -->
- product_class: standard
- orient: done
- brief_source: []

## Goal
Vision § 3, « Mode cuisine » : « suivre une recette étape par étape, en grand, avec l'écran qui reste allumé. » Vision § 2.1 : « L'usage d'une main en cuisine : texte lisible de loin, écran qui reste allumé pendant une recette, gros boutons. »
Demande du jour (coordinateur, pour Pablo, 2026-12-03) : développer la fonctionnalité suivante non faite de la vision — le mode pas à pas en cuisine.

## Boundary / non-goals
- Pas de changement d'API ni de base : le mode cuisine lit `GET /api/recipes/{id}` tel quel (`docs/api-recipes.md`).
- Pas de minuteurs ni de commande vocale (idées). Le texte des étapes n'est pas recalculé quand les portions changent (texte libre).
- La recette n'est jamais modifiée depuis le mode cuisine.

## Acceptance criteria

| Id | Behaviour | Evidence |
|----|-----------|----------|
| AC-1 | La fiche d'une recette offre une action « Cuisiner » (action principale de la fiche) qui ouvre le mode cuisine de cette recette à une adresse propre (`/cook/:id`), ouvrable aussi à froid par l'adresse. | test container fiche + e2e |
| AC-2 | Le mode cuisine commence par un écran « Ingrédients » (titre de la recette, portions, liste des ingrédients formatés comme sur la fiche), puis montre **une étape par écran** : « Étape n sur N » et le texte de l'étape en grand. | tests vue + e2e |
| AC-3 | On passe à l'écran suivant / précédent par deux gros boutons en bas de l'écran (zone du pouce), par un glissement horizontal du doigt, et au clavier par les flèches gauche/droite. « Précédent » n'existe pas sur le premier écran ; sur la dernière étape le bouton suivant devient « Terminer » et ramène à la fiche. | tests vue/container + e2e |
| AC-4 | À chaque étape, un bouton « Ingrédients » affiche la liste des ingrédients sans quitter l'étape ; on la referme par un bouton ou Échap, le focus revient au bouton, et on reste sur la même étape. | tests vue + e2e |
| AC-5 | L'écran reste allumé tant que le mode cuisine est ouvert et visible (API Screen Wake Lock), le verrou est repris quand on revient sur l'onglet, et relâché en quittant le mode cuisine. Si l'appareil ne le permet pas (API absente ou refus), un message discret le dit (« L'écran peut se mettre en veille ») et le mode cuisine fonctionne quand même. | tests unitaires avec une API simulée (présente, absente, refusée, visibilitychange) |
| AC-6 | L'écran en cours est dans l'adresse (`?step=`) : recharger la page ou revenir en arrière dans l'historique du navigateur ne perd pas sa place ; une valeur hors limites ou illisible ouvre l'écran le plus proche valide. | tests container + e2e (reload) |
| AC-7 | Lisible à bout de bras sur téléphone : texte de l'étape nettement plus grand que le texte courant de l'app, boutons de navigation d'au moins 56 px de haut, rien ne déborde ni ne se coupe de 320 px à 1280 px de large, même pour une étape de 2000 caractères (le texte défile, les boutons restent visibles). | captures 360×740 et 1280×800, étape courte et étape longue |
| AC-8 | Un bouton « Quitter » toujours visible ramène à la fiche de la recette. Recette introuvable, erreur de chargement et chargement ont leur état (comme sur la fiche : message, « Réessayer », retour à mes recettes). | tests container |
| AC-9 | Aucun texte en dur : tous les textes visibles en français dans `frontend/public/i18n/fr.json` (nouvelle section `cook`). Titre du document : le titre de la recette. | lint + revue + test i18n existant |
| AC-11 | Sur l'écran Ingrédients et dans le panneau Ingrédients, deux gros boutons − / + changent le nombre de portions (1 à 100) ; les quantités des ingrédients sont recalculées en proportion (arrondies à 3 décimales au plus, affichées comme sur la fiche), les ingrédients sans quantité restent tels quels. La recette enregistrée ne change pas. Le nombre de portions choisi est dans l'adresse (`?servings=`) et survit au rechargement ; une valeur illisible ou hors limites revient aux portions de la recette. Le changement est annoncé aux lecteurs d'écran. | tests unitaires (calcul, bornes, arrondi) + vue + e2e |
| AC-10 | La zone `kitchen` passe à `active` dans `areas.json` avec ses chemins ; aucun import ne traverse la frontière recipes ↔ kitchen ; `node tools/areas-check.mjs` et le lint passent. | commandes |

## Shared shapes
- Route : `/cook/:id?step=&servings=` (montée dans `frontend/src/app/app.routes.ts` par `import('./kitchen/kitchen.routes')`), `?step=` : `0` = écran Ingrédients, `1..N` = étape n. Le lien « Cuisiner » de la fiche (zone recipes) pointe vers cette adresse par une chaîne, sans import de la zone kitchen.
- Formatage d'un ingrédient (« 200 g farine », « 0,5 citron ») : une seule implémentation, déplacée dans le code partagé et utilisée par les deux zones (pas de copie).

## Touches
- Une seule tâche : elle touche la fiche (zone recipes) pour le bouton « Cuisiner », le code partagé (routes, areas.json, formatage) et crée la zone kitchen.

## For the owner
- Ingrédients en mode cuisine : carte posée à Pablo le 2026-12-03 ; en attendant, l'option recommandée est construite (écran Ingrédients d'abord, puis bouton Ingrédients à chaque étape).
- Ajustement des portions : Pablo a choisi « Oui, quantités recalculées » (carte, 2026-12-03) → AC-11.

## Load
- docs/vision.md § 2 et § 5 — toujours
- forge/packs/angular/rules/architecture.md + coding-standard.md — stack angular, nouveau domaine (hors budget)
- forge/packs/core/rules/areas.md § 2 et § 3 + areas.json — areas mapped, nouvelle zone activée
- forge/packs/core/skills/forge-ui-detail/principles.md — écran visible
- forge/packs/core/skills/forge-ui-detail/anatomy.md — cartes `page`, `button`, `dialog`, `message` seulement
- frontend/src/app/recipes/detail/ (detail-container.ts, detail-view.ts, loading-states.ts) + frontend/src/app/recipes/state/recipes/ — écran voisin et domaine de référence à imiter (même forme, pas d'import)
- frontend/libs/ui-wrapper/index.ts + libs/styles/tokens.css — wrappers et tokens à utiliser ; un wrapper manquant s'ajoute là
- left out: forge/packs/angular/rules/pwa.md (pas de PWA ici), visual-qa (pas de maquette)

## Reuse / prior art
- Already exists?: no (aucune route ni code kitchen)
- Candidate paths:
- frontend/src/app/recipes/state/recipes/model/recipes.validators.ts:158-169 — formatQuantity / formatIngredient → à déplacer dans le code partagé
- frontend/src/app/recipes/detail/loading-states.ts — états de chargement de la fiche ; à rendre partagé ou à imiter selon ce qu'il importe
- frontend/libs/ui-wrapper (button, link, action-bar, message, confirm-dialog) ; frontend/libs/shared-state/core (resource, last-wins, AppError)
- frontend/src/app/core/navigation (document-title, focus-arrival), core/announcements

## Visual (UI only)
- visual_fidelity: none
- visual_refs: []
- viewports: [360x740, 1280x800]
- interaction_states: [chargement, erreur, introuvable, écran ingrédients, étape courte, étape longue, panneau ingrédients ouvert, verrou d'écran indisponible]

## DoD
- [ ] Tests unitaires (vue, container, façade/store, verrou d'écran) et e2e Playwright du parcours fiche → cuisiner → étapes → terminer
- [ ] All AC ids above have evidence
- [ ] Reuse decision recorded in `notes.md` (if new helpers)
- [ ] `npm --prefix frontend test`, `npm --prefix frontend run lint`, `npm --prefix frontend run build`, `npm --prefix frontend run e2e`, `node tools/areas-check.mjs` verts
- [ ] Visual evidence if fidelity ≠ none (evidence/visual.md + shots vs refs)
- [ ] Named skills (brief/project) applied — noted in task notes

## Gate
- [x] Human approved plan (Go) — gate: Go — /forge, 2026-12-03

## Notes
- means: zone `kitchen` (prévue depuis le 2026-11-27) avec son propre domaine `kitchen/state/cooking/` qui lit `GET /api/recipes/{id}` — because la règle des zones interdit d'importer la zone recipes, et l'écran de cuisine est un parcours à part.
- means: Screen Wake Lock API derrière un contrat du projet, dans un seul fichier (`data/` du domaine kitchen) — because une technologie du navigateur a une seule porte (architecture.md § 2).
- assumption: liste d'ingrédients simple, sans cases à cocher — la première version reste simple.
- assumption: « Cuisiner » devient l'action principale de la fiche ; « Modifier » et « Supprimer » restent dans la barre, en secondaire.
- assumption: pas d'appel serveur nouveau ; la recette est lue une fois à l'ouverture du mode cuisine.
