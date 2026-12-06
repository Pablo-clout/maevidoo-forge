# maevidoo-forge

A developer recipe book, built with the forge agentic framework.

## Requirements

- JDK 25 (the backend build stops with a clear message on an older JDK)
- Node.js and npm (Angular app)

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
   - autorisez le port **11434** (TCP, entrant) dans le pare-feu Windows, pour le réseau privé seulement ;
   - lancez l'API avec l'adresse du PC :

     ```sh
     MAEVIDOO_READING_OLLAMA_URL=http://<ip-du-pc>:11434 mvn -f backend/pom.xml spring-boot:run
     ```

4. Pour pouvoir relire avec Claude, posez aussi la clé `ANTHROPIC_API_KEY` dans l'environnement de l'API (sans clé, « Lire avec Claude » répond que la lecture n'est pas configurée).

Réglages (`backend/src/main/resources/application.properties`) : `maevidoo.reading.ollama.url` (vide = Ollama coupé), `maevidoo.reading.ollama.model`, `maevidoo.reading.ollama.timeout` (120 s par défaut ; l'application attend 150 s au plus). Modèle absent (pas de `ollama pull`) ou PC éteint : la lecture échoue et l'application propose Claude. Détails : `docs/api-recipes.md` § Reading a recipe from a photo.
