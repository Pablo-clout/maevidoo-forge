package app.maevidoo.nutrition.business;

import app.maevidoo.common.business.InputText;
import app.maevidoo.common.data.TextFold;

/**
 * The key a choice is stored under (HTTP contract § Ingredient name key): the name cleaned, folded by {@link TextFold},
 * leading articles dropped, the words in brackets kept as words, a plural {@code s}/{@code x} taken off each word — the
 * folded key of the matcher's first try, not its key with accents ({@link FoodMatcher} looks a default food up by its
 * accents first). So {@code "Œufs"}, {@code "oeuf "} and {@code "d'oeufs"} share one choice, and
 * {@code "farine (T110)"}, {@code "farine (T45)"} and {@code "farine"} have one each (nutrition/T03).
 * A bracket is split into parts on its commas; a part that is a note, not a variant — it starts with a word of
 * {@code note-words.csv}, or it is a quantity with its unit — is left out, every other part stays:
 * {@code "beurre (pour le moule)"}, {@code "sel (facultatif)"}, {@code "farine (environ 200 g)"} share the choice of
 * {@code "beurre"}, {@code "sel"}, {@code "farine"}; {@code "sucre (glace, pour décorer)"} has the key
 * {@code "sucre glace"}; {@code "farine (T45 de préférence)"} and {@code "chocolat (noir pour pâtisserie)"} stay
 * variants (nutrition/T04 mend); a name with no word outside its brackets
 * ({@code "(facultatif)"}, {@code "()"}) has an empty key (nutrition/T04).
 * A key stored before brackets were kept is read as the key of the name without them; there is no fallback from a
 * variant to the plain name, so a choice for {@code "farine"} never applies to {@code "farine (T45)"}.
 */
public final class IngredientKey {

    private IngredientKey() {
    }

    /** The name as cleaned ({@code ChoiceResult.ingredient}): trimmed, inner spaces reduced to one. */
    public static String clean(String name) {
        return InputText.clean(name);
    }

    /** The stored key of a name; empty when the name holds no letter nor digit outside its brackets. */
    public static String of(String name) {
        return NameWords.key(NameWords.ofIngredient(clean(name), true));
    }
}
