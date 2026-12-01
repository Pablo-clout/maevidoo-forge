# Task: API des recettes (Spring Boot) — créer, lire, modifier, supprimer

## Meta
- status: in_progress
- type: feature
- ceremony: governed
- ceremony_reason: nouvelle application Java (structure sous le pack java : nouveau domaine, nouvelles bibliothèques) + première migration de base → governed (Go avant la construction, lentilles architecture et sécurité, une re-vérification)
- ceremony_override: none
- depends_on: []
- areas: [api]   <!-- la zone produit est « recettes » ; ici le mot nomme la part des fichiers : backend/ -->
- product_class: complex
- orient: done
- brief_source: []

## Goal
Demande de Pablo (2026-12-01) : « Recettes : créer, modifier, supprimer » — « Je pose le squelette Angular + Spring, la carte des zones, puis la première zone : ajouter, voir, modifier et supprimer une recette sur mobile. »
Cette tâche : le squelette Spring et la partie serveur de la zone recettes — l'API REST que l'écran (T02) appelle, avec ses données gardées en base.

## Boundary / non-goals
- Pas de photo, pas de compte ni de connexion, pas de catégories ni de recherche (voir `../feature.md` § Decisions).
- Rien sous `frontend/`, `tools/`, `areas.json`, `forge/`, ni le `.gitignore` racine : c'est T02 ou main. Les fichiers ignorés du backend vont dans `backend/.gitignore`.
- Pas de base de production (PostgreSQL, hébergement) : H2 seulement.

## Acceptance criteria

| Id | Behaviour | Evidence |
|----|-----------|----------|
| AC-1 | `mvn -f backend/pom.xml verify` passe sur une copie neuve du dépôt (Java 21), et `mvn -f backend/pom.xml spring-boot:run` sert l'API sur le port 8080, base H2 en fichier sous `backend/data/` (ignoré par `backend/.gitignore`) créée par les migrations Flyway. | sortie des deux commandes ; `curl localhost:8080/api/recettes` → `[]` |
| AC-10 | Une recette créée est toujours là, identique, après l'arrêt puis le redémarrage de l'API sur la même base en fichier. | étape notée dans `notes.md` : POST, arrêt, `spring-boot:run`, GET identique |
| AC-2 | `POST /api/recettes` avec une saisie valide crée la recette : 201, en-tête `Location: /api/recettes/{id}`, corps = la recette (forme § Shared shapes) avec `version` 0 et les dates. Ingrédients et étapes gardent l'ordre envoyé. | test d'intégration MockMvc |
| AC-3 | `GET /api/recettes` rend le résumé de toutes les recettes, triées par titre sans tenir compte de la casse ni des accents ; `GET /api/recettes/{id}` rend la recette complète ; id inconnu ou non numérique (`/api/recettes/abc`) → 404 au format erreur, sur toutes les méthodes. | tests d'intégration |
| AC-4 | `PUT /api/recettes/{id}` avec la `version` lue remplace titre, portions, ingrédients et étapes, incrémente `version` et `modifieeLe` ; avec une `version` dépassée → 409 et rien n'est modifié ; id inconnu → 404. | tests d'intégration, dont deux mises à jour concurrentes avec la même version |
| AC-5 | `DELETE /api/recettes/{id}` → 204 et la recette ne revient plus ni dans la liste ni par son id ; id inconnu → 404. | test d'intégration |
| AC-6 | Une saisie invalide (titre vide ou blanc, titre > 120, portions hors 1..100, aucun ingrédient ou aucune étape, plus de 100 ingrédients ou étapes, nom d'ingrédient vide ou > 120, quantité ≤ 0 ou > 1 000 000 ou plus de 3 décimales, unité > 20, texte d'étape vide ou > 2 000, JSON illisible) → 400 au format erreur avec un message par champ fautif ; rien n'est écrit. Les blancs autour du titre, des noms, unités et textes sont retirés avant validation et enregistrement. | tests des cas limites : valeur maximale acceptée, maximale + 1 refusée ; `portions` à `2.5` ou `"4"` refusées, `version` absente d'un PUT refusée |
| AC-11 | Aucun texte destiné à la personne n'est en dur dans le code Java : messages d'erreur, `title` et `detail` viennent de `messages.properties` par leur clé. | test qui vérifie que chaque clé utilisée existe dans `messages.properties` ; relecture du diff |
| AC-7 | Aucune réponse d'erreur ne contient de trace de pile ni de nom de classe ; une erreur inattendue → 500 au format erreur avec un message générique. | test d'intégration |
| AC-8 | La règle d'import des zones est tenue par un test : une classe de `app.maevidoo.<zone>` n'importe que sa zone, `app.maevidoo.commun` et des bibliothèques ; `app.maevidoo.commun` n'importe aucune zone. Le test échoue sur une violation volontaire (preuve faite une fois, non commitée). | `FrontieresZonesTest` (ArchUnit) vert ; la preuve rouge notée dans `notes.md` |
| AC-9 | `mvn -f backend/pom.xml test -Dtest='app/maevidoo/recettes/**/*' -Dsurefire.failIfNoSpecifiedTests=false` ne lance que les tests de la zone recettes (tous les tests sont des `*Test` lancés par surefire ; pas de failsafe). | sortie de la commande (nombre de tests) |

