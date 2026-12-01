# Review: recettes/T01

Revue de fin du 2026-12-01, paquet `../evidence/review-run.diff` (feadd92..6855dcd), cérémonie governed. Lentilles lancées : demande, cas réels, jointures, architecture, sécurité, parcours, UI. Ignorées : correctness, dry (pas de signal).

## End review

### Request (light tester) — verdict: pass
Tous les AC de T01 et T02 contrôlés contre l'API réelle (copie propre, ports 8091/4291, 360×740) : rencontrés, sauf AC-10/AC-11 de T02 et les preuves rouges non relancés (port 4200 réservé ; preuves notées par les auteurs).
| # | Severity | Blocks merge? | For | Task | Finding | Evidence |
|---|----------|---------------|-----|------|---------|----------|
| Q1 | Low | no | code | T02 | « Réessayer » sur la liste laisse le focus sur `<body>` ; la fiche et la modification le remettent au h1 (règle de `focus-arrivee.ts`). | `liste/liste-container.ts:10` vs `fiche-container.ts:72-76` |
Suggestions sans sévérité : un 400 de type JSON ne liste que ce champ ; route inconnue/405/415 → `requete_illisible` ; « Réessayer » montre la liste en cache sans état de chargement.

### Real life (adversary) — verdict: pass
| # | Severity | Blocks merge? | For | Task | Finding | Evidence |
|---|----------|---------------|-----|------|---------|----------|
| R1 | Medium | no | code | T02 | Un enregistrement qui se termine après que la personne a quitté le formulaire agit encore : navigation vers la fiche après « Quitter », et sur un nouveau formulaire « Enregistrer » reste bloqué puis une fenêtre « Quitter sans enregistrer ? » non demandée apparaît — « Quitter » y perd la deuxième recette (AC-7). Même schéma pour PUT et DELETE. Correct : un conteneur détruit ne navigue plus (DestroyRef), le statut d'enregistrement ne bloque pas un nouveau formulaire. | Playwright, POST retardé 4 s ; `nouvelle-container.ts` `enregistrer()`, `recettes.facade.impl.ts` `save()` |
| R2 | Medium | no | human | seam | Réessayer après une réponse perdue crée la recette en double (POST arrivé, réponse perdue, « Réessayez », deux « Tarte »). Options : clé d'idempotence sur POST (changement de contrat) ou message qui dit que la recette est peut-être déjà enregistrée. | Playwright `route.abort('connectionreset')` ; `RecetteService.creer` |
| R3 | Low | no | human | T01 | L'API sans connexion écoute sur toutes les interfaces (0.0.0.0:8080) : n'importe qui sur le même Wi-Fi peut lire, modifier, supprimer. Recommandé : `server.address=127.0.0.1` jusqu'à la tâche de connexion. | `application.properties` |
Vérifié correct : verrou optimiste (409 concurrent), double appui, pas d'appel inter-sites possible, erreurs sans trace, ids invalides → 404, validation avant écriture, cascade à la suppression, navigation arrière, beforeunload.

### Seams (whole-change) — verdict: pass
| # | Severity | Blocks merge? | For | Task | Finding | Evidence |
|---|----------|---------------|-----|------|---------|----------|
| S1 | Low | no | human | seam | La migration des recettes est rangée dans le code partagé (`backend/src/main/resources/` entier) alors que le handoff T01 la donnait à la zone ; `--changed` signale alors les 4 zones. Trop large, ne rate rien. | `areas.json:3,8` vs T01 notes |
| S2 | Low | no | human | seam | La règle d'import Java est tenue deux fois (ArchUnit par paquet avec sa liste `ZONES`, `areas-check` par chemin) : deux listes à tenir quand une zone back s'ajoute ; ArchUnit échoue fort si elles divergent. | `FrontieresZonesTest.java:27` vs `tools/areas-check.mjs:118,135` |
| S3 | Low | no | code | T02 | Le helper de test garde sa propre copie de la table de routes (sans `title`, focus, providers). | `ecrans.testing.ts:20-26` vs `recettes.routes.ts:7-29` |
Vérifié correct : contrat HTTP contre l'API lancée (201, Location relatif, 400 avec chemins et codes, 409, 404 id non numérique, 204) ; front réel contre API réelle à 360 px (0,125 kg, 409, supprimée entre-temps, /recettes/abc) ; DTO et limites identiques ; areas-check sur le dépôt complet OK.

