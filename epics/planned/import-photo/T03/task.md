# Task: Lire la photo avec Ollama sur le PC de Pablo ; si ça échoue, proposer Claude

## Meta
- status: planned
- type: feature
- ceremony: standard
- ceremony_reason: second lecteur extérieur (serveur Ollama sur le réseau local), réglages nouveaux, délai front aligné ; pas de donnée enregistrée
- ceremony_override: none
- depends_on: []
- areas: [recipes]
- product_class: standard
- orient: done
- brief_source: []

## Goal
Pablo (6 déc. 2026, 18:11) : « je pensais le connecter à ollama sur mon pc windows et sa ti 4090 », puis (18:33) : « On utilise Ollama par défaut si ça échoue alors l'application demande si on veut utiliser claude à la place ». La lecture (T01) se fait d'abord par un modèle de vision servi par Ollama sur son PC ; en cas d'échec l'écran (T02) propose de relire la même photo avec Claude.

## Boundary / non-goals
- Pas d'installation sur le PC de Pablo (il lance Ollama et tire le modèle ; le README dit comment).
- Jamais d'envoi à Claude sans que Pablo l'ait accepté sur l'écran.
- `RecipeReading` et codes d'erreur inchangés.

## Acceptance criteria

| Id | Behaviour | Evidence |
|----|-----------|----------|
| AC-1 | `POST /api/recipes/readings?reader=ollama|claude` choisit le lecteur ; sans paramètre : `ollama` ; valeur inconnue → 400 `invalid_input` `format` sur `reader` | tests du contrôleur |
| AC-2 | Lecteur Ollama : `POST {maevidoo.reading.ollama.url}/api/chat` (défaut `http://localhost:11434`), modèle `maevidoo.reading.ollama.model` (défaut `qwen3-vl:32b`), image en base64 dans `messages[].images`, `format` = schéma JSON du brouillon, `stream: false`, `options.temperature: 0` ; `message.content` lu en `RawRecipeReading` puis nettoyé comme pour Claude | test avec un serveur HTTP simulé (pas d'Ollama réel) |
| AC-3 | URL vide → 503 `reading_unavailable` ; PC injoignable, refus de connexion, délai dépassé (`maevidoo.reading.ollama.timeout`, défaut 120 s), statut ≠ 2xx (modèle absent : 404), JSON illisible → 502 `reading_failed` ; rien de l'image ni du texte lu dans les logs | tests avec serveur simulé |
| AC-4 | Les consignes au modèle et le schéma sont **partagés** par Claude et Ollama (une seule source), pas copiés | lecture du code |
| AC-5 | Le front attend au plus le délai du lecteur + marge : 150 s pour Ollama, 90 s pour Claude | tests |
| AC-8 | Front : la lecture part toujours avec Ollama. Si elle échoue (502 `reading_failed`, 503 `reading_unavailable`, 422 `no_recipe_found`, réseau, délai), l'écran dit pourquoi et demande « Lire avec Claude à la place ? » (Lire avec Claude / Non) en rappelant que la photo part chez Anthropic. Oui → la même photo (déjà réduite) est renvoyée avec `reader=claude`, même attente et même suite qu'une lecture réussie ; Non → formulaire intact. Un échec de Claude montre le texte d'échec habituel, sans nouvelle proposition. Un 400 sur `file` ne propose pas Claude. Textes dans fr.json | tests du conteneur / facade ; e2e : Ollama 502 → proposition → Claude 200 → formulaire rempli ; captures 390 et 320 de la proposition |
| AC-6 | `docs/api-recipes.md` § Reading… : configuration (provider, url, model, timeout) ; `README.md` : une section « Lecture des photos avec Ollama » — `ollama pull qwen3-vl:32b`, `OLLAMA_HOST=0.0.0.0` sur Windows et le pare-feu (port 11434) quand l'API tourne sur une autre machine, `MAEVIDOO_READING_OLLAMA_URL=http://<ip-du-pc>:11434` | les fichiers |
| AC-7 | `JAVA_HOME=/opt/jdk25 mvn -q -f backend/pom.xml verify` vert (couches, zones, messages) ; `npm --prefix frontend test` et lint verts | commandes |

## Shared shapes
- `business.RecipeReader` (T01) inchangé ; nouvelle implémentation `service.OllamaRecipeReader`.
- Route : `?reader=ollama|claude` (enum `ReaderChoice` dans `recipes.api`, défaut `ollama`). Réglages : `maevidoo.reading.ollama.{url,model,timeout}` ; réglages Claude existants inchangés (`ANTHROPIC_API_KEY`).
- Front : `RecipesRepository.readPhoto(photo, signal, reader)` ; la facade garde la photo réduite pour la relecture par Claude.

## Touches
- T01 : `ReadingConfiguration`, `ReadingProperties`, `ClaudeRecipeReader` (consignes et schéma mis en commun).
- T02 : écran « Nouvelle recette », facade et repository de la lecture, `READING_TIMEOUT_MS`, fr.json, e2e de l'import.
- alone: l'import lit avec Ollama ; s'il échoue, Pablo peut relire avec Claude.

## For the owner
- Modèle par défaut `qwen3-vl:32b` (≈ 21 Go, tient sur une 4090) ; `qwen3-vl:8b` plus rapide si la lecture est trop lente. Pas testé ici sur une vraie photo : à essayer chez Pablo.

## Load
- backend/src/main/java/app/maevidoo/recipes/service/{ClaudeRecipeReader,ReadingConfiguration,ReadingProperties,RecipeReadingController}.java + business/{RecipeReader,RawRecipeReading,RecipeReadingException,RecipeReadingCleaner}.java — le lecteur existant
- epics/planned/import-photo/T01/notes.md — décisions de T01 (couches : l'adaptateur est dans `service`)
- docs/api-recipes.md § Reading a recipe from a photo
- https://docs.ollama.com/api/chat et https://docs.ollama.com/capabilities/structured-outputs — forme de la requête
- frontend : epics/planned/import-photo/T02/notes.md (Plan, handoff) puis new-container.ts, la facade et le repository de la lecture, frontend/e2e/recipes/import-photo.spec.ts
- stack (hors budget) : forge/packs/java/rules/architecture.md, coding-standard.md, library-first.md
- left out: rien

## Reuse / prior art
- Already exists?: partly — `ClaudeRecipeReader` (consignes, schéma, mapping), `RecipeReadingCleaner`.
- Candidate paths: `RestClient` de Spring ou `java.net.http.HttpClient` ; pas de SDK Ollama (library-first : pas de dépendance pour un POST JSON).

## DoD
- [ ] All AC ids above have evidence
- [ ] Tests / commands evidenced

## Gate
- [x] Human approved plan (Go) — Pablo, message du 2026-12-06 18:33 « On utilise Ollama par défaut si ça échoue alors l'application demande si on veut utiliser claude à la place »

## Notes
- decided: 422 `no_recipe_found` propose aussi Claude (l'écriture à la main peut échapper au modèle local). Undo : ne proposer Claude que sur 502/503/réseau.
- decided: si la clé Claude n'est pas posée, « Lire avec Claude » finit en « pas configuré » (503). Undo : une route de disponibilité qui masque la proposition.
- means: API REST d'Ollama `/api/chat` avec `format` (sortie structurée) — because Ollama rend alors un JSON au schéma, comme Claude.
- assumption: l'API Spring tourne sur une machine de Pablo et joint Ollama sur le réseau local.
