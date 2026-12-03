package app.maevidoo.recipes.business;

import app.maevidoo.common.api.FieldCode;
import app.maevidoo.common.business.FieldError;
import app.maevidoo.common.business.InvalidInputException;
import app.maevidoo.recipes.api.RecipeCategory;
import app.maevidoo.recipes.data.TextFold;
import java.util.ArrayList;
import java.util.Arrays;
import java.util.List;
import java.util.regex.Pattern;

/**
 * What the list is filtered on: the words of the search (folded, each must be found in the title,
 * an ingredient or a tag), a category and a tag, each optional.
 */
public record RecipeFilter(List<String> words, RecipeCategory category, String tag) {

    /** Names of the query parameters (HTTP contract), also the {@code field} of their errors. */
    public static final String QUERY = "q";
    public static final String CATEGORY = "category";
    public static final String TAG = "tag";

    static final int QUERY_MAX = 100;
    private static final Pattern SPACES = Pattern.compile("[\\s\\p{Zs}]+");

    public static final RecipeFilter NONE = new RecipeFilter(List.of(), null, null);

    public RecipeFilter {
        words = List.copyOf(words);
    }

    /**
     * Reads the parameters sent; blank or absent ones filter nothing. Throws {@link InvalidInputException}
     * with {@code too_long} on {@code q} past {@value #QUERY_MAX} characters, {@code format} on an unknown category.
     */
    public static RecipeFilter of(String query, String category, String tag) {
        List<FieldError> errors = new ArrayList<>();
        String q = RecipeValidator.trim(query);
        List<String> words = List.of();
        if (q != null && q.length() > QUERY_MAX) {
            errors.add(FieldError.of(QUERY, FieldCode.TOO_LONG, "error.recipe.query.too_long", QUERY_MAX));
        } else if (q != null && !q.isEmpty()) {
            words = Arrays.stream(SPACES.split(TextFold.fold(q))).filter(w -> !w.isEmpty()).distinct().toList();
        }
        String categoryCode = RecipeValidator.trim(category);
        RecipeCategory chosen = null;
        if (categoryCode != null && !categoryCode.isEmpty()) {
            chosen = RecipeCategory.fromCode(categoryCode).orElse(null);
            if (chosen == null) {
                errors.add(FieldError.of(CATEGORY, FieldCode.FORMAT, "error.recipe.category.format"));
            }
        }
        if (!errors.isEmpty()) {
            throw new InvalidInputException(errors);
        }
        String cleanedTag = RecipeValidator.cleanTag(tag);
        return new RecipeFilter(words, chosen, cleanedTag == null || cleanedTag.isEmpty() ? null : cleanedTag);
    }
}