### Architecture — verdict: pass
| # | Severity | Blocks merge? | For | Task | Finding | Evidence |
|---|----------|---------------|-----|------|---------|----------|
| A1 | Medium | no | code | T02 | La dérogation de montage (`estMontage`) laisse passer tout `import()` dynamique de `app.routes.ts` vers n'importe quel fichier d'une zone (store, repository), et n'est jamais comptée. Fix : n'accepter que `./<zone>/<zone>.routes` pour une zone de `carte.zones`, dans la fonction partagée ; afficher le nombre de montages. | eslint --stdin sur app.routes.ts avec `import('./recettes/state/recettes/store/recettes.store')` → exit 0 ; `tools/areas-check.mjs` l.86-94, `frontend/eslint/regles-maevidoo.mjs` l.38 |
| A2 | Medium | no | human | T02 | Montage des zones : règle codée (recommandé, une fois resserrée) ou entrées du registre d'exceptions ? `areas.md` § 1 veut chaque exception écrite et comptée. Si règle : l'écrire dans `forge/project.md` notes. | `areas.json` exceptions [] ; T02 notes |
| A3 | Low | no | code | T01 | Les exceptions métier portent `HttpStatus` (spring-web) : le service dépend du HTTP. Fix : code stable seulement, statut mappé dans `GestionnaireErreurs`. | `commun/ErreurApiException.java` l.3,13 |
| A4 | Low | no | code | seam | Frontière tracée en trois endroits : ESLint suppose que tout `@app/…` est `libs/` (areas-check lit tsconfig) ; ArchUnit a sa liste `ZONES` et ignore le registre. | `regles-maevidoo.mjs` l.17-21 ; `FrontieresZonesTest.java` l.27 |
| A5 | Low | no | code | T02 | `modification-container.ts` importe des helpers de `fiche-container.ts` ; à ranger dans `fiche/etats-chargement.ts`. | l.19 ; l.21-31 |
| A6 | Low | no | code | T02 | Commentaire de durée de vie faux dans `recettes.providers.ts` l.8 ; `core/i18n/transloco-test.ts` hors convention `*.testing.ts`. | |
Vérifié correct : carte = forme du plan, registre vide, lint et areas-check verts, façades/stores/data selon le blueprint, une porte par technologie, Java en couches (contrôleur mince, transactions au service, Clock injectée).

### Security — verdict: fail
Base construite depuis les migrations (copie de `backend/`, H2 jetable, port 18080) ; endpoints appelés sans identifiants.
| # | Severity | Blocks merge? | For | Task | Finding | Evidence |
|---|----------|---------------|-----|------|---------|----------|
| X1 | High | yes | code | T01 | Une quantité à très grand exposant (`1e1000000000`) donne 500, ou bloque un thread pendant des minutes : `normaliser()` (`setScale(0)`, l.58) est appelé avant/malgré le refus de plage (l.149). Casse AC-6 et AC-7 ; déni de service sans connexion, aussi sur PUT. Fix : vérifier la plage avant de normaliser + test `1e1000000000` → 400. | curl : 500 `ArithmeticException` ; `1e10000000` → 400 en 11 s ; `1e100000000` → pas de réponse après 120 s, JVM ~93 % CPU |
| X2 | Low | no | code | T01 | Au-delà de 100 entrées, chaque entrée est encore vérifiée : 200 000 ingrédients vides → réponse de 24 Mo. Fix : arrêter après `liste_trop_longue`. | 800 Ko → 400 en 1,2 s, 24 Mo |
| X3 | Low → Medium (accord avec la lentille cas réels R3) | no | human | T01 | API sans connexion à l'écoute sur toutes les interfaces ; pas de contrôle de l'en-tête Host. Décision à prendre : `server.address=127.0.0.1` jusqu'aux comptes. | `application.properties` ; pas de CORS, 415 sur text/plain |
| X4 | Low | no | human | T02 | `npm audit` : 7 modérées, toutes outils de dev (minimatch via typescript-eslint, lint seulement) ; `--omit=dev` : 0. | |
Vérifié correct : erreurs sans trace, pas de console H2 ni actuator, pas d'injection (JPQL paramétré, id vérifié), pas d'assignation de masse, pas d'innerHTML/stockage local, `<script>` rendu en texte, pas de secret.

## Mend
- X1 (High) → fixed (155dbe0) : plage vérifiée avant `normaliser` ; tests POST et PUT `1e1000000000` → 400. 
- X2 (Low) → fixed : un seul `liste_trop_longue` au-delà de 100 entrées.
- X3/R3 (Medium, human) → decided for you : l'API n'écoute que sur 127.0.0.1 (undo : retirer `server.address`).
- R2 (Medium, human) → pour le propriétaire : doublon après une réponse perdue.
- A3, S2, A4 (Low) → follow-ups.
- Contrôles complets après les corrections (7d6ef84) : backend 56 tests verts, front 87, lint, build, e2e 2/2, areas-check, frontières.

## Re-check (governed)
- X1 : fixed — 400 `saisie_invalide` en 0,01–0,09 s sur POST et PUT pour 1e1000000000, -1e1000000000, 1e10000000, 1e-1000000000, 1E+2147483647 ; recette inchangée après PUT refusé.
