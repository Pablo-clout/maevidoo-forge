package app.maevidoo.nutrition.business;

import app.maevidoo.common.api.PageResult;
import app.maevidoo.common.business.FieldError;
import app.maevidoo.common.business.InvalidInputException;
import app.maevidoo.common.business.PageQuery;
import app.maevidoo.common.business.TextFold;
import app.maevidoo.nutrition.api.Food;
import app.maevidoo.nutrition.data.CiqualFood;
import app.maevidoo.nutrition.data.CiqualTable;
import java.util.ArrayList;
import java.util.Arrays;
import java.util.Comparator;
import java.util.List;
import java.util.regex.Pattern;
import org.springframework.stereotype.Component;

/**
 * The food search of the choice screen (HTTP contract § Food search): the foods whose folded name holds
 * every word of the query, those starting with the first word first, then the shorter names, then by code.
 */
@Component
public class FoodSearch {

    private static final Pattern SPACES = Pattern.compile("[\\s\\p{Zs}]+");

    private final List<Folded> foods;

    FoodSearch(CiqualTable table) {
        this.foods = table.foods().stream().map(f -> new Folded(f, TextFold.fold(f.name()))).toList();
    }

    /**
     * One page of the foods matching {@code query}. Throws {@link InvalidInputException} with every faulty
     * parameter at once: {@code q} absent, blank or too long, {@code page}/{@code size} out of range.
     */
    public PageResult<Food> search(String query, Integer page, Integer size) {
        List<FieldError> errors = new ArrayList<>();
        String q = null;
        try {
            q = NutritionValidator.validateQuery(query);
        } catch (InvalidInputException e) {
            errors.addAll(e.errors());
        }
        PageQuery pageQuery = null;
        try {
            pageQuery = PageQuery.of(page, size);
        } catch (InvalidInputException e) {
            errors.addAll(e.errors());
        }
        NutritionValidator.throwIfAny(errors);

        List<String> words = Arrays.stream(SPACES.split(TextFold.fold(q))).filter(w -> !w.isEmpty()).distinct().toList();
        String first = words.getFirst();
        List<Food> found = foods.stream()
                .filter(f -> words.stream().allMatch(f.name()::contains))
                .sorted(Comparator.comparing((Folded f) -> f.name().startsWith(first) ? 0 : 1)
                        .thenComparingInt(f -> f.name().length())
                        .thenComparingLong(f -> f.food().number()))
                .map(f -> new Food(f.food().code(), f.food().name()))
                .toList();
        long from = (long) pageQuery.page() * pageQuery.size();
        List<Food> items = from >= found.size() ? List.of()
                : found.subList((int) from, (int) Math.min(found.size(), from + pageQuery.size()));
        int totalPages = (found.size() + pageQuery.size() - 1) / pageQuery.size();
        return new PageResult<>(items, pageQuery.page(), pageQuery.size(), found.size(), totalPages);
    }

    /** A food with its name folded once. */
    private record Folded(CiqualFood food, String name) {
    }
}
