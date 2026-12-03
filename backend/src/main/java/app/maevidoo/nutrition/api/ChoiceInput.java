package app.maevidoo.nutrition.api;

/** Body of {@code PUT /api/nutrition/choices}: the food the cook chose for an ingredient name. */
public record ChoiceInput(String ingredient, String foodCode) {
}
