package app.maevidoo.recipes.api;

import java.time.Instant;

/** One row of the recipe list, without ingredients or steps. */
public record RecipeSummary(Long id, String title, int servings, Instant editedAt) {
}
