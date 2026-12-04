package app.maevidoo.nutrition.api;

import java.math.BigDecimal;

/** One ingredient line sent to compute a composition (HTTP contract): as in a recipe, quantity and unit optional. */
public record IngredientLine(BigDecimal quantity, String unit, String name) {
}
