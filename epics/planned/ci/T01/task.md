# Task: Vérifier chaque branche et chaque PR avec GitHub Actions

## Meta
- status: in_progress
- type: chore
- ceremony: lite
- ceremony_reason: auto — configuration de CI, aucun écran ni code produit touché ; la preuve est le workflow qui passe
- ceremony_override: none
- depends_on: []
- areas: [shared:ci]
- product_class: micro
- orient: done
- brief_source: [epics/sweeps/code-2026-12-04.md]

## Goal
C-7 du rapport `epics/sweeps/code-2026-12-04.md` : « Rien n'est vérifié avant une fusion, et les parcours e2e ne sont dans aucune commande courante ». Pablo (2026-12-06) : « C-7: égale » → GitHub Actions retenu (`docs/code-ledger/whole.md` C-7).

## Boundary / non-goals
- Pas de déploiement, pas de publication d'artefact, pas de secret.
- Ne change ni le code produit ni les tests.

## Acceptance criteria

| Id | Behaviour | Evidence |
|----|-----------|----------|
| AC-1 | Un workflow `.github/workflows/` se lance sur chaque push de branche et chaque PR vers `main`, et échoue si l'une de ces vérifications échoue : `mvn -f backend/pom.xml verify` (JDK 25), lint front, `node tools/areas-check.mjs`, tests front, build front, e2e Playwright (API simulée). | le fichier ; `actionlint` ou relecture ; les commandes du workflow lancées en local avec le même résultat |
| AC-2 | Les versions sont celles du projet : JDK 25, Node compatible avec Angular 22 (≥ 22.22.3), `npm ci` sur `frontend/package-lock.json`, navigateurs Playwright installés pour la version épinglée. | le fichier |
| AC-3 | `frontend/package.json` déclare `engines.node` (≥ 22.22.3) et le README dit comment lancer les vérifications localement (Node, JDK 25, `npx playwright install chromium`). | diff |

## Shared shapes
- 

## Touches
- 

## For the owner
- Le workflow consomme des minutes GitHub Actions (dépôt privé : quota gratuit du compte).

## Load
- `forge/project.md` § commands — les commandes que le workflow lance
- `frontend/package.json`, `frontend/playwright.config.ts`, `backend/pom.xml` — versions et lancement
- `README.md` — où documenter
- left out: packs Angular/Java (aucun code produit)

## Reuse / prior art
- Already exists?: no (`.github/` n'a que des prompts d'agents)

## Visual (UI only)
- visual_fidelity: none

## DoD
- [ ] All AC ids above have evidence

## Gate
- [x] Human approved plan (Go) — gate: Go — /forge (carte « Oui, les deux »), 2026-12-06

## Notes
- assumption: déclencheurs `push` (toutes branches) + `pull_request` vers `main` ; un seul job séquentiel suffit à cette taille (≈ 3 min).
- assumption: l'e2e utilise le Chromium installé par `npx playwright install --with-deps chromium` (la config prend `/opt/pw-browsers/chromium` seulement s'il existe).
