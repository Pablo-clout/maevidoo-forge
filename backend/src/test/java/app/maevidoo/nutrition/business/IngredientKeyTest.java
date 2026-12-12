package app.maevidoo.nutrition.business;

import static org.assertj.core.api.Assertions.assertThat;

import app.maevidoo.common.api.FieldCode;
import app.maevidoo.common.business.FieldError;
import java.util.ArrayList;
import java.util.List;
import org.junit.jupiter.api.Test;

class IngredientKeyTest {

    @Test
    void oneKeyForTheSpellingsOfAName() {
        // D1: the matcher's key — folded, articles dropped, singular
        assertThat(IngredientKey.of("Œufs")).isEqualTo("oeuf");
        assertThat(IngredientKey.of("oeuf ")).isEqualTo("oeuf");
        assertThat(IngredientKey.of("d'oeufs")).isEqualTo("oeuf");
        assertThat(IngredientKey.of("  Crème   fraîche ")).isEqualTo("creme fraiche");
        assertThat(IngredientKey.of("\u0301\u0301")).isEmpty();
        assertThat(IngredientKey.clean("  Crème   fraîche ")).isEqualTo("Crème fraîche");
    }

    // nutrition/T03 AC-4: the words in brackets are part of the key, under the same rules as the others
    @Test
    void theWordsInBracketsAreKept() {
        assertThat(IngredientKey.of("farine (T110)")).isEqualTo("farine t110");
        assertThat(IngredientKey.of("Farines (t110)")).isEqualTo("farine t110");
        assertThat(IngredientKey.of("la farine (T110)")).isEqualTo("farine t110");
        assertThat(IngredientKey.of("  FARINE  ( T110 ) ")).isEqualTo("farine t110");
        assertThat(IngredientKey.of("Farines (T45)")).isEqualTo("farine t45");
        assertThat(IngredientKey.of("farine (T45)")).isNotEqualTo(IngredientKey.of("farine (T110)"));
        assertThat(IngredientKey.of("farine")).isEqualTo("farine");
        assertThat(IngredientKey.of("œufs (bio)")).isEqualTo("oeuf bio");
        assertThat(IngredientKey.of("Pommes de terre (nouvelles)")).isEqualTo("pomme de terre nouvelle");
        assertThat(IngredientKey.of("farine (T45")).isEqualTo("farine t45"); // a bracket left open
        assertThat(IngredientKey.of("( )")).isEmpty();
    }

    // nutrition/T04 AC-1: a bracket that is a note (note-words.csv, a quantity with its unit) is not in the key
    @Test
    void theNotesInBracketsAreLeftOut() {
        assertThat(IngredientKey.of("beurre (pour le moule)")).isEqualTo("beurre");
        assertThat(IngredientKey.of("sel (facultatif)")).isEqualTo("sel");
        assertThat(IngredientKey.of("Sel (Facultatifs)")).isEqualTo("sel");
        assertThat(IngredientKey.of("farine (environ 200 g)")).isEqualTo("farine");
        assertThat(IngredientKey.of("poivre (selon les goûts)")).isEqualTo("poivre");
        assertThat(IngredientKey.of("sucre (au goût)")).isEqualTo("sucre");
        assertThat(IngredientKey.of("menthe (à volonté)")).isEqualTo("menthe");
        assertThat(IngredientKey.of("lait (optionnel)")).isEqualTo("lait");
        assertThat(IngredientKey.of("crème (env. 20 cl)")).isEqualTo("creme");
        // a quantity followed by a unit of units.csv, spaced, glued, with dots or in several words
        assertThat(IngredientKey.of("beurre (50 g)")).isEqualTo("beurre");
        assertThat(IngredientKey.of("beurre (50g)")).isEqualTo("beurre");
        assertThat(IngredientKey.of("beurre (50 gr.)")).isEqualTo("beurre");
        assertThat(IngredientKey.of("huile (1 c. à soupe)")).isEqualTo("huile");
        assertThat(IngredientKey.of("huile (2 cuillères à café)")).isEqualTo("huile");
        assertThat(IngredientKey.of("lait (1,5 l)")).isEqualTo("lait");
        // the note sits beside a variant: only the note goes
        assertThat(IngredientKey.of("farine (T45) (environ 200 g)")).isEqualTo("farine t45");
        // no note word nor quantity with a unit: a variant, kept
        assertThat(IngredientKey.of("farine (T45)")).isEqualTo("farine t45");
        assertThat(IngredientKey.of("chocolat (70 %)")).isEqualTo("chocolat 70");
        assertThat(IngredientKey.of("oeufs (2 gros)")).isEqualTo("oeuf 2 gro");
        assertThat(IngredientKey.of("beurre (pourri)")).isEqualTo("beurre pourri"); // a word, not a part of one
    }

