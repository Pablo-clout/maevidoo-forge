package app.maevidoo.nutrition.business;

import app.maevidoo.common.business.InputText;
import app.maevidoo.common.business.TextFold;

/**
 * The key a choice is stored under (HTTP contract § Ingredient name key): the name trimmed, inner spaces
 * reduced to one, folded by {@link TextFold}, so that {@code "Œufs"}, {@code "oeufs "} and {@code "œufs"} share one choice.
 */
public final class IngredientKey {

    private IngredientKey() {
    }

    /** The name as cleaned ({@code ChoiceResult.ingredient}). */
    public static String clean(String name) {
        return InputText.clean(name);
    }

    /** The stored key of a name. */
    public static String of(String name) {
        return TextFold.fold(clean(name));
    }
}
