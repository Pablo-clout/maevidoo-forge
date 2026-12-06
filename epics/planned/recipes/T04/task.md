# Task: Ne plus perdre une photo ni un texte saisis pendant un envoi sur la fiche et le formulaire

## Meta
- status: in_progress
- type: bug
- ceremony: standard
- ceremony_reason: auto — corrige deux écrans en service (fiche, formulaire) ; pas de migration, pas de contrat d'API changé, pas de référence visuelle
- ceremony_override: none
- depends_on: []
- areas: [recipes]
- product_class: standard
- orient: done
- brief_source: [epics/sweeps/code-2026-12-04.md]

## Goal
Demande de Pablo : « continue » (2026-12-06, après la proposition « le lot B-2 quand tu veux »), soit `/forge fix batch B-2 of epics/sweeps/code-2026-12-04.md` :
- **C-2 (Moyenne)** — « Une photo choisie après un envoi incertain n'est jamais envoyée, mais « Photo ajoutée » est annoncé » (`recipes.facade.impl.ts:163-168`, marqueur `unconfirmedAdd` lié à la recette et jamais effacé).
- **C-3 (Moyenne)** — « Ce qui est tapé pendant un enregistrement est perdu quand il réussit » (`form-recipe.html:131`, `edit-container.ts:126-131`, `new-container.ts:63-67`, `release()`).

## Boundary / non-goals
- Pas de brouillon local du formulaire (idée séparée `brouillon-local-du-formulaire-de-recette`).
- Pas de changement du backend ni du contrat d'API.
- Le « Réessayer » d'une photo garde son comportement (regarder d'abord si l'envoi incertain a été enregistré, pour ne pas créer de doublon).

## Acceptance criteria

| Id | Behaviour | Evidence |
|----|-----------|----------|
| AC-1 | Après un ajout de photo dont l'issue est inconnue (réponse perdue et relecture impossible), choisir une **autre** photo l'envoie vraiment ; « Photo ajoutée » n'est annoncé que si cette photo-là est enregistrée. | spec de la façade : second `savePhoto` avec une autre image → `addPhoto` appelé |
| AC-2 | « Réessayer » sur la photo dont l'issue est inconnue regarde d'abord la recette et ne renvoie pas la photo si elle est déjà enregistrée (pas de doublon), comme aujourd'hui. | spec existante + spec : même image → pas de second envoi si la recette a plus de photos |
| AC-3 | Le marqueur d'envoi incertain ne survit pas à l'ouverture d'une autre recette ni à une relecture réussie de la recette. | spec de la façade (`select` / `reset` / relecture) |
| AC-4 | Sur le formulaire (nouvelle recette et modification), ce qui est tapé ou modifié pendant qu'un enregistrement est en cours n'est jamais perdu sans prévenir : soit les champs ne sont pas modifiables pendant l'envoi, soit la modification faite pendant l'envoi est gardée sur le formulaire avec la possibilité de l'enregistrer. | spec des conteneurs Nouvelle / Modifier : modification pendant un envoi qui réussit |
| AC-5 | Les parcours actuels restent : enregistrer sans rien taper pendant l'envoi quitte vers la fiche comme aujourd'hui ; la garde de sortie demande toujours avant de perdre une saisie ; conflit 409 et erreurs de champ inchangés. | specs existantes vertes ; e2e recettes verts |

## Shared shapes
- Une seule tâche.

## Touches
- Une seule tâche.

## For the owner
- 

## Load
- `epics/sweeps/code-2026-12-04.md` § C-2 et § C-3 — la demande, lignes et façon de vérifier
- `docs/code-ledger/recipes.md` — registre de la zone (C-2, C-3 ; réserve à nettoyer en passant)
- `forge/packs/angular/rules/architecture.md` — façade / conteneurs / vues
- `forge/packs/angular/rules/coding-standard.md` — code Angular
- `node forge/packs/core/tools/backlog.mjs show photos/T02` — décisions des photos (relecture après un envoi incertain, pas de doublon)
- `docs/vision.md` § priorités — « ne jamais perdre de recette »
- left out: packs Java (pas de backend)

## Reuse / prior art
- Already exists?: yes — `reread`, `unconfirmedAdd`, `lastPicked`, `release()`, `inputGuard`
- Candidate paths: `frontend/src/app/recipes/state/recipes/facade/recipes.facade.impl.ts`, `detail/detail-container.ts`, `form/form-recipe.ts|html`, `edit/edit-container.ts`, `new/new-container.ts`, `form/input-guard.ts`

## Visual (UI only)
- visual_fidelity: none
- viewports: [360, 390, 1280]
- interaction_states: [saving, success, error]

## DoD
- [ ] All AC ids above have evidence
- [ ] Ledger entries C-2 and C-3 marked fixed at close

## Gate
- [x] Human approved plan (Go) — gate: Go — /forge (Pablo : « continue », 2026-12-06 18:41 Paris)

## Notes
- assumption: pour AC-4, l'auteur choisit la voie la plus simple qui ne perd rien (champs en lecture seule pendant l'envoi est acceptable) et l'écrit dans notes.md.
