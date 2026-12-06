# Review: import-photo (T01, T02, T03)

## End review — 2026-12-06
Relecteurs neufs : light tester (pass, 0 High/Medium), adversary, whole change, flow + qa-ux. Diff : ../evidence/review-run.diff (ac8f0b5..0ecff34).

| Id | Sév. | Tâche | Constat | Source |
|----|------|-------|---------|--------|
| A1 | Medium | T03 | Connexion Ollama : délai de connexion = délai de lecture (120 s) ; PC en veille → 2 min d'attente avant la proposition Claude. Délai de connexion court séparé (~5 s, `ollama.connect-timeout`) | adversary |
| A2 | Medium | T03 | Requête sans `think: false`, `keep_alive`, `options.num_ctx` : modèle rechargé à froid, réflexion ajoutée, contexte qui déborde → 502 → Claude presque à chaque fois | adversary |
| A3 | Medium | T02/T03 | Annuler/quitter n'arrête pas la lecture Ollama côté serveur (appel synchrone) ; la photo suivante attend derrière → 502 → Claude. Couper l'appel Ollama quand le client se déconnecte | adversary |
| F1w | Medium | T02×T03 | 503 Ollama : « L'import par photo n'est pas configuré » puis « Lire avec Claude à la place ? » se contredisent : texte propre à Ollama quand Claude est proposé | whole change, light tester |
| F1f | Medium | T02 | Pendant la lecture, la barre du bas (Enregistrer, Annuler) est inerte mais a l'air active ; deux « Annuler » visibles | flow |
| A4 | Low | T03 | Schéma `anyOf` non essayé sur Ollama ; `Map.of` = ordre des champs au hasard → `LinkedHashMap` dans l'ordre | adversary |
| A5 | Low | T01 | Claude : 60 s serveur avec réflexion, page longue → délai dépassé payé ; effort LOW ou délai 90 s / front 120 s | adversary |
| A6 | Low | T03 | README : limiter la règle du pare-feu à l'IP de la machine de l'API (Ollama sans authentification) | adversary |
| F2 | Low | T02×T03 | « Cela prend souvent 10 à 30 secondes » faux avec Ollama (jusqu'à 2 min) | whole change |
| F3 | Low | T01 | Import inutile `BetaContentBlock` dans ClaudeRecipeReader.java:14 | whole change |
| F4 | Low | T01/T03 | docs/api-recipes.md:43 liste des codes sans no_recipe_found/reading_failed/reading_unavailable ; l.15 « 502 du proxy » | whole change |
| F5 | Low | T02/T03 | Facade : six verbes hors du vocabulaire fixe (angular/architecture.md §4) — noter l'écart ou regrouper | whole change |
| F6 | Low | T01/T03 | `@ConfigurationProperties` sans `@Validated`/`@NotNull` (java/architecture.md §I) | whole change |
| F7 | Low | T02 | photos-view.ts garde son input fichier, doublon de form/photo-picker.ts | whole change |
| D1 | décision | T02/T03 | Quitter pendant une lecture Claude : payée et jetée sans prévenir | adversary |
| L1 | Low | — | Chevron du select Catégorie trop serré (existait avant) → file du sweep | light tester |
