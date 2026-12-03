package app.maevidoo.nutrition.business;

import static org.assertj.core.api.Assertions.assertThat;

import org.junit.jupiter.api.Test;

class NameWordsTest {

    @Test
    void foldedSplitAndSingular() {
        assertThat(NameWords.of("Pommes de terre (nouvelles)")).containsExactly("pomme", "de", "terre");
        assertThat(NameWords.of("Œufs")).containsExactly("oeuf");
        assertThat(NameWords.of("Choux-fleurs")).containsExactly("chou", "fleur");
        assertThat(NameWords.of("Oeuf, cru")).containsExactly("oeuf", "cru");
    }

    @Test
    void leadingArticlesAreLeftOutOfAnIngredient() {
        assertThat(NameWords.ofIngredient("de la farine")).containsExactly("farine");
        assertThat(NameWords.ofIngredient("d'huile d’olive")).containsExactly("huile", "d", "olive");
        assertThat(NameWords.ofIngredient("L'ail (haché)")).containsExactly("ail");
        assertThat(NameWords.ofIngredient("des œufs")).containsExactly("oeuf");
        assertThat(NameWords.ofIngredient("les")).containsExactly("le"); // a name made only of an article is kept
        assertThat(NameWords.ofIngredient("(rien)")).isEmpty();
    }

    @Test
    void unitKeysForgiveDotsCaseAccentsAndPlurals() {
        String spoon = NameWords.unitKey("c. à soupe");
        assertThat(NameWords.unitKey("C. à soupe")).isEqualTo(spoon);
        assertThat(NameWords.unitKey("c. a soupe")).isEqualTo(spoon);
        assertThat(NameWords.unitKey("cuillères à soupe")).isEqualTo(NameWords.unitKey("cuillère à soupe"));
        assertThat(NameWords.unitKey("càs")).isEqualTo(NameWords.unitKey("c.à.s."));
        assertThat(NameWords.unitKey("Pincées")).isEqualTo(NameWords.unitKey("pincée"));
    }
}
