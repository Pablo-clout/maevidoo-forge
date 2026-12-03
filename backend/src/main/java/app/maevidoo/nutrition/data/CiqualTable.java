package app.maevidoo.nutrition.data;

import java.math.BigDecimal;
import java.util.Arrays;
import java.util.EnumMap;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.stream.Stream;
import org.springframework.stereotype.Component;

/**
 * The Ciqual 2025 food table ({@code nutrition/ciqual-2025.csv}, written by {@code tools/ciqual-import.mjs}),
 * read once at start-up and kept in memory: it only changes with a new Ciqual version.
 */
@Component
public class CiqualTable {

    static final String PATH = "nutrition/ciqual-2025.csv";
    static final String CODE = "code";
    static final String NAME = "name";
    /** Ciqual's markers: no value; a value too small to measure (both "traces" and "< x" count 0). */
    static final String NO_VALUE = "-";
    static final String TRACES = "traces";
    static final String BELOW = "<";

    private final Map<String, CiqualFood> byCode;
    private final List<CiqualFood> foods;

    public CiqualTable() {
        this(PATH);
    }

    CiqualTable(String path) {
        List<String> header = Stream.concat(Stream.of(CODE, NAME), Arrays.stream(Nutrient.values()).map(Nutrient::column))
                .toList();
        Map<String, CiqualFood> foods = new LinkedHashMap<>();
        for (List<String> row : CsvFile.read(path, header)) {
            CiqualFood food = food(row);
            if (foods.put(food.code(), food) != null) {
                throw new IllegalStateException(path + ": food code " + food.code() + " twice");
            }
        }
        this.byCode = Map.copyOf(foods);
        this.foods = List.copyOf(foods.values());
    }

    /** Every food, in the order of the table. */
    public List<CiqualFood> foods() {
        return foods;
    }

    /** The food of this code; empty for an unknown code (or null). */
    public Optional<CiqualFood> find(String code) {
        return code == null ? Optional.empty() : Optional.ofNullable(byCode.get(code));
    }

    private static CiqualFood food(List<String> row) {
        Map<Nutrient, BigDecimal> values = new EnumMap<>(Nutrient.class);
        Nutrient[] nutrients = Nutrient.values();
        for (int i = 0; i < nutrients.length; i++) {
            BigDecimal value = value(row.get(i + 2));
            if (value != null) {
                values.put(nutrients[i], value);
            }
        }
        String code = row.get(0);
        if (code.isEmpty() || !code.chars().allMatch(c -> c >= '0' && c <= '9')) {
            // the contract orders foods by code, read as a number
            throw new IllegalStateException(PATH + ": food code is not a number: " + code);
        }
        return new CiqualFood(code, row.get(1), values);
    }

    /** Null for "-" (no value); 0 for "traces" and "< x"; the number otherwise. */
    static BigDecimal value(String text) {
        if (text.equals(NO_VALUE)) {
            return null;
        }
        if (text.equals(TRACES) || text.startsWith(BELOW)) {
            return BigDecimal.ZERO;
        }
        return new BigDecimal(text);
    }
}