    // nutrition/T04 mend N1: a bracket is split on its commas; a part is a note only when it starts with a note word
    // or is a quantity with its unit — any other part stays in the key
    @Test
    void onlyThePartsOfABracketThatAreNotesAreLeftOut() {
        assertThat(IngredientKey.of("sucre (glace, pour décorer)")).isEqualTo("sucre glace");
        assertThat(IngredientKey.of("sucre (pour décorer, glace)")).isEqualTo("sucre glace");
        assertThat(IngredientKey.of("farine (T45 de préférence)")).isEqualTo("farine t45 de preference");
        assertThat(IngredientKey.of("chocolat (noir pour pâtisserie)")).isEqualTo("chocolat noir pour patisserie");
        assertThat(IngredientKey.of("farine (T45, environ 200 g)")).isEqualTo("farine t45");
        assertThat(IngredientKey.of("beurre (50 g, mou)")).isEqualTo("beurre mou");
        assertThat(IngredientKey.of("lait (1,5 l, entier)")).isEqualTo("lait entier");
        assertThat(IngredientKey.of("beurre (pour le moule, facultatif)")).isEqualTo("beurre");
        // a quantity with more than its unit is not a note
        assertThat(IngredientKey.of("beurre (50 g ramolli)")).isEqualTo("beurre 50 g ramolli");
        assertThat(IngredientKey.of("sel (, )")).isEqualTo("sel");
    }

    // nutrition/T04 AC-2: a name with no word outside its brackets is an empty name
    @Test
    void aNameInBracketsOnlyIsEmpty() {
        assertThat(IngredientKey.of("(facultatif)")).isEmpty();
        assertThat(IngredientKey.of("(T45)")).isEmpty();
        assertThat(IngredientKey.of("()")).isEmpty();
        assertThat(IngredientKey.of("(sel) (poivre)")).isEmpty();
        assertThat(codes("(facultatif)")).containsExactly(FieldCode.REQUIRED);
        assertThat(codes("(T45)")).containsExactly(FieldCode.REQUIRED);
    }

    // AC-4: an empty key is required, a key longer than the stored column is too long
    @Test
    void emptyAndTooLongKeys() {
        assertThat(codes("()")).containsExactly(FieldCode.REQUIRED);
        assertThat(codes("(\u0301)")).containsExactly(FieldCode.REQUIRED);
        assertThat(codes("각".repeat(117) + "(각)")).containsExactly(FieldCode.TOO_LONG); // 120 characters, key of 355
        String longest = "œ".repeat(116) + "(œœ)"; // 120 characters, the longest key with a word in brackets: 237
        assertThat(codes(longest)).isEmpty();
        assertThat(IngredientKey.of(longest)).hasSize(237);
    }

    private static List<FieldCode> codes(String ingredient) {
        List<FieldError> errors = new ArrayList<>();
        NutritionValidator.validateIngredient(ingredient, errors);
        return errors.stream().map(FieldError::code).toList();
    }
}
