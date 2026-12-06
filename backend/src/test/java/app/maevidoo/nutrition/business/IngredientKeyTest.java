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
        assertThat(IngredientKey.of("(facultatif)")).isEqualTo("facultatif"); // a name in brackets only has a key now
        assertThat(IngredientKey.of("( )")).isEmpty();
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
