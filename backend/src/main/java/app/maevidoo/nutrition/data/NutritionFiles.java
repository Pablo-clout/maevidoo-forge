package app.maevidoo.nutrition.data;

import app.maevidoo.nutrition.api.Weight;
import java.math.BigDecimal;
import java.util.Arrays;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import org.springframework.stereotype.Component;

/**
 * The hand-written data files of the zone ({@code resources/nutrition/}): the weight of a unit, the weight
 * of a piece of a food, the food counted by default for a common ingredient (and for a name written with a unit),
 * the words that make a bracket a note. Read once at start-up.
 */
@Component
public class NutritionFiles {

    static final String UNITS = "nutrition/units.csv";
    static final String PIECES = "nutrition/pieces.csv";
    static final String DEFAULT_FOODS = "nutrition/default-foods.csv";
    static final String UNIT_FOODS = "nutrition/unit-foods.csv";
    static final String NOTE_WORDS = "nutrition/note-words.csv";

    private final List<UnitWeight> units;
    private final Map<String, BigDecimal> pieces;
    private final List<DefaultFood> defaultFoods;
    private final List<UnitFood> unitFoods;

    public NutritionFiles() {
        this.units = readUnits();
        Map<String, BigDecimal> byCode = new LinkedHashMap<>();
        for (List<String> row : CsvFile.read(PIECES, List.of("code", "grams", "food"))) {
            if (byCode.put(row.get(0), new BigDecimal(row.get(1))) != null) {
                throw new IllegalStateException(PIECES + ": code " + row.get(0) + " twice");
            }
        }
        this.pieces = Map.copyOf(byCode);
        this.defaultFoods = CsvFile.read(DEFAULT_FOODS, List.of("ingredient", "code", "food")).stream()
                .map(row -> new DefaultFood(row.get(0), row.get(1)))
                .toList();
        this.unitFoods = CsvFile.read(UNIT_FOODS, List.of("ingredient", "unit", "code", "food")).stream()
                .map(row -> new UnitFood(row.get(0), row.get(1), row.get(2)))
                .toList();
    }

    /**
     * The units of {@code units.csv}, read again on each call: for the code that cannot be given this component
     * (the static choice key reads the units of a bracket note through it), which keeps what it reads.
     */
    public static List<UnitWeight> readUnits() {
        return CsvFile.read(UNITS, List.of("unit", "grams", "weight")).stream()
                .map(row -> new UnitWeight(row.get(0), new BigDecimal(row.get(1)), weight(row.get(2))))
                .toList();
    }

    /**
     * The notes of {@code note-words.csv} as written (one or more words each), read again on each call: the
     * static choice key keeps what it reads (HTTP contract § Ingredient name key).
     */
    public static List<String> readNoteWords() {
        return CsvFile.read(NOTE_WORDS, List.of("note")).stream().map(List::getFirst).toList();
    }

    /** The units, in the order of the file. */
    public List<UnitWeight> units() {
        return units;
    }

    /** Grams of one piece, by Ciqual code. */
    public Map<String, BigDecimal> pieces() {
        return pieces;
    }

    /** The default foods, in the order of the file. */
    public List<DefaultFood> defaultFoods() {
        return defaultFoods;
    }

    /** The foods counted for a name written with a unit ({@code unit-foods.csv}), in the order of the file. */
    public List<UnitFood> unitFoods() {
        return unitFoods;
    }

    private static Weight weight(String code) {
        return Arrays.stream(Weight.values()).filter(w -> w.code().equals(code)).findFirst()
                .orElseThrow(() -> new IllegalStateException(UNITS + ": unknown weight " + code));
    }
}
