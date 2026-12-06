package app.maevidoo.recipes.api;

import java.util.List;

/**
 * The draft of a recipe read on a photo ({@code POST /api/recipes/readings}): what the front end puts in the
 * "new recipe" form. Never stored. Every value is within the limits of the contract; what was not read is
 * {@code null} (title, servings, category) or an empty list.
 */
public record RecipeReading(String title, Integer servings, RecipeCategory category, List<Ingredient> ingredients,
        List<Step> steps, List<String> tags) {

    public RecipeReading {
        ingredients = List.copyOf(ingredients);
        steps = List.copyOf(steps);
        tags = List.copyOf(tags);
    }
}
