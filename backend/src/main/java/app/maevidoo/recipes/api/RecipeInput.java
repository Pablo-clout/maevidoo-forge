package app.maevidoo.recipes.api;

import java.util.List;

/**
 * Body of a creation ({@code POST /api/recipes}); unknown fields are ignored. {@code category} is a code
 * of {@link RecipeCategory}, read as a text so that an unknown one is a field error, not an unreadable body.
 * {@code tags} may be absent or null: the recipe then has no tag.
 */
public record RecipeInput(String title, Integer servings, String category, List<Ingredient> ingredients,
        List<Step> steps, List<String> tags) {

    /**
     * HTTP header of a creation: a UUID the client draws once per recipe it creates, and sends again with the
     * same body when it does not know whether the first one arrived; a key already seen gives back the recipe
     * it created instead of a second one. Also the {@code field} of its error ({@code format}).
     */
    public static final String IDEMPOTENCY_KEY = "Idempotency-Key";

    /**
     * Longest tag once folded (lower case, without accents: the key its suggestions search on), a limit of the
     * contract ({@code too_long} on {@code tags[n]}). Folding may lengthen a tag (a hangul syllable becomes 2 or 3
     * letters), so a tag of 30 characters may not fit. Declared here, where the rules ({@code business}) and the
     * column that stores the key ({@code data}) can both read it.
     */
    public static final int TAG_FOLDED_MAX = 60;
}
