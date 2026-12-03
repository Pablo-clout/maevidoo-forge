package app.maevidoo.recipes.api;

import java.time.Instant;
import java.util.List;

/** A full recipe as the API returns it; ingredients and steps in the order entered. */
public record Recipe(Long id, String title, int servings, List<Ingredient> ingredients, List<Step> steps,
        long version, Instant createdAt, Instant editedAt) {
}
