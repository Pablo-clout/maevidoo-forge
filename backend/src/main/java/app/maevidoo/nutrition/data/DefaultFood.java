package app.maevidoo.nutrition.data;

/** One line of {@code default-foods.csv}: an ingredient name as a cook writes it and the Ciqual code counted for it. */
public record DefaultFood(String ingredient, String code) {
}
