package app.maevidoo.recipes.business;

import app.maevidoo.recipes.api.Ingredient;
import app.maevidoo.recipes.api.PhotoRef;
import app.maevidoo.recipes.api.Recipe;
import app.maevidoo.recipes.api.RecipeSummary;
import app.maevidoo.recipes.api.Step;
import app.maevidoo.recipes.data.RecipeEntity;
import java.util.List;

/** Turns a stored recipe into the recipe of the HTTP contract (DTO ≠ entity). */
final class RecipeMapper {

    private RecipeMapper() {
    }

    /** The recipe with its photos, cover first ({@code photoIds} in their order). */
    static Recipe toRecipe(RecipeEntity entity, List<Long> photoIds) {
        return new Recipe(entity.id(), entity.title(), entity.servings(), entity.category(),
                entity.ingredients().stream()
                        .map(i -> new Ingredient(RecipeValidator.normalize(i.quantity()), i.unit(), i.name()))
                        .toList(),
                entity.steps().stream().map(s -> new Step(s.text())).toList(),
                entity.tags(), toPhotoRefs(photoIds), entity.version(), entity.createdAt(), entity.editedAt());
    }

    /** One row of the list: ingredients and steps are not read (they stay unloaded); {@code coverPhotoId} may be null. */
    static RecipeSummary toSummary(RecipeEntity entity, Long coverPhotoId) {
        return new RecipeSummary(entity.id(), entity.title(), entity.servings(), entity.category(), entity.tags(),
                coverPhotoId, entity.editedAt());
    }

    static List<PhotoRef> toPhotoRefs(List<Long> photoIds) {
        return photoIds.stream().map(PhotoRef::new).toList();
    }
}
