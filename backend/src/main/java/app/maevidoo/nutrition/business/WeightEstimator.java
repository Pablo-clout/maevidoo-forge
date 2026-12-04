package app.maevidoo.nutrition.business;

import app.maevidoo.nutrition.api.Weight;
import app.maevidoo.nutrition.data.CiqualFood;
import app.maevidoo.nutrition.data.CiqualTable;
import app.maevidoo.nutrition.data.NutritionFiles;
import app.maevidoo.nutrition.data.UnitWeight;
import java.math.BigDecimal;
import java.util.HashMap;
import java.util.Map;
import org.springframework.stereotype.Component;

/**
 * The weight of an ingredient line (AC-3): a mass is exact; a volume (1 g per ml), a household measure
 * ({@code units.csv}) or a line without unit (the typical piece of the food counted, {@code pieces.csv})
 * is estimated; anything else (no quantity, unknown unit, no piece weight) is unknown.
 */
@Component
public class WeightEstimator {

    private final Map<String, UnitWeight> units;
    private final Map<String, BigDecimal> pieces;

    WeightEstimator(CiqualTable table, NutritionFiles files) {
        Map<String, UnitWeight> byKey = new HashMap<>();
        for (UnitWeight unit : files.units()) {
            UnitWeight before = byKey.put(NameWords.unitKey(unit.unit()), unit);
            if (before != null && (before.grams().compareTo(unit.grams()) != 0 || before.weight() != unit.weight())) {
                throw new IllegalStateException("units: " + unit.unit() + " and " + before.unit() + " read alike");
            }
        }
        this.units = Map.copyOf(byKey);
        files.pieces().keySet().forEach(code -> table.find(code).orElseThrow(() ->
                new IllegalStateException("piece weights: unknown code " + code)));
        this.pieces = files.pieces();
    }

    /** A weight in grams for the whole recipe (null when unknown) and how it is known. */
    public record Estimate(BigDecimal grams, Weight weight) {

        static final Estimate UNKNOWN = new Estimate(null, Weight.UNKNOWN);
    }

    /**
     * The weight of {@code quantity} {@code unit} (unit null: pieces) of {@code food} (null when no food matched:
     * a piece then has no weight). Unrounded: rounding happens at output only.
     */
    public Estimate estimate(BigDecimal quantity, String unit, CiqualFood food) {
        return estimate(quantity, unit, food, null);
    }

    /**
     * As {@link #estimate(BigDecimal, String, CiqualFood)}; a piece of {@code food} with no known weight takes the
     * piece weight of {@code fallback} (the automatic match of the name, when the food counted is the cook's choice:
     * HTTP contract § Weights). {@code fallback} may be null.
     */
    public Estimate estimate(BigDecimal quantity, String unit, CiqualFood food, CiqualFood fallback) {
        if (quantity == null) {
            return Estimate.UNKNOWN;
        }
        if (unit == null) {
            BigDecimal piece = piece(food);
            if (piece == null) {
                piece = piece(fallback);
            }
            return piece == null ? Estimate.UNKNOWN : new Estimate(quantity.multiply(piece), Weight.ESTIMATED);
        }
        UnitWeight known = units.get(NameWords.unitKey(unit));
        return known == null ? Estimate.UNKNOWN : new Estimate(quantity.multiply(known.grams()), known.weight());
    }

    private BigDecimal piece(CiqualFood food) {
        return food == null ? null : pieces.get(food.code());
    }
}
