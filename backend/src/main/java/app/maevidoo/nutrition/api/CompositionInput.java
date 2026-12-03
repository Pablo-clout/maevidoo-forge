package app.maevidoo.nutrition.api;

import java.util.List;

/** Body of {@code POST /api/nutrition/composition}: the servings and the ingredients the front end shows. */
public record CompositionInput(Integer servings, List<IngredientLine> ingredients) {
}
