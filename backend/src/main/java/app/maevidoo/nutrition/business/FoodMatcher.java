package app.maevidoo.nutrition.business;

import app.maevidoo.nutrition.data.CiqualFood;
import app.maevidoo.nutrition.data.CiqualTable;
import app.maevidoo.nutrition.data.DefaultFood;
import app.maevidoo.nutrition.data.NutritionFiles;
import java.util.Comparator;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.Set;
import org.springframework.stereotype.Component;

/**
 * Finds the food of an ingredient name, without the cook's choice (AC-4): the food of the default list
 * ({@code default-foods.csv}) when the name is there; otherwise the food whose name starts with the words
 * of the ingredient, preferring a raw one, then the shortest name, then the smallest code; otherwise none.
 */
@Component
public class FoodMatcher {

    /** Words that mark a raw food in a Ciqual name (already singular, see {@link NameWords}). */
    private static final Set<String> RAW = Set.of("cru", "crue");
    private static final Comparator<Indexed> PREFERRED = Comparator
            .comparing((Indexed f) -> f.raw() ? 0 : 1)
            .thenComparingInt(f -> f.food().name().length())
            .thenComparingLong(f -> f.food().number());

    private final Map<String, CiqualFood> defaults;
    private final List<Indexed> foods;

    FoodMatcher(CiqualTable table, NutritionFiles files) {
        Map<String, CiqualFood> byKey = new HashMap<>();
        for (DefaultFood entry : files.defaultFoods()) {
            CiqualFood food = table.find(entry.code()).orElseThrow(() ->
                    new IllegalStateException("default food of " + entry.ingredient() + ": unknown code " + entry.code()));
            String key = NameWords.key(NameWords.ofIngredient(entry.ingredient()));
            if (byKey.put(key, food) != null) {
                throw new IllegalStateException("default foods: " + key + " twice");
            }
        }
        this.defaults = Map.copyOf(byKey);
        this.foods = table.foods().stream().map(Indexed::of).toList();
    }

    /** The food found for this ingredient name; empty when none. */
    public Optional<CiqualFood> match(String name) {
        List<String> words = NameWords.ofIngredient(name);
        if (words.isEmpty()) {
            return Optional.empty();
        }
        CiqualFood byDefault = defaults.get(NameWords.key(words));
        if (byDefault != null) {
            return Optional.of(byDefault);
        }
        return foods.stream().filter(f -> f.startsWith(words)).min(PREFERRED).map(Indexed::food);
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
