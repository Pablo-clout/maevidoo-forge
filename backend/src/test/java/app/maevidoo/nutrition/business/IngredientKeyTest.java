package app.maevidoo.nutrition.business;

import static org.assertj.core.api.Assertions.assertThat;

import org.junit.jupiter.api.Test;

class IngredientKeyTest {

    @Test
    void oneKeyForTheSpellingsOfAName() {
        assertThat(IngredientKey.of("Œufs")).isEqualTo("oeufs");
        assertThat(IngredientKey.of("oeufs ")).isEqualTo("oeufs");
        assertThat(IngredientKey.of("œufs")).isEqualTo("oeufs");
        assertThat(IngredientKey.of("  Crème   fraîche ")).isEqualTo("creme fraiche");
        assertThat(IngredientKey.clean("  Crème   fraîche ")).isEqualTo("Crème fraîche");
    }
}
