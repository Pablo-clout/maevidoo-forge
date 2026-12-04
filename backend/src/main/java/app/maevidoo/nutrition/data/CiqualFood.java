package app.maevidoo.nutrition.data;

import java.math.BigDecimal;
import java.util.Collections;
import java.util.EnumMap;
import java.util.Map;
import java.util.Optional;

/**
 * One food of the Ciqual table: its code, its name and its values per 100 g. A nutrient without value
 * in the table ({@code -}) is absent; {@code traces} and {@code < x} are 0.
 */
public record CiqualFood(String code, String name, Map<Nutrient, BigDecimal> per100g) {

    public CiqualFood {
        per100g = Collections.unmodifiableMap(per100g.isEmpty() ? new EnumMap<>(Nutrient.class) : new EnumMap<>(per100g));
    }

    /** The value per 100 g of {@code nutrient}; empty when the table gives none. */
    public Optional<BigDecimal> per100g(Nutrient nutrient) {
        return Optional.ofNullable(per100g.get(nutrient));
    }

    /** The code as a number, for the "then by code" orders of the contract (every Ciqual code is numeric). */
    public long number() {
        return Long.parseLong(code);
    }
}
