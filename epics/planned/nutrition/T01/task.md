# Task: API de composition nutritionnelle (Ciqual, rapprochement, choix retenus)

## Meta
- status: in_progress
- type: feature
- ceremony: governed
- ceremony_reason: auto — une migration (nouvelle table) et un nouveau contrat d'API public ; worker_tier fast
- ceremony_override: none
- depends_on: []
- areas: [nutrition, recipes, shared:backend]   # recipes : imports de TextFold déplacé dans common
- product_class: standard
- orient: done
- brief_source: []

## Goal
- Pablo : « calculer la composition nutritionnelle du plat (glucides, protéines, sucres, lipides, etc.) » (vision § 3), d'abord « depuis les ingrédients déjà saisis », avec la table Ciqual, un rapprochement « automatique, corrigeable », la correction « retenue pour toutes tes recettes » (cartes du 2026-12-03).
- Cette tâche : le côté API, selon [docs/api-nutrition.md](../../../../docs/api-nutrition.md).

## Boundary / non-goals
- Pas d'écran (T02). Pas de photo. Pas de lecture des recettes depuis la zone nutrition.
- Pas de vitamines ni minéraux dans la réponse.

## Acceptance criteria

| Id | Behaviour | Evidence |
|----|-----------|----------|
| AC-1 | `node tools/ciqual-import.mjs` lit `tools/data/ciqual-2025.xlsx` et écrit `backend/src/main/resources/nutrition/ciqual-2025.csv` : une ligne par aliment (3 484), code, nom (retours à la ligne remplacés par une espace, virgules gardées), et les 8 valeurs pour 100 g (énergie kcal UE 1169/2011, protéines N x Jones, glucides, sucres, lipides, AG saturés, fibres, sel), `traces`/`< x`/`-` gardés tels quels. Relancé, il écrit le même fichier, octet pour octet. Node sans dépendance. | commande lancée deux fois + `cmp` ; test Java sur le nombre de lignes et 3 aliments connus (`9436` farine T55, `16400` beurre doux, `31016` sucre blanc) |
| AC-2 | `POST /api/nutrition/composition` renvoie le `Composition` du contrat : par ingrédient l'aliment retenu, `matchedBy`, `grams`, `weight` ; `total` = Σ valeur/100 × grammes des ingrédients comptés ; `perServing` = total ÷ `servings` ; arrondis du contrat. | test d'API : une recette « 250 g farine, 100 g sucre, 2 oeufs, 1 pincée de sel, 1 c. à soupe d'huile d'olive, 1 bouquet de persil » pour 4 portions, valeurs attendues recalculées dans le test depuis le CSV |
| AC-3 | Poids : `g`/`kg`/`mg` → `exact` ; `ml`/`cl`/`dl`/`l` (1 g/ml), cuillères, pincée et autres unités du fichier des unités → `estimated` ; sans unité → poids typique d'une pièce de l'aliment compté (fichier des pièces indexé par code Ciqual) s'il est connu (`estimated`) ; sinon `unknown`, `grams: null`, non compté. Unités reconnues pliées (`TextFold`), pluriel et points tolérés (`c. à soupe`, `cuillères à soupe`, `cs`, `càs`). Les poids sont dans des fichiers de données `backend/src/main/resources/nutrition/`. | tests unitaires de la conversion |
| AC-4 | Rapprochement automatique : un nom présent dans le fichier des aliments par défaut (au moins 60 ingrédients courants : farine, sucre, beurre, oeuf, lait, crème, huile d'olive, sel, poivre, oignon, ail, tomate, pomme de terre, carotte, riz, pâtes, chocolat…) prend cet aliment ; sinon l'aliment dont le nom plié commence par les mots de l'ingrédient (pluriel `s`/`x` toléré ; articles `de`/`d'`/`du`/`des`/`le`/`la`/`l'`/`les` en tête et texte entre parenthèses ignorés), préférant `cru`, puis le nom le plus court, puis le plus petit code ; sinon `none`. Le nom d'une recette est du texte libre (1..120). | tests unitaires : `oeufs` → `Oeuf, cru` ; `Farine` → code par défaut ; `quinoa` → un aliment quinoa ; `zzz` → `none` |
| AC-5 | `PUT /api/nutrition/choices` retient l'aliment choisi pour le nom plié ; ensuite `composition` renvoie cet aliment avec `matchedBy: chosen`, pour toute recette ; `DELETE /api/nutrition/choices?ingredient=` revient à l'automatique (204, même sans choix). Code inconnu → 400 `foodCode`/`format`. Stocké dans une table créée par une migration Flyway `V4__nutrition_ingredient_choice.sql`. | test d'API PUT → POST → DELETE → POST ; test de la migration sur base vide |
| AC-6 | `GET /api/nutrition/foods?q=` : recherche du contrat (tous les mots, accents ignorés, ordre du contrat), paginée ; `q` absent/vide → 400 `required`, > 100 → `too_long`. | test d'API |
| AC-7 | Entrées invalides de `composition` → 400 `invalid_input` avec les champs et codes du contrat (mêmes limites qu'une recette). | test d'API paramétré |
| AC-8 | Découpage `app.maevidoo.nutrition.{api,business,data,service}` ; codes d'erreur en enum (pas de chaîne magique) ; aucun texte lisible en dur (messages dans `messages.properties`) ; `ZoneBordersTest` connaît la zone `nutrition` et passe ; `LayerBordersTest` passe ; `node tools/areas-check.mjs` passe. | `mvn -q -f backend/pom.xml verify` ; `node tools/areas-check.mjs` |

## Shared shapes
- Le contrat HTTP complet : [docs/api-nutrition.md](../../../../docs/api-nutrition.md) — T02 le lit. **Figé pendant la construction** : ne pas l'éditer ; un écart nécessaire est une question au plan.
- `app.maevidoo.common.business.TextFold.fold(String)` (déplacé de `recipes.data`, règles inchangées) — les recettes l'importent depuis `common` (TitleSortKey, SearchText, RecipeSpecifications ou ce qui l'utilise, et leurs tests).

## Touches
- T02 appelle les 4 routes du contrat. Rien d'autre en commun (T01 = `backend/` + `tools/`, T02 = `frontend/`).
- alone: rien ne change pour l'utilisateur (aucun écran n'appelle l'API) ; la recherche et le tri des recettes rendent les mêmes résultats (tests recettes existants verts).
- `areas.json` : n'est pas édité par cette tâche (écrit au plan).

## For the owner
- Ingrédients sans poids : carte en attente ; le code estime (recommandé). Undo : `estimated` → `unknown`.
- Le choix d'aliment par défaut de chaque ingrédient courant (ex. « lait » → demi-écrémé, « crème » → crème fraîche épaisse 30 %) est une décision de l'auteur, listée dans le fichier ; Pablo peut corriger à l'écran.

## Load
- forge/packs/java/rules/architecture.md — nouvelle zone, découpage api/business/data/service
- forge/packs/java/rules/coding-standard.md — code Java
- docs/api-nutrition.md — le contrat à tenir
- docs/api-recipes.md § Limits, Java packages, migrations — conventions reprises
- backend/src/main/java/app/maevidoo/recipes/ (controller, validator, error code, ErrorHandler de common) — le modèle à suivre
- backend/src/test/java/app/maevidoo/ZoneBordersTest.java — la zone à ajouter
- left out: forge/packs/java/rules/library-first.md (aucune nouvelle bibliothèque attendue : CSV lu à la main, import en Node sans dépendance)

## Reuse / prior art
- Already exists?: no
- Candidate paths: `common.business.PageQuery`, `common.api.PageResult`, `common.business.InvalidInputException`/`FieldError`, `common.service.ErrorHandler`, `recipes.business.RecipeValidator` (limites d'un ingrédient), `recipes.data.TextFold`.

## Visual (UI only)
- visual_fidelity: none

## DoD
- [ ] All AC ids above have evidence
- [ ] Reuse decision recorded in `notes.md`
- [ ] Tests / commands evidenced (`mvn verify`, `areas-check`)
- [ ] Attribution Ciqual dans `backend/src/main/resources/nutrition/README.md` (le CSV n'a qu'une ligne d'en-tête de colonnes)

## Gate
- [x] Human approved plan (Go) — gate: Go — carte de Pablo, 2026-12-03

## Notes
- means: CSV généré depuis le xlsx et chargé en mémoire au démarrage (3 484 lignes) — because la table ne change qu'à une nouvelle version Ciqual ; pas de base pour 300 ko de données en lecture seule.
- assumption: `traces` et `< x` comptent 0 ; `-` compte 0 et rend le nutriment `complete: false` — la table ne donne pas mieux.
- assumption: protéines = « N x facteur de Jones » (la valeur réglementaire de Ciqual).
