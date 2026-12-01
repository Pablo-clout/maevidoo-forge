# Task notes: recettes/T01

> **Agent working file.** Orient, Code and Debug append their section here — one writer at a time; each author of a team writes only the `notes.md` of its own task.
> Humans read `task.md`. This file is disposable: the close keeps one sentence and at most three decisions of it (`backlog.mjs close`), and deletes it.

## Orient
- Request (one line): Pablo, 2026-12-01 — « Recettes : créer, modifier, supprimer » (squelette Angular + Spring, carte des zones, zone recettes sur mobile).
- code_root: . — `backend/` (Spring) et `frontend/` (Angular) à créer
- Briefs / visual refs read: aucun brief ; `docs/vision.md` lu (statut confirmed 2026-11-27)
- Locations: dépôt sans code — AGENTS.md, README.md, docs/vision.md, epics/, forge/
- Already exists? / reuse candidates: rien ; outils Forge seulement (`forge/packs/visual-qa/tools/run-ui-probe.mjs` pour le probe)
- Existing flows on the screen or module touched: aucun
- Recommended location for new work: voir `task.md` § Shared shapes
- Environnement vérifié (2026-12-01, conteneur cloud) : Java 21, Maven 3.9.11, Node 22, npm 10 ; Maven Central et registry.npmjs.org joignables ; start.spring.io bloqué (403 du proxy) → écrire le `pom.xml` à la main ; pas de PostgreSQL ni Docker → H2. Chromium + Playwright préinstallés (`require('playwright')`, ne pas lancer `playwright install`).
- Navigation gaps: —
- Questions for Align: photos, connexion, saisie des ingrédients — posées à Pablo ; construites sur la recommandation en attendant

## Product lenses
- class: complex (nouvelle fonctionnalité visible + governed)
- loaded: po ← écriture des AC ; ux ← écrans, formulaires, états vide/erreur ; bo ✗ ← ni argent ni opérations
- mode: panel (po, ux) — fusion par main dans task.md

## Plan

## Decisions

## Code handoff

## Self-check
