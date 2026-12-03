package app.maevidoo.recipes.business;

import app.maevidoo.common.api.FieldCode;
import app.maevidoo.common.business.FieldError;
import app.maevidoo.common.business.InputText;
import app.maevidoo.common.business.InvalidInputException;
import app.maevidoo.common.business.TextFold;
import app.maevidoo.recipes.api.RecipeCategory;
import java.util.ArrayList;
import java.util.Arrays;
import java.util.List;
import java.util.regex.Pattern;

/**
 * What the list is filtered on: the words of the search (folded, each must be found in the title,
 * an ingredient or a tag), a category and a tag, each optional.
 */
public record RecipeFilter(List<String> words, RecipeCategory category, List<String> tags) {

    /** Names of the query parameters (HTTP contract), also the {@code field} of their errors. */
    public static final String QUERY = "q";
    public static final String CATEGORY = "category";
    public static final String TAG = "tag";

    static final int QUERY_MAX = 100;
    /** As many tags as a recipe can carry: more could match nothing. */
    static final int TAGS_MAX = RecipeValidator.TAGS_MAX;
    private static final Pattern SPACES = Pattern.compile("[\\s\\p{Zs}]+");

    public static final RecipeFilter NONE = new RecipeFilter(List.of(), null, List.of());

    public RecipeFilter {
        words = List.copyOf(words);
        tags = List.copyOf(tags);
    }

    /**
     * Reads the parameters sent; blank or absent ones filter nothing. Throws {@link InvalidInputException}
     * with {@code too_long} on {@code q} past {@value #QUERY_MAX} characters, {@code format} on an unknown category,
     * {@code list_too_long} on {@code tag} past {@value #TAGS_MAX} tags. Tags are cleaned like a recipe's, blank ones dropped.
     */
    public static RecipeFilter of(String query, String category, List<String> tags) {
        List<FieldError> errors = new ArrayList<>();
        String q = InputText.trim(query);
        List<String> words = List.of();
        if (q != null && q.length() > QUERY_MAX) {
            errors.add(FieldError.of(QUERY, FieldCode.TOO_LONG, "error.recipe.query.too_long", QUERY_MAX));
        } else if (q != null && !q.isEmpty()) {
            words = Arrays.stream(SPACES.split(TextFold.fold(q))).filter(w -> !w.isEmpty()).distinct().toList();
        }
        String categoryCode = InputText.trim(category);
        RecipeCategory chosen = null;
        if (categoryCode != null && !categoryCode.isEmpty()) {
            chosen = RecipeCategory.fromCode(categoryCode).orElse(null);
            if (chosen == null) {
                errors.add(FieldError.of(CATEGORY, FieldCode.FORMAT, "error.recipe.category.format"));
            }
        }
        List<String> cleanedTags = tags == null ? List.of() : tags.stream()
                .map(RecipeValidator::cleanTag).filter(t -> t != null && !t.isEmpty()).distinct().toList();
        if (cleanedTags.size() > TAGS_MAX) {
            errors.add(FieldError.of(TAG, FieldCode.LIST_TOO_LONG, "error.recipe.tags.list_too_long", TAGS_MAX));
        }
        if (!errors.isEmpty()) {
            throw new InvalidInputException(errors);
        }
        return new RecipeFilter(words, chosen, cleanedTags);
    }
}
