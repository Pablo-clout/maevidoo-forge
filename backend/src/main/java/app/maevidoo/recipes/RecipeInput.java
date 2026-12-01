package app.maevidoo.recipes;

import java.util.List;

/** Body of a creation ({@code POST /api/recipes}); unknown fields are ignored. */
public record RecipeInput(String title, Integer servings, List<Ingredient> ingredients, List<Step> steps) {
}
