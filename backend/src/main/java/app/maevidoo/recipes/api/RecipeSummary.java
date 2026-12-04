package app.maevidoo.recipes.api;

import java.time.Instant;
import java.util.List;

/**
 * One row of the recipe list, without ingredients or steps; {@code coverPhotoId} is the first photo,
 * null when the recipe has none.
 */
public record RecipeSummary(Long id, String title, int servings, RecipeCategory category, List<String> tags,
        Long coverPhotoId, Instant editedAt) {
}
