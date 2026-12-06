# To sweep: ci/T01

- date: 2026-12-06
- what: Chaque push et chaque PR vers main lancent les vérifications du projet sur GitHub Actions (backend, lint, zones, tests, build, e2e)
- mode: forge
- judged: no
- check: Le premier passage du workflow sur GitHub (jamais vu tourner) ; npm ci et l'installation de Chromium par Playwright n'ont tourné qu'en CI
- swept: —
