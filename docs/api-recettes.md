# API des recettes — contrat HTTP

> Contrat entre l'API Spring (`backend/`) et l'app Angular (`frontend/`). Écrit au plan de la feature recettes (2026-12-01) ; il change avec le code, par une tâche qui touche les deux côtés.

**Contrat HTTP de l'API recettes** — T02 le consomme ; aucun champ n'est renommé ni ajouté sans passer par main.

Base : `/api/recettes`, JSON UTF-8, noms de champs en français camelCase. Dates : chaînes ISO-8601 UTC (`2026-12-01T09:38:47Z`), fraction de seconde facultative, tronquées à la milliseconde. Pas de CORS : le front passe par le proxy de dev (`/api` → `http://localhost:8080`).
- `quantite` : un nombre JSON simple, jamais en notation scientifique ni avec des zéros de fin (`0.5`, pas `5E-1` ni `0.500`) ; le front envoie un nombre arrondi à 3 décimales.
- `portions`, `version` : entiers JSON stricts, sans conversion (`2.5`, `"4"` → 400).
- Longueurs comptées en unités UTF-16 (`String.length()` en Java, `.length` en JS), après retrait des blancs autour.
- Champs inconnus dans une requête (`id`, `creeeLe`, `version` dans un POST…) : ignorés, jamais un 400.
- `Location` : relatif (`/api/recettes/42`) ; le front ouvre la recette créée par `id` du corps, il ne lit pas `Location`.
- Id non numérique dans le chemin → 404, comme un id inconnu.
- Erreurs : `type` vaut `about:blank` ; le front ne se fie qu'au `status` (le proxy de dev peut répondre 502/504 en texte brut).
- `erreurs[].champ` : `titre`, `portions`, `version`, `ingredients`, `etapes` (liste vide ou trop longue), `ingredients[i].nom|quantite|unite`, `etapes[i].texte` ; `i` = l'index dans le tableau **envoyé**.

```ts
// Réponses
type RecetteResume = { id: number; titre: string; portions: number; modifieeLe: string };
type Ingredient    = { quantite: number | null; unite: string | null; nom: string };
type Etape         = { texte: string };
type Recette = {
  id: number; titre: string; portions: number;
  ingredients: Ingredient[];   // ordre de saisie
  etapes: Etape[];             // ordre de saisie
  version: number;             // verrou optimiste, 0 à la création
  creeeLe: string; modifieeLe: string;
};
// Corps des requêtes
type RecetteSaisie = { titre: string; portions: number; ingredients: Ingredient[]; etapes: Etape[] };
type RecetteModification = RecetteSaisie & { version: number };
// Erreur (RFC 9457, Content-Type application/problem+json)
type Erreur = { type: string; title: string; status: number; detail?: string;
                code: string;   // recette_introuvable (404), version_perimee (409), saisie_invalide (400), requete_illisible (400), erreur_interne (500)
                erreurs?: { champ: string; code: string; message: string }[] };   // 400 seulement ; champ = "titre", "portions", "ingredients[2].nom", "etapes[0].texte"
```

| Méthode | Chemin | Corps | Succès | Échecs |
|---------|--------|-------|--------|--------|
| GET | `/api/recettes` | — | 200 `RecetteResume[]` (tri par titre, casse et accents ignorés) | — |
| GET | `/api/recettes/{id}` | — | 200 `Recette` | 404 `Erreur` |
| POST | `/api/recettes` | `RecetteSaisie` | 201 `Recette`, `Location` | 400 `Erreur` |
| PUT | `/api/recettes/{id}` | `RecetteModification` | 200 `Recette` | 400, 404, 409 `Erreur` |
| DELETE | `/api/recettes/{id}` | — | 204 | 404 `Erreur` |

Limites (les mêmes des deux côtés) : titre 1..120 caractères ; portions entier 1..100 ; 1..100 ingrédients ; nom 1..120 ; quantité > 0, ≤ 1 000 000, 3 décimales au plus, ou nulle ; unité 0..20 (vide → nulle) ; 1..100 étapes ; texte d'étape 1..2 000. Chaque erreur de champ porte un `code` stable : `obligatoire`, `trop_long`, `hors_limites`, `trop_de_decimales`, `liste_vide`, `liste_trop_longue`, `format`, `conflit`. `message` et `title`/`detail` viennent de `messages.properties` (français, lisibles par la personne : « Le titre est obligatoire. ») ; aucun texte en dur dans le code Java. Le front affiche ses propres textes d'après `code` (celui de l'erreur et celui de chaque champ) et ne montre jamais `message`, `title` ni `detail` ; ceux-ci servent aux journaux et aux autres clients.

Paquets Java : la classe d'application est `app.maevidoo.MaevidooApplication` ; toute autre classe est dans `app.maevidoo.commun` (partagé : format d'erreur, horloge, configuration) ou `app.maevidoo.recettes` (zone) ; `FrontieresZonesTest` est dans `backend/src/test/java/app/maevidoo/`. Aucun autre paquet. Migrations : `backend/src/main/resources/db/migration/V<n>__<zone>_<quoi>.sql`.
