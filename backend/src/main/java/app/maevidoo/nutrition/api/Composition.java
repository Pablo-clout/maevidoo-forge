package app.maevidoo.nutrition.api;

import java.util.List;

/**
 * The composition of a dish (HTTP contract): the whole recipe and one serving, the ingredients in the order sent,
 * whether a counted weight is estimated, and how many lines are not counted.
 */
public record Composition(int servings, Nutrients total, Nutrients perServing, List<IngredientComposition> ingredients,
        boolean estimated, int uncounted) {

    public Composition {
        ingredients = List.copyOf(ingredients);
    }
}
