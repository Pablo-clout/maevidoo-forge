# Task notes: ci/T01

## Orient
- Request: C-7 — GitHub Actions.
- Locations: `forge/project.md:21-27` (commands), `frontend/playwright.config.ts` (webServer `npm start`, executablePath conditionnel), `backend/pom.xml` (enforcer JDK 25), `README.md`.
- Existing flows: aucun workflow.

## Plan
1. `.github/workflows/ci.yml` (new): `on: push` (all branches) + `pull_request` to `main`; one job on `ubuntu-latest`, steps in order: checkout → setup-java (temurin 25, maven cache) → `mvn -B -f backend/pom.xml verify` → setup-node (Node `24`, npm cache on `frontend/package-lock.json`) → `npm ci` in `frontend` → lint → `node tools/areas-check.mjs` → `npm --prefix frontend test` → build → `npx playwright install --with-deps chromium` → e2e. Actions at their latest tags (checkout v7, setup-java v6, setup-node v7, looked up with `git ls-remote`). `concurrency` cancels a superseded run of the same ref.
2. `frontend/package.json`: `engines.node` = Angular 22's own range `^22.22.3 || ^24.15.0 || >=26.0.0` (reused from `node_modules/@angular/core/package.json`, so the declared range never promises a Node Angular refuses).
3. `README.md`: Requirements (Node range, JDK 25) + "Checks" section listing the CI commands and `npx playwright install chromium`.
Places concerned: `forge/project.md` commands — no change (the workflow runs them; `test` there already chains mvn verify + npm test). No product code, no tests touched.

## Code handoff
read: `forge/project.md` § commands · `frontend/package.json` · `frontend/playwright.config.ts` · `backend/pom.xml` (java.version, enforcer) · `README.md` · not read: — (all of § Load read)
- `.github/workflows/ci.yml` (new): `push` on every branch + `pull_request` to `main`; one job `verify` on `ubuntu-latest`, 30 min cap, `permissions: contents: read`, `concurrency` cancels a superseded run of the same ref. Steps in order: checkout@v7 → setup-java@v6 (temurin 25, maven cache) → `mvn -B -f backend/pom.xml verify` → setup-node@v7 (Node 24, npm cache keyed on `frontend/package-lock.json`) → `npm ci` (frontend) → lint → `node tools/areas-check.mjs` → `npm --prefix frontend test` → build → `npx playwright install --with-deps chromium` (frontend, so the pinned 1.63.0's browser) → `npm --prefix frontend run e2e`. Each step fails the job on a non-zero exit.
- Action versions: latest tags from `git ls-remote --tags` (checkout v7.0.1, setup-node v7.2.0, setup-java v6.3.0) — `gh api` is not enabled for this session.
- `frontend/package.json` `engines.node` = `^22.22.3 || ^24.15.0 || >=26.0.0`, the range of `@angular/core`/`cli`/`build` 22 (reused, not invented). Also written to the root entry of `frontend/package-lock.json`, as `npm install --package-lock-only --offline` writes it (checked in a temp copy; the only other difference it shows, root `name` `frontend` vs `maevidoo-frontend`, is pre-existing and left alone).
- `README.md`: Node range under Requirements; new § Checks with the CI commands, `npm ci`, `npx playwright install chromium`.
- assumption: Node 24 in CI (Active LTS, inside the engines range); local dev here runs 22.23.5 — both in range.
- assumption: `--trace off` not added to the workflow: `playwright.config.ts` already sets `trace: 'off'`.
- follow-up: none in the code; the workflow itself is proven only by its first run on GitHub.

## Self-check
- Plan written in notes before the first edit: yes.
- `actionlint` v1.7.12 (`go run …@latest`, nothing installed in the repo) on `.github/workflows/ci.yml` → exit 0, no finding; YAML parsed with python: triggers `push`, `pull_request`, 11 steps.
- Workflow commands run locally from the worktree root, in the workflow's order: `mvn -B -f backend/pom.xml verify` (JDK 25) → BUILD SUCCESS, 231 tests, 0 failures · `npm --prefix frontend run lint` → All files pass linting · `node tools/areas-check.mjs` → OK, 273 files · `npm --prefix frontend test` → 32 files, 254 tests passed · `npm --prefix frontend run build` → exit 0 · `npm --prefix frontend run e2e -- --trace off` → 24 passed (port 4200 refused before and after; Playwright started and stopped its own `npm start`).
- Not run locally: `npm ci` (node_modules is a symlinked install, not to be replaced) and `npx playwright install --with-deps chromium` (the container uses `/opt/pw-browsers/chromium`); both run only on GitHub.
- AC-1: `.github/workflows/ci.yml` — `on.push.branches: ['**']`, `on.pull_request.branches: [main]`; steps mvn verify (JDK 25), lint, areas-check, unit tests, build, e2e (API simulated by `page.route`) — all six green locally with the same commands; the run on GitHub itself not yet seen.
- AC-2: `java-version: '25'` (temurin); `node-version: '24'` (inside `^24.15.0`); `npm ci` with `cache-dependency-path: frontend/package-lock.json`; `npx playwright install --with-deps chromium` run in `frontend/`, so the pinned `@playwright/test` 1.63.0 picks its browser.
- AC-3: diff — `frontend/package.json` `engines.node: "^22.22.3 || ^24.15.0 || >=26.0.0"`; README § Requirements (Node range, JDK 25) and § Checks (commands, `npx playwright install chromium`).
- Neighbours: no product code touched; whole suites above green after the change.
- Backlog picked up: none (`docs/code-ledger/shared.md` has no entry in the files changed; C-7 itself is closed by main).
- PASS (ready to be judged).
