# Forge — project routing (written by /forge-init, edit freely)

```yaml
version: 1
layout: 4
name: maevidoo-forge
profiles:
  ceremony_default: auto
  worker_tier: fast
packs:
  enabled:
    - core
    - angular
    - java
    - visual-qa
visual_qa: optional
docs:
  language: fr
commands:   # écrites au plan de recettes/T01-T02 (2026-12-01) ; corrigées d'après le `exposes:` des auteurs
  dev: mvn -f backend/pom.xml spring-boot:run & npm --prefix frontend start   # arrêter les deux par leur port (8080, 4200)
  url: http://localhost:4200
  test: mvn -q -f backend/pom.xml verify && npm --prefix frontend test
  lint: npm --prefix frontend run lint
  build: npm --prefix frontend run build
  e2e: npm --prefix frontend run e2e
  reset: rm -rf backend/data   # base H2 de dev seulement
areas:
  decision: mapped   # zones accepted on 2026-11-27: recipes, catalog, kitchen, nutrition
  map: areas.json
  check: node tools/areas-check.mjs
  changed: node tools/areas-check.mjs --changed <base>
  boundary: mvn -f backend/pom.xml test -Dtest=ZoneBordersTest && npm --prefix frontend run lint
  test: mvn -f backend/pom.xml test -Dtest='app/maevidoo/<zone>/**/*' -Dsurefire.failIfNoSpecifiedTests=false && npm --prefix frontend test -- --include='src/app/<zone>/**'
notes: API Spring Boot dans `backend/` (Java 21, Maven, H2 + Flyway), app Angular dans `frontend/` (mobile first, no component library, no hardcoded text: Transloco + `public/i18n/fr.json`, PWA later; on the Java side `messages.properties`). Zone mounts: `frontend/src/app/app.routes.ts` mounts each zone with `import('./<zone>/<zone>.routes')` — règle codée (ESLint + `tools/areas-check.mjs`, comptée), pas une exception du registre (décidé le 2026-12-01).
```
