package app.maevidoo.nutrition.business;

import static org.assertj.core.api.Assertions.assertThat;

import org.junit.jupiter.api.Test;

class IngredientKeyTest {

    @Test
    void oneKeyForTheSpellingsOfAName() {
        // D1: the matcher's key — folded, articles and brackets dropped, singular
        assertThat(IngredientKey.of("Œufs")).isEqualTo("oeuf");
        assertThat(IngredientKey.of("oeuf ")).isEqualTo("oeuf");
        assertThat(IngredientKey.of("d'oeufs")).isEqualTo("oeuf");
        assertThat(IngredientKey.of("œufs (bio)")).isEqualTo("oeuf");
        assertThat(IngredientKey.of("  Crème   fraîche ")).isEqualTo("creme fraiche");
        assertThat(IngredientKey.of("\u0301\u0301")).isEmpty();
        assertThat(IngredientKey.clean("  Crème   fraîche ")).isEqualTo("Crème fraîche");
    }
}
