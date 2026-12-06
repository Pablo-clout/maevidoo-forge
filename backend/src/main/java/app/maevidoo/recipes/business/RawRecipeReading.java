package app.maevidoo.recipes.business;

import app.maevidoo.recipes.api.Ingredient;
import java.math.BigDecimal;
import java.util.List;

/**
 * What a {@link RecipeReader} read on a photo, as it came: nothing checked yet (texts too long, blank lines,
 * an unknown category, a quantity out of range…). {@link RecipeReadingCleaner} makes a {@code RecipeReading}
 * of it. Any value may be null, lists included.
 *
 * @param servings a number as read; only a whole number within the limits is kept
 * @param category a category code as read ({@code dessert}); an unknown one is dropped
 * @param steps    the text of each step, in order
 * @param tags     tags as read; one may hold several separated by commas
 */
public record RawRecipeReading(String title, BigDecimal servings, String category, List<Ingredient> ingredients,
        List<String> steps, List<String> tags) {
}
