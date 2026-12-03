package app.maevidoo.recipes.business;

import app.maevidoo.recipes.api.Ingredient;
import app.maevidoo.recipes.api.Recipe;
import app.maevidoo.recipes.api.RecipeSummary;
import app.maevidoo.recipes.api.Step;
import app.maevidoo.recipes.data.RecipeEntity;

/** Turns a stored recipe into the recipe of the HTTP contract (DTO ≠ entity). */
final class RecipeMapper {

    private RecipeMapper() {
    }

    static Recipe toRecipe(RecipeEntity entity) {
        return new Recipe(entity.id(), entity.title(), entity.servings(), entity.category(),
                entity.ingredients().stream()
                        .map(i -> new Ingredient(RecipeValidator.normalize(i.quantity()), i.unit(), i.name()))
                        .toList(),
                entity.steps().stream().map(s -> new Step(s.text())).toList(),
                entity.tags(), entity.version(), entity.createdAt(), entity.editedAt());
    }

    /** One row of the list: ingredients and steps are not read (they stay unloaded). */
    static RecipeSummary toSummary(RecipeEntity entity) {
        return new RecipeSummary(entity.id(), entity.title(), entity.servings(), entity.category(), entity.tags(),
                entity.editedAt());
    }
}
