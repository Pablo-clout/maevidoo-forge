package app.maevidoo.nutrition.api;

import java.math.BigDecimal;

/**
 * What was counted for one ingredient line (HTTP contract): the food, how it was found, and the weight
 * counted for the whole recipe ({@code grams} null when the line is not counted).
 */
public record IngredientComposition(String name, Food food, MatchedBy matchedBy, BigDecimal grams, Weight weight) {
}
