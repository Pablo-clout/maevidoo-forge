package app.maevidoo.nutrition.api;

import java.math.BigDecimal;

/**
 * The amount of one nutrient (HTTP contract), rounded for output; {@code complete} is false when
 * a counted food has no value for it in the table (counted as 0).
 */
public record Amount(BigDecimal value, boolean complete) {
}
