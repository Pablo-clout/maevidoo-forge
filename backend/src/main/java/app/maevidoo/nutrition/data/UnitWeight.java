package app.maevidoo.nutrition.data;

import app.maevidoo.nutrition.api.Weight;
import java.math.BigDecimal;

/** One line of {@code units.csv}: a unit as written, the grams of one of it, and how sure that weight is. */
public record UnitWeight(String unit, BigDecimal grams, Weight weight) {
}
