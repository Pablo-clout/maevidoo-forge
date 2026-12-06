# Task: Corriger les bugs du mode cuisine

## Meta
- status: in_progress
- type: bug
- ceremony: standard
- ceremony_reason: auto — corrige un écran en service (mode cuisine) ; pas de contrat ni de migration
- ceremony_override: none
- depends_on: []
- areas: [kitchen, shared:frontend-ui]
- product_class: standard
- orient: done
- brief_source: [docs/code-ledger/kitchen.md]

## Goal
Pablo (2026-12-06) : « concentre toi sur la correction des bugs … travail de manière automatique », puis « ok » aux recommandations 10 et 11 du fil. Idée `decide-un-double-appui-sur-suivant-avance-de-deux-etapes-doi` ; registre `docs/code-ledger/kitchen.md` C-22, C-24, C-25, C-26.

## Boundary / non-goals
- Pas de nouvelle fonction (minuteurs, etc.).

## Acceptance criteria

| Id | Behaviour | Evidence |
|----|-----------|----------|
| AC-1 | Un double appui rapide sur « Suivant » ou « Précédent » (moins de ~400 ms) n'avance que d'une étape ; deux appuis espacés avancent de deux. Même chose pour le glissement. | spec (fake timers) |
| AC-2 | Après « Quitter » ou « Terminer », le bouton Retour du téléphone ne rouvre pas le mode cuisine (l'entrée d'historique du mode cuisine est remplacée). | spec routeur + e2e |
| AC-3 | Le zoom à deux doigts fonctionne sur le texte de l'étape (`touch-action` le permet) ; le glissement horizontal change toujours d'étape. | CSS + e2e/spec |
| AC-4 | Un glissement à la souris (sélection de texte) ne change pas d'étape ; le toucher et le stylet, si. | spec avec `pointerType` |
| AC-5 | Une réponse d'API mal formée est journalisée (console) et montrée comme une erreur, pas comme « erreur réseau » muette. | spec repository |

## Shared shapes
- 

## Touches
- alone: le mode cuisine corrigé ; aucune autre tâche n'en dépend.

## For the owner
- 

## Load
- `docs/code-ledger/kitchen.md` — C-22 à C-29
- `forge/packs/angular/rules/architecture.md`, `forge/packs/angular/rules/coding-standard.md`
- `node forge/packs/core/tools/backlog.mjs show kitchen/T01` — décisions du mode cuisine (historique, glissement)
- `frontend/src/app/core/opening/` — écran d'ouverture partagé (lien Quitter)
- left out: packs Java (front seulement)

## Visual (UI only)
- visual_fidelity: none
- viewports: [360, 390, 1280]

## DoD
- [ ] All AC ids above have evidence
- [ ] Registre : C-22, C-24, C-25, C-26 marqués à la clôture

## Gate
- [x] Human approved plan (Go) — gate: Go — Pablo : « ok » aux recommandations et « travaille de manière automatique » (2026-12-06 20:05–20:08 Paris)

## Notes
- assumption: anti-rebond de 400 ms.
