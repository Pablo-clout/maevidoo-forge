# maevidoo-forge

A developer recipe book, built with the forge agentic framework.

## Requirements

- JDK 25 (the backend build stops with a clear message on an older JDK)
- Node.js `^22.22.3 || ^24.15.0 || >=26.0.0` and npm (Angular app; the range is Angular 22's, declared in `frontend/package.json` `engines`)

## Run

```sh
mvn -f backend/pom.xml spring-boot:run   # API on http://localhost:8080
npm --prefix frontend start              # app on http://localhost:4200
```

Tests: `mvn -f backend/pom.xml verify` and `npm --prefix frontend test`.

## Lecture des photos avec Ollama

« Importer depuis une photo » fait lire la photo par un modèle de vision servi par [Ollama](https://ollama.com), sur votre PC. Si cette lecture échoue, l'application demande « Lire avec Claude à la place ? » : la photo n'est envoyée à Anthropic que si vous répondez « Lire avec Claude ».

1. Installez Ollama sur le PC qui a la carte graphique, puis téléchargez le modèle (≈ 21 Go, tient sur une RTX 4090) :

   ```sh
   ollama pull qwen3-vl:32b
   ```

   Plus rapide mais moins précis : `ollama pull qwen3-vl:8b`, puis `MAEVIDOO_READING_OLLAMA_MODEL=qwen3-vl:8b` au lancement de l'API.

2. **L'API tourne sur le même PC qu'Ollama** : rien d'autre à faire (adresse par défaut `http://localhost:11434`).

3. **L'API tourne sur une autre machine** du réseau local :
   - sur le PC Windows, faites écouter Ollama sur le réseau : variable d'environnement utilisateur `OLLAMA_HOST=0.0.0.0` (Paramètres › Système › Informations système › Paramètres système avancés › Variables d'environnement), puis quittez et relancez Ollama ;
   - autorisez le port **11434** (TCP, entrant) dans le pare-feu Windows, pour le réseau privé seulement **et pour la seule adresse de la machine de l'API** : Ollama n'a pas d'authentification, toute machine qui l'atteint peut s'en servir. En PowerShell administrateur :

     ```powershell
     New-NetFirewallRule -DisplayName "Ollama (API Maevidoo)" -Direction Inbound -Protocol TCP -LocalPort 11434 -Profile Private -RemoteAddress <ip-de-la-machine-de-l-api> -Action Allow
     ```

     (ou, dans « Pare-feu Windows avec fonctions avancées de sécurité », la règle entrante › Étendue › Adresses IP distantes : cette seule adresse) ;
   - lancez l'API avec l'adresse du PC :

     ```sh
     MAEVIDOO_READING_OLLAMA_URL=http://<ip-du-pc>:11434 mvn -f backend/pom.xml spring-boot:run
     ```

4. Pour pouvoir relire avec Claude, posez aussi la clé `ANTHROPIC_API_KEY` dans l'environnement de l'API (sans clé, « Lire avec Claude » répond que la lecture n'est pas configurée). Laissez `ANTHROPIC_LOG` **non défini** en production : à `debug`, le client Anthropic journalise les requêtes, donc la photo envoyée.

Réglages (`backend/src/main/resources/application.properties`) : `maevidoo.reading.ollama.url` (vide = Ollama coupé), `maevidoo.reading.ollama.model`, `maevidoo.reading.ollama.timeout` (120 s par défaut ; l'application attend 150 s au plus), `maevidoo.reading.ollama.connect-timeout` (5 s : PC en veille ou éteint → échec rapide), `maevidoo.reading.ollama.keep-alive` (30 min : le modèle reste chargé entre deux photos), `maevidoo.reading.ollama.context-length` (8192). Modèle absent (pas de `ollama pull`) ou PC éteint : la lecture échoue et l'application propose Claude. « Annuler » arrête aussi la lecture côté serveur (Ollama cesse de générer). Détails : `docs/api-recipes.md` § Reading a recipe from a photo.

**Dépannage.** Si Ollama échoue à chaque photo alors que le PC répond (erreur 500/400 dans ses journaux au sujet du `format`), sa conversion du schéma JSON en grammaire refuse peut-être les champs « valeur ou null » écrits `anyOf` : remplacer, dans `RecipeReadingPrompt.schema()`, `anyOf [type, null]` par `"type": ["string", "null"]` (une seule méthode, `nullable`) est le repli à essayer. Le schéma n'a pas encore été essayé sur un vrai Ollama.
## Checks

GitHub Actions (`.github/workflows/ci.yml`) runs these on every pushed branch and every pull request
to `main`; any failure fails the run. To run them locally, from the repository root:

```sh
mvn -f backend/pom.xml verify            # backend build and tests (JDK 25)
npm --prefix frontend ci                 # once, or after package-lock.json changes
npm --prefix frontend run lint
node tools/areas-check.mjs               # the area map (areas.json) against the code
npm --prefix frontend test
npm --prefix frontend run build
(cd frontend && npx playwright install chromium)   # once per Playwright version
npm --prefix frontend run e2e            # journeys at 360 px, API simulated; starts the app on :4200
```
