package app.maevidoo.recipes.api;

import java.time.Instant;
import java.util.List;

/** One row of the recipe list, without ingredients or steps. */
public record RecipeSummary(Long id, String title, int servings, RecipeCategory category, List<String> tags,
        Instant editedAt) {
}
