# Feature: Mes recettes — créer, modifier, supprimer

## Meta
- code_root: .            <!-- backend/ (API Spring) et frontend/ (app Angular), créés par cette feature -->
- brief_source: []
- epic:

## Goal
Demande de Pablo (2026-12-01), choisie sur la carte « Que doit construire /forge en premier ? » :
> « Recettes : créer, modifier, supprimer » — « Je pose le squelette Angular + Spring, la carte des zones, puis la première zone : ajouter, voir, modifier et supprimer une recette sur mobile. »

Référence produit : `docs/vision.md` § 3 « Mes recettes : créer, modifier et supprimer une recette, avec ses ingrédients, ses étapes, ses portions et ses photos », et § 2 (usage d'une main en cuisine, simplicité, on ne perd jamais une recette ni une saisie).

## Scope (detailed)
- Le squelette des deux applications : API Spring Boot (`backend/`) et app web Angular mobile d'abord (`frontend/`), qui démarrent, se testent et se lintent par une commande.
- La carte des zones (`areas.json`), la règle d'import par zone tenue par une machine des deux côtés (ArchUnit côté Java, ESLint côté Angular), la commande de test par zone et la vérification que chaque fichier a sa zone (`forge/packs/core/rules/areas.md` § 4, dernier paragraphe).
- La zone **recettes** : lister ses recettes, en créer une (titre, portions, ingrédients, étapes), la voir, la modifier, la supprimer, sur un écran de téléphone.

## Out of scope
- Photos de recette (assumption, en attente de la réponse de Pablo) → idée.
- Comptes et connexion (assumption, en attente) → idée, avant toute mise en ligne.
- Catégories, étiquettes, recherche (zone catalogue), mode cuisine, nutrition : zones suivantes.
- PWA / hors-ligne, une deuxième langue, hébergement, base de données de production.
- Brouillon local du formulaire (ne rien perdre si le téléphone ferme l'onglet) → idée.
- BO : sans objet, ni argent, ni export, ni opérations.

## Skills / harness constraints
- Packs `angular` (greenfield : `rules/greenfield-blueprint.md`) et `java`.
- Pas de bibliothèque de composants : des wrappers sur les éléments natifs (assumption).

## Done when
- Les AC de `T01/task.md` et `T02/task.md`, vérifiés par l'auteur puis par la revue de fin.
- AC-F1 : le parcours créer, voir, modifier, supprimer passe contre la vraie API à 360 px, et la recette survit au redémarrage de l'API (testeur de parcours, revue de fin).

## SSOT & refs (hub — link files, not folders)
- Vision : [vision.md](../../../docs/vision.md)
- Tâche API : [T01/task.md](T01/task.md) — Tâche web : [T02/task.md](T02/task.md)
- Contrat entre les deux : `## Shared shapes` de [T01/task.md](T01/task.md) (l'API) et de [T02/task.md](T02/task.md) (la carte des zones)

## Decisions & risks
- 2026-12-01 · **Contrat HTTP de l'API recettes** = `T01/task.md` § Shared shapes ; T01 le sert, T02 le consomme, aucun des deux ne le change seul. applies to: T01, T02
- 2026-12-01 · **Ingrédients structurés** : quantité (décimal, facultatif), unité (texte court, facultatif), nom (obligatoire). Assumption en attente de Pablo (carte « Comment saisir les ingrédients »). Undo : passer à une ligne libre = `nom` seul, quantité et unité toujours nulles. applies to: T01, T02
- 2026-12-01 · **Pas de connexion** : une seule personne, toutes les recettes sont les siennes. Assumption en attente de Pablo. Undo : la tâche de connexion ajoute un propriétaire aux recettes. applies to: T01, T02
- 2026-12-01 · **Pas de photo** dans cette version. Assumption en attente de Pablo. applies to: T01, T02
- 2026-12-01 · **On ne perd jamais une saisie** : modification avec verrou optimiste (`version`, réponse 409), garde « modifications non enregistrées » en quittant le formulaire, le formulaire reste rempli quand l'enregistrement échoue, suppression après confirmation. applies to: T01, T02
- 2026-12-01 · **Une recette a au moins un ingrédient et une étape** (en plus du titre et des portions). Pablo, 2026-12-01 : « Seul un titre n'est pas suffisant pour enregistrer une recette. » Lecture retenue : 1 ingrédient et 1 étape au minimum. applies to: T01, T02
- 2026-12-01 · **Base H2 en fichier** (`backend/data/`) en dev, H2 en mémoire en test, schéma par migrations Flyway écrites en SQL portable vers PostgreSQL. La base de production reste à décider (vision § 4). applies to: T01
- 2026-12-01 · **Aucun texte en dur dans l'application.** Pablo, 2026-12-01 : « pas de texte en dur dans l'application ». Front : Transloco (`@jsverse/transloco`), clés dans les gabarits et le code, textes dans `frontend/public/i18n/fr.json` (seule langue pour l'instant, langue par défaut `fr`). Back : messages dans `backend/src/main/resources/messages.properties` lus par `MessageSource` ; le code ne contient que des clés. Undo : `@angular/localize` à la place de Transloco (traduction à la compilation). applies to: T01, T02
- 2026-12-01 · **Front sans bibliothèque de composants, PWA plus tard, DTO écrits à la main** — trois questions du blueprint Angular, tranchées sans demander. Undo : chacune est une tâche à part. applies to: T02
- 2026-12-01 · **Zones** : une zone = un dossier front (`frontend/src/app/<zone>/`) et un paquet back (`app.maevidoo.<zone>`). Le code partagé : `frontend/libs/**`, `frontend/src/app/core/**` et les fichiers racine de l'app ; côté Java `app.maevidoo.commun` et la classe d'application. Une zone n'importe jamais une autre zone ; le partagé n'importe aucune zone. Exceptions : registre `exceptions` de `areas.json`, vide au départ et compté. applies to: T01, T02
- 2026-12-01 · **Fichiers ignorés** : `backend/.gitignore` (T01) et `frontend/.gitignore` (T02) ; personne ne touche le `.gitignore` racine. applies to: T01, T02
- 2026-12-01 · **Tests Java** : tous en `*Test` lancés par surefire, pas de failsafe, pour que le test par zone les voie. applies to: T01
- 2026-12-01 · **Erreurs côté front** : décidées sur le `status` seul, jamais sur un corps JSON supposé. applies to: T02
- 2026-12-01 · **Suppression sans version** : risque accepté (une personne). Undo : `DELETE ?version=` + 409. applies to: T01, T02
- 2026-12-01 · **Recette supprimée pendant une modification** : la saisie reste à l'écran avec un message, rien de plus (question au propriétaire). applies to: T02
- Risque : les deux tâches sont construites en même temps ; l'écran ne parle à la vraie API qu'après l'atterrissage des deux. Le parcours complet contre la vraie API est vérifié par le testeur de parcours à la revue de fin.

## Notes
- sizing: 2 tasks — API Spring (`backend/`) et app Angular (`frontend/`, `areas.json`, `tools/`) ; aucun fichier en commun, le contrat HTTP dans § Shared shapes ; construites en même temps.
- `forge/project.md` (`commands`, `areas`) est écrit par main au plan : c'est la configuration de Forge, pas du code produit ; les auteurs disent dans `exposes:` si une commande doit changer, main la recopie.
