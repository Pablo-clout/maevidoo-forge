package app.maevidoo.recipes.api;

import java.util.List;

/** Body of an edit ({@code PUT /api/recipes/{id}}): the input and the {@code version} read. */
public record RecipeEdit(String title, Integer servings, String category, List<Ingredient> ingredients,
        List<Step> steps, List<String> tags, Long version) {

    /** The input without the version, to validate it like a creation. */
    public RecipeInput input() {
        return new RecipeInput(title, servings, category, ingredients, steps, tags);
    }
}
