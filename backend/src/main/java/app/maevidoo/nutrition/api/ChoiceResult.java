package app.maevidoo.nutrition.api;

/** Answer of {@code PUT /api/nutrition/choices}: the ingredient name as cleaned and the food now counted for it. */
public record ChoiceResult(String ingredient, Food food) {
}