## Shared shapes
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

## Touches
- T02 : le contrat HTTP ci-dessus ; T02 écrit `areas.json`, qui nomme les chemins de `backend/` donnés ici (paquets, migrations). T01 ne touche pas `areas.json`.
- alone: l'API répond à `curl` ; aucun écran ne change pour une personne. Sans T02, `areas.check` et `areas.changed` de `forge/project.md` échouent (pas de `areas.json` ni de `tools/`) et la moitié npm des commandes aussi : l'auteur lance seulement la moitié Maven de chaque commande ; main lance les commandes entières quand les deux ont atterri.

## For the owner
- Photos, connexion, saisie des ingrédients : trois questions posées à Pablo sur des cartes. En attendant, la tâche construit sans photo, sans connexion, avec des ingrédients structurés (`../feature.md` § Decisions, chacune avec son undo).
- Suppression sans `version` : une recette modifiée sur un autre appareil est supprimée quand même. Risque accepté (une seule personne) ; undo : ajouter `?version=` au DELETE et répondre 409.
- Base de production (PostgreSQL ou autre) : à décider avant toute mise en ligne ; le SQL des migrations reste portable.

## Load
- `forge/packs/java/personas/architect.md` — pack java, nouveau backend (stack, hors budget)
- `forge/packs/java/rules/architecture.md` — couches, erreurs d'API, TDD (stack, hors budget)
- `forge/packs/java/rules/coding-standard.md` — sources Java/Spring (stack, hors budget)
- `forge/packs/java/rules/library-first.md` — nouvelles dépendances Maven (stack, hors budget)
- `forge/packs/core/rules/areas.md` § 1, § 2, § 3 — `areas.decision: mapped`, première zone
- `forge/packs/core/rules/areas-split.md` § Back end — la règle d'import côté serveur
- `forge/packs/core/rules/code-discipline.md` — tâche governed
- `../feature.md` § Decisions & risks — les décisions qui lient les deux tâches
- `docs/vision.md` § 2 — « on ne perd jamais une recette ni une saisie »
- left out: `forge/packs/core/personas/review-checklist.md` (relu en fin de tâche, pas avant)

## Reuse / prior art
- Already exists?: no — dépôt sans code (`ls` : AGENTS.md, README.md, docs, epics, forge)
- Candidate paths: —

## Visual (UI only)
- visual_fidelity: none

## DoD
- [ ] Dépendances approuvées par cette tâche (library-first) : Spring Boot (web, validation, data-jpa, test), Flyway, H2, ArchUnit, AssertJ/JUnit 5 — la dernière version stable de chacune ; rien d'autre sans le dire dans le handoff
- [ ] `backend/data/`, `backend/target/` dans `.gitignore`
- [ ] All AC ids above have evidence
- [ ] Reuse decision recorded in `notes.md` (if new helpers)
- [ ] Tests / commands evidenced
- [ ] `exposes:` dans le handoff : la commande de test, de lancement et de frontière telles qu'elles marchent vraiment

## Gate
- [x] Human approved plan (Go) — gate: Go — /forge, 2026-12-01 (Pablo : « ok go ! »)

## Notes
- means: transactions au niveau du service, entités JPA ≠ DTO (records), `Clock` injectée pour `creeeLe`/`modifieeLe` — because pack java coding-standard.
- means: pas de pagination sur `GET /api/recettes` — because une personne seule a quelques centaines de recettes au plus ; le résumé ne charge ni ingrédients ni étapes. assumption: à revoir avec la recherche (zone catalogue).
