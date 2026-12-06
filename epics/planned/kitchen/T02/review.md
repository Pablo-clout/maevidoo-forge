# Review — kitchen/T02

## End review
Package : `../../recipes/T05/evidence/review-run.diff` (revue commune des trois lots). Verdict : aucun bloquant.

- K1 Medium (flow, UI) — après « Quitter » / « Terminer », Retour reste sur la même fiche : `replaceUrl` remplace l'entrée du mode cuisine par une seconde copie de la fiche ; il faut deux Retour pour rejoindre la liste (sur téléphone, Retour semble ne rien faire).
- K2 Medium (ensemble, architecture ; seam avec recipes/T05) — réponse 200 mal formée traitée autrement qu'en recettes ; une seule règle partagée (reprise par recipes/T05 R13 dans `libs/shared-state/core`, la cuisine l'utilise).
- K3 Medium (architecture) — Meta : `areas: [kitchen]` alors que `libs/ui-wrapper/link.ts` et `core/opening/` (partagés) changent.
- K4 Low (architecture) — `UiLink.replaceUrl` sans test du wrapper ni entrée dans la vitrine des wrappers.
- Note (flow) — les flèches ← → ne sont pas freinées : voulu (supposition de l'auteur, AC-1 ne nomme que boutons et glissements).

## Mend
Un tour, agent frais, commit df0594e.
- K1 corrigé : ouvert depuis sa fiche, le mode cuisine se quitte par un retour d'historique ; sinon `replaceUrl`. Decided for you : après un rechargement dans le mode cuisine, la fiche peut rester deux fois dans l'historique (Retour ne rouvre jamais le mode cuisine).
- K2 corrigé par recipes/T05 R13. K3 fait par main. K4 : test du wrapper ajouté ; il n'existe pas de vitrine des wrappers (seulement une idée, complétée).
