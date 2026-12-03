package app.maevidoo.nutrition.business;

import app.maevidoo.common.business.InputText;
import app.maevidoo.common.data.TextFold;

/**
 * The key a choice is stored under (HTTP contract § Ingredient name key): the matcher's key — the name cleaned,
 * folded by {@link TextFold}, leading articles and text in brackets dropped, a plural {@code s}/{@code x} taken off
 * each word — so that {@code "Œufs"}, {@code "oeuf "} and {@code "d'oeufs"} share one choice.
 */
public final class IngredientKey {

    private IngredientKey() {
    }

    /** The name as cleaned ({@code ChoiceResult.ingredient}): trimmed, inner spaces reduced to one. */
    public static String clean(String name) {
        return InputText.clean(name);
    }

    /** The stored key of a name; empty when the name holds no letter nor digit. */
    public static String of(String name) {
        return NameWords.key(NameWords.ofIngredient(clean(name)));
    }
}
