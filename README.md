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
