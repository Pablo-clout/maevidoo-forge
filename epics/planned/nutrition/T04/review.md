# Review — nutrition/T04

## End review
Package : `../../recipes/T05/evidence/review-run.diff` (revue commune des trois lots). Verdict : aucun bloquant.

- N1 Medium (adversaire) — `NameWords.isNote` : une parenthèse est une note dès qu'un mot de note y figure ; « sucre (glace, pour décorer) », « farine (T45 de préférence) », « chocolat (noir pour pâtisserie) » perdent leur variante et prennent le choix du nom simple partout (contredit nutrition/T03 « une variante et le nom simple ne partagent jamais un choix »).
- N2 Medium (correctness) + Low (light tester) — `composition.validators.ts:37` : « — » dépend de `!complete && value === 0`, mais 0 peut être un vrai zéro (traces, arrondi) à côté d'un aliment sans donnée ; et une recette sans aucun ingrédient compté envoie `complete:true` 0 → « 0 kcal » au lieu de « — ». La ligne ajoutée au contrat § Values reprend l'hypothèse fausse.
- N3 Medium (flow) — sélecteur : une recherche tapée sans mot (`(T45)`, `-`, `()`, `🍓`) part, reçoit 400 `required` et affiche « La recherche a échoué. Vérifiez la connexion. » ; « Réessayer » échoue pareil.
- N4 Low (flow, light tester) — le second sélecteur affiche « Enregistrement… » du premier ; un choix fait pendant ce temps est jeté sans message (`send` sort tôt).
- N5 Medium (ensemble) — `NutritionValidator.isText` est une copie de `common/business/InputText.isText` ; à déléguer (corrige aussi U+001C–U+001F, cf. recipes R7).
- N6 Medium (ensemble ; seam avec recipes/T05) — `docs/api-nutrition.md` ne dit pas le 403 `forbidden_origin` sur les écritures.
- N7 Medium (architecture) — `NameWords` relit les CSV dans un initialiseur statique hors du composant `NutritionFiles` (units.csv lu deux fois, javadoc « read once » fausse).
- N8 Low (architecture, ensemble) — `GRAM_UNITS` / `unitWords` du front copient `units.csv` : au moins un test qui les épingle au fichier.

## Mend
Un tour, agent frais, commit 523c3fb. N1 à N8 corrigés, aucun disputé.
- N1 : parenthèse coupée aux virgules ; une partie est une note seulement si elle commence par un mot de note ou n'est qu'une quantité + unité.
- N2 : `Amount.known` ajouté au contrat ; « — » quand `known` est faux.
- N3 : recherche sans mot non envoyée, indice « Tapez le nom d'un aliment. ».
- N4 : decided for you — un choix fait dans le second sélecteur pendant l'enregistrement du premier attend et part ensuite (undo : retour en arrière dans `send` + message).
- N5, N6, N7, N8 corrigés.
