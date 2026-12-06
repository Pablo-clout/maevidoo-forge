# Registre du code — whole (maevidoo-forge)

> Ce que `/forge-code-sweep` a trouvé **sur l'ensemble** (système et données), qui n'appartient à aucune zone seule. Mode d'emploi : voir l'en-tête de `docs/code-ledger/recipes.md`.

## Important

### C-6 · Moyenne — `reset` efface la seule base qui existe, et des commandes Forge le lancent seules
- kind: debt · size: S
- where: `forge/project.md:26` (`rm -rf backend/data`); `backend/src/main/resources/application.properties:8` (seule base, chemin relatif); `forge/packs/core/tools/regression.mjs:158-164`; `/forge-sweep` § 0, `/forge-ux-sweep`, `/forge-chaos-sweep`; lentille sécurité (`forge/packs/core/rules/execution-contract.md:127`); racine `data/` non ignorée par git
- check: `grep -n reset forge/project.md`; `git check-ignore data/maevidoo.mv.db; echo $?` → 1
- status: deferred 2026-12-06 — Pablo : `backend/data` ne contient que les données initiales de l'app, pas de vraies recettes ; `reset` peut l'effacer
- first seen: 2026-12-04 · last seen: 2026-12-06
- reopens when: l'app sert de vrai livre de recettes (base et hébergement décidés), ou une vraie recette est saisie dans `backend/data`

### C-7 · Moyenne — Rien n'est vérifié avant une fusion, et les parcours e2e ne sont dans aucune commande courante
- kind: debt · size: S
- where: pas de `.github/workflows/`, pas de hook git ; `forge/project.md:22` (`test` sans lint, `areas-check`, e2e); `frontend/package.json` sans `engines`
- check: `ls .github .git/hooks`
- status: fixed 75c1eae (ci/T01) — Pablo : « égal » ; choisi : un workflow GitHub Actions (visible sur chaque PR, rien à installer sur sa machine ; annuler : supprimer le workflow et mettre un hook `pre-push`)
- first seen: 2026-12-04 · last seen: 2026-12-04

### P-1 · Proposition — Un contrat d'API écrit une fois, par le backend, lu par le front
- kind: proposal · size: M
- where: `recipes.dto.ts:60`, `cooking.dto.ts:41`, `composition.dto.ts:69`; trois mappers d'erreur; `frontend/e2e/{recipes,kitchen,nutrition}/api-simulated.ts`; `recipes.model.ts:132` (`LIMITS`)
- check: `grep -rn "localhost:8080" frontend/src frontend/e2e` → rien ; `grep -rln "page.route" frontend/e2e`
- status: open · décision humaine
- first seen: 2026-12-04
- reopens when: prochain changement de forme d'une recette, ou une quatrième zone qui lit les recettes

### P-2 · Proposition — Sauvegarde et restauration des recettes
- kind: proposal · size: M
- where: `RecipeRepository.java:38-41` (suppression définitive); `docs/api-recipes.md:89` et `V5__recipes_photos.sql:3` promettent une sauvegarde qui n'existe pas
- check: `grep -rni "backup\|sauvegard" --include=*.java --include=*.properties backend/`
- status: open · décision humaine
- first seen: 2026-12-04
- reopens when: la base et l'hébergement sont décidés, ou l'app sert pour de vrai

## Réserve — nettoyée par les tâches qui passent ici

### C-42 · Basse — Une erreur ne peut pas être suivie de l'écran jusqu'à sa cause
- kind: debt · size: S
- where: seule ligne de log `common/service/ErrorHandler.java:113` (500 seulement); erreurs 4xx du framework non journalisées (`:110-111`), alors que `docs/api-recipes.md:58` dit qu'elles « servent les logs »; front : seul `console.error` dans `main.ts:5`
- check: `grep -rn "LOG\.\|log\." backend/src/main`
- status: backlog
- first seen: 2026-12-04

### C-43 · Basse — La carte des zones range des ressources de zone en « partagé » et nomme un dossier inexistant
- kind: debt · size: S
- where: `areas.json` (`backend/src/main/resources/` avec les CSV nutrition ; `frontend/src/environments/` absent)
- check: `ls frontend/src/environments`
- status: backlog (la numérotation Flyway commune est déjà une idée : `epics/ideas/migrations-flyway-rangees-dans-le-code-partage-changed-signa.md`)
- first seen: 2026-12-04

### C-44 · Basse — `@angular/forms` est une dépendance que rien n'importe
- kind: debt · size: S
- where: `frontend/package.json`
- check: `grep -rn "@angular/forms" frontend/src frontend/libs --include=*.ts` → rien
- status: backlog
- first seen: 2026-12-04

### C-45 · Basse — Supprimer des photos fait grossir le fichier de la base, et rien ne le compacte
- kind: defect · size: S
- where: H2 fichier (`application.properties:8`), photos en `BYTEA` (V5); aucun `SHUTDOWN COMPACT` ni réglage de compactage
- check: mesuré sur une base jetable : 16 Mo → 48 Mo après suppression d'une recette à photos (294 → 1 068 Mo avec dix photos de 5 Mo)
- status: backlog — le front envoie des JPEG ≤ 1 600 px, ce qui limite l'effet
- first seen: 2026-12-04

### C-46 · Basse — Cinq colonnes calculées par le code ne sont jamais recalculées quand ce code change ; commentaire de V4 périmé
- kind: debt · size: S
- where: `RecipeEntity.java:108,117`, `TagEntity.java:17` (écrites à l'enregistrement seulement); `V4__…sql:2-3` (« folded by TextFold » alors que `IngredientKey` fait plus)
- check: lire les setters et V4
- status: backlog
- first seen: 2026-12-04

### C-47 · Basse — L'index `recipe_tag_fold_key` ne peut jamais servir : les suggestions cherchent avec un `%` en tête
- kind: debt · size: S
- where: `RecipeSpecifications.java:53-54` (`%texte%`); `RecipeRepository.findTags`
- check: `EXPLAIN` de la requête → `tableScan`
- status: backlog
- first seen: 2026-12-04
