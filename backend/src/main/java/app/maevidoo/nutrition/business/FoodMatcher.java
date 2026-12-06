package app.maevidoo.nutrition.business;

import app.maevidoo.nutrition.data.CiqualFood;
import app.maevidoo.nutrition.data.CiqualTable;
import app.maevidoo.nutrition.data.DefaultFood;
import app.maevidoo.nutrition.data.NutritionFiles;
import app.maevidoo.nutrition.data.UnitFood;
import java.util.Comparator;
import java.util.HashMap;
import java.util.HashSet;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.Set;
import org.springframework.stereotype.Component;

/**
 * Finds the food of an ingredient name, without the cook's choice (AC-4, HTTP contract § Matching): the food of
 * the default list ({@code default-foods.csv}) when the name is there; otherwise the food whose name starts with
 * the words of the ingredient, preferring a raw one, then the shortest name, then the smallest code; otherwise none.
 * The full name is tried first, then the name without its brackets ({@code "farine (T45)"} → T45, else T55);
 * a bracket that is a note is never part of the name ({@link NameWords#withoutNotes}). Written with a unit, a name
 * first takes the food of {@code unit-foods.csv} ({@code "1 cube"} of {@code "bouillon"}: the dehydrated stock).
 */
@Component
public class FoodMatcher {

    /** Words that mark a raw food in a Ciqual name (already singular, see {@link NameWords}). */
    private static final Set<String> RAW = Set.of("cru", "crue");
    /** Between the name and the unit of a {@code unit-foods.csv} key: never in a key of words. */
    private static final String UNIT_SEPARATOR = "|";
    private static final Comparator<Indexed> PREFERRED = Comparator
            .comparing((Indexed f) -> f.raw() ? 0 : 1)
            .thenComparingInt(f -> f.food().name().length())
            .thenComparingLong(f -> f.food().number());

    /** Default foods by their name with accents ({@link NameWords#accentKey}); an empty value = no food on purpose. */
    private final Map<String, Optional<CiqualFood>> byAccentKey;
    /** Default foods by folded key; a key two different defaults share ({@code pâte}, {@code pâté}) is left out. */
    private final Map<String, Optional<CiqualFood>> byKey;
    private final List<Indexed> foods;
    /** Foods of {@code unit-foods.csv} by the folded key of the name, then {@link NameWords#unitKey} of the unit. */
    private final Map<String, CiqualFood> byUnit;

    FoodMatcher(CiqualTable table, NutritionFiles files) {
        Map<String, Optional<CiqualFood>> accented = new HashMap<>();
        Map<String, Optional<CiqualFood>> folded = new HashMap<>();
        Set<String> ambiguous = new HashSet<>();
        for (DefaultFood entry : files.defaultFoods()) {
            Optional<CiqualFood> food = entry.isNone() ? Optional.empty() : Optional.of(table.find(entry.code())
                    .orElseThrow(() -> new IllegalStateException(
                            "default food of " + entry.ingredient() + ": unknown code " + entry.code())));
            String accentKey = NameWords.accentKey(entry.ingredient(), true);
            if (accented.put(accentKey, food) != null) {
                throw new IllegalStateException("default foods: " + accentKey + " twice");
            }
            String key = NameWords.key(NameWords.ofIngredient(entry.ingredient(), true));
            Optional<CiqualFood> before = folded.put(key, food);
            if (before != null && !before.equals(food)) {
                ambiguous.add(key);
            }
        }
        ambiguous.forEach(folded::remove);
        this.byAccentKey = Map.copyOf(accented);
        this.byKey = Map.copyOf(folded);
        this.foods = table.foods().stream().map(Indexed::of).toList();
        Map<String, CiqualFood> unitFoods = new HashMap<>();
        for (UnitFood entry : files.unitFoods()) {
            CiqualFood food = table.find(entry.code()).orElseThrow(() -> new IllegalStateException(
                    "unit food of " + entry.ingredient() + ": unknown code " + entry.code()));
            String key = unitFoodKey(NameWords.ofIngredient(entry.ingredient(), true), entry.unit());
            if (unitFoods.put(key, food) != null) {
                throw new IllegalStateException("unit foods: " + key + " twice");
            }
        }
        this.byUnit = Map.copyOf(unitFoods);
    }

    /** The food found for this ingredient name; empty when none. */
    public Optional<CiqualFood> match(String name) {
        return match(name, null);
    }

    /**
     * The food found for this ingredient name written with {@code unit} (null: none): the food of
     * {@code unit-foods.csv} for that name and unit first, then as {@link #match(String)}.
     */
    public Optional<CiqualFood> match(String name, String unit) {
        for (boolean keepBrackets : new boolean[] {true, false}) {
            List<String> words = NameWords.ofIngredient(name, keepBrackets);
            if (words.isEmpty()) {
                continue;
            }
            CiqualFood withUnit = unit == null ? null : byUnit.get(unitFoodKey(words, unit));
            if (withUnit != null) {
                return Optional.of(withUnit);
            }
            Optional<CiqualFood> byDefault = byDefault(name, words, keepBrackets);
            if (byDefault != null) {
                return byDefault;
            }
            Optional<CiqualFood> byPrefix = foods.stream().filter(f -> f.startsWith(words)).min(PREFERRED)
                    .map(Indexed::food);
            if (byPrefix.isPresent()) {
                return byPrefix;
            }
        }
        return Optional.empty();
    }

    /**
     * The food of the default list for this name ({@code default-foods.csv}), the full name tried first, then the
     * name without its brackets; empty when the name is not there, or there on purpose without a food
     * ({@code "pâte"}). The food search offers it when its words find nothing ({@code "crème fraîche"}).
     */
    public Optional<CiqualFood> byDefault(String name) {
        for (boolean keepBrackets : new boolean[] {true, false}) {
            List<String> words = NameWords.ofIngredient(name, keepBrackets);
            Optional<CiqualFood> found = words.isEmpty() ? null : byDefault(name, words, keepBrackets);
            if (found != null) {
                return found;
            }
        }
        return Optional.empty();
    }

    /** The default food of a name: by its key with accents, else by its folded key; null when not in the list. */
    private Optional<CiqualFood> byDefault(String name, List<String> words, boolean keepBrackets) {
        Optional<CiqualFood> found = byAccentKey.get(NameWords.accentKey(name, keepBrackets));
        return found != null ? found : byKey.get(NameWords.key(words));
    }

    private static String unitFoodKey(List<String> words, String unit) {
        return NameWords.key(words) + UNIT_SEPARATOR + NameWords.unitKey(unit);
    }

    /** A food with the words of its name, computed once. */
    private record Indexed(CiqualFood food, List<String> words, boolean raw) {

        static Indexed of(CiqualFood food) {
            List<String> words = NameWords.of(food.name());
            return new Indexed(food, words, words.stream().anyMatch(RAW::contains));
        }

        boolean startsWith(List<String> prefix) {
            return words.size() >= prefix.size() && words.subList(0, prefix.size()).equals(prefix);
        }
    }
}
