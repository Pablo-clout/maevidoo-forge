package app.maevidoo.recipes.api;

import java.math.BigDecimal;

/** One ingredient of a recipe (HTTP contract): quantity and unit optional, name required. */
public record Ingredient(BigDecimal quantity, String unit, String name) {
}
