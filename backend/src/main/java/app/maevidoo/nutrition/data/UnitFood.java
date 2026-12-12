package app.maevidoo.nutrition.data;

/**
 * One line of {@code unit-foods.csv}: an ingredient name and a unit as a cook writes them, and the Ciqual code
 * counted for that name written with that unit ({@code "1 cube"} of {@code "bouillon"}: the dehydrated stock).
 */
public record UnitFood(String ingredient, String unit, String code) {
}
