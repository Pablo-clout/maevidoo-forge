package app.maevidoo.recipes.api;

import java.time.Instant;
import java.util.List;

/**
 * A full recipe as the API returns it; ingredients, steps and tags in the order entered, photos cover first
 * ({@code []} when none).
 */
public record Recipe(Long id, String title, int servings, RecipeCategory category, List<Ingredient> ingredients,
        List<Step> steps, List<String> tags, List<PhotoRef> photos, long version, Instant createdAt,
        Instant editedAt) {
}
