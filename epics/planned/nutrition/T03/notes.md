# Task notes: nutrition/T03

## Orient
- Request: C-5 — séparer les variantes.
- Locations: `IngredientKey.of` (clé sans parenthèses) ; `NameWords.ofIngredient(name, keepBrackets)` ; `FoodMatcher` essaie avec parenthèses puis sans ; `NutritionService.java:60-71` lit le choix avant tout rapprochement ; colonne `ingredient_key VARCHAR(240)` (V4).
- Front : la clé est calculée côté serveur seulement ; seule la simulation e2e la refait.
- Existing flows: écran Valeurs nutritionnelles, choisir/oublier un aliment.

## Plan

## Code handoff

## Self-check
