package app.maevidoo.nutrition.business;

import app.maevidoo.common.api.PageResult;
import app.maevidoo.common.business.FieldError;
import app.maevidoo.common.business.InvalidInputException;
import app.maevidoo.common.business.PageQuery;
import app.maevidoo.nutrition.api.Food;
import app.maevidoo.nutrition.data.CiqualFood;
import app.maevidoo.nutrition.data.CiqualTable;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.List;
import org.springframework.stereotype.Component;

/**
 * The food search of the choice screen (HTTP contract § Food search): the words of {@code q} by the key's rule
 * ({@link NameWords}: articles and brackets dropped, singular); a food is listed when each word is found in its
 * name, folded and singular ({@code oeufs} finds « Oeuf cru »). Names starting with the first word first, then the
 * shorter names, then by code. When the words find nothing, the default food of {@code q} is the one food listed
 * ({@code "crème fraîche"}: no Ciqual name holds « fraîche », the default list names the cream counted).
 */
@Component
public class FoodSearch {

    private final List<Searchable> foods;
    private final FoodMatcher matcher;

    FoodSearch(CiqualTable table, FoodMatcher matcher) {
        this.matcher = matcher;
        this.foods = table.foods().stream().map(f -> new Searchable(f, NameWords.searchText(f.name()))).toList();
    }

    /**
     * One page of the foods matching {@code query}. Throws {@link InvalidInputException} with every faulty
     * parameter at once: {@code q} absent, blank, too long, without a word or with a control character;
     * {@code page}/{@code size} out of range.
     */
    public PageResult<Food> search(String query, Integer page, Integer size) {
        List<FieldError> errors = new ArrayList<>();
        List<String> words = NutritionValidator.validateQuery(query, errors);
        PageQuery pageQuery = null;
        try {
            pageQuery = PageQuery.of(page, size);
        } catch (InvalidInputException e) {
            errors.addAll(e.errors());
        }
        NutritionValidator.throwIfAny(errors);

        String first = words.getFirst();
        List<Food> found = foods.stream()
                .filter(f -> words.stream().allMatch(f.text()::contains))
                .sorted(Comparator.comparing((Searchable f) -> f.text().startsWith(first) ? 0 : 1)
                        .thenComparingInt(f -> f.food().name().length())
                        .thenComparingLong(f -> f.food().number()))
                .map(f -> new Food(f.food().code(), f.food().name()))
                .toList();
        if (found.isEmpty()) {
            found = matcher.byDefault(query).map(f -> List.of(new Food(f.code(), f.name()))).orElse(List.of());
        }
        long from = (long) pageQuery.page() * pageQuery.size();
        List<Food> items = from >= found.size() ? List.of()
                : found.subList((int) from, (int) Math.min(found.size(), from + pageQuery.size()));
        int totalPages = (found.size() + pageQuery.size() - 1) / pageQuery.size();
        return new PageResult<>(items, pageQuery.page(), pageQuery.size(), found.size(), totalPages);
    }

    /** A food with its search text ({@link NameWords#searchText}) computed once. */
    private record Searchable(CiqualFood food, String text) {
    }
}
