package app.maevidoo;

import static org.assertj.core.api.Assertions.assertThat;

import java.lang.reflect.Field;
import java.util.List;
import org.junit.jupiter.api.Test;

/**
 * The nutrition zone restates the limits of a recipe ingredient (a zone cannot import another): they stay equal
 * to the recipes' (HTTP contract of nutrition § Limits: « the same as a recipe's »).
 */
class IngredientLimitsTest {

    private static final String RECIPES = "app.maevidoo.recipes.business.RecipeValidator";
    private static final String NUTRITION = "app.maevidoo.nutrition.business.NutritionValidator";
    private static final List<String> SHARED = List.of("SERVINGS_MIN", "SERVINGS_MAX", "LIST_MAX", "NAME_MAX", "UNIT_MAX",
            "DECIMALS_MAX", "QUANTITY_MAX");

    @Test
    void nutritionUsesTheLimitsOfARecipe() throws ReflectiveOperationException {
        for (String name : SHARED) {
            assertThat(constant(NUTRITION, name)).as(name).isEqualTo(constant(RECIPES, name));
        }
    }

    @Test
    void theKeyColumnHoldsTwiceTheLongestName() throws ReflectiveOperationException {
        assertThat(constant("app.maevidoo.nutrition.data.IngredientChoiceEntity", "KEY_LENGTH"))
                .isEqualTo(2 * (int) constant(NUTRITION, "NAME_MAX"));
    }

    private static Object constant(String className, String name) throws ReflectiveOperationException {
        Field field = Class.forName(className).getDeclaredField(name);
        field.setAccessible(true);
        return field.get(null);
    }
}
