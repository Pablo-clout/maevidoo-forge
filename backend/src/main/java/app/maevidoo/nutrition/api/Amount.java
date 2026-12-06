package app.maevidoo.nutrition.api;

import java.math.BigDecimal;

/**
 * The amount of one nutrient (HTTP contract), rounded for output; {@code complete} is false when
 * a counted food has no value for it in the table (counted as 0); {@code known} is false when no counted food has a
 * value for it — none of them, or no counted ingredient at all: the value is unknown, not 0 (nutrition/T04).
 */
public record Amount(BigDecimal value, boolean complete, boolean known) {
}
