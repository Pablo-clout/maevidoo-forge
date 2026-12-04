package app.maevidoo.nutrition.business;

import app.maevidoo.nutrition.data.CiqualFood;
import app.maevidoo.nutrition.data.CiqualTable;
import app.maevidoo.nutrition.data.DefaultFood;
import app.maevidoo.nutrition.data.NutritionFiles;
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
 * The full name is tried first, then the name without its brackets ({@code "farine (T45)"} → T45, else T55).
 */
@Component
public class FoodMatcher {

    /** Words that mark a raw food in a Ciqual name (already singular, see {@link NameWords}). */
    private static final Set<String> RAW = Set.of("cru", "crue");
    private static final Comparator<Indexed> PREFERRED = Comparator
            .comparing((Indexed f) -> f.raw() ? 0 : 1)
            .thenComparingInt(f -> f.food().name().length())
            .thenComparingLong(f -> f.food().number());

    /** Default foods by their name with accents ({@link NameWords#accentKey}); an empty value = no food on purpose. */
    private final Map<String, Optional<CiqualFood>> byAccentKey;
    /** Default foods by folded key; a key two different defaults share ({@code pâte}, {@code pâté}) is left out. */
    private final Map<String, Optional<CiqualFood>> byKey;
    private final List<Indexed> foods;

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
    }

    /** The food found for this ingredient name; empty when none. */
    public Optional<CiqualFood> match(String name) {
        for (boolean keepBrackets : new boolean[] {true, false}) {
            List<String> words = NameWords.ofIngredient(name, keepBrackets);
            if (words.isEmpty()) {
                continue;
            }
            Optional<CiqualFood> byDefault = byAccentKey.get(NameWords.accentKey(name, keepBrackets));
            if (byDefault == null) {
                byDefault = byKey.get(NameWords.key(words));
            }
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
