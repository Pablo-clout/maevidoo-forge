package app.maevidoo.recipes.data;

import static org.assertj.core.api.Assertions.assertThat;

import java.util.Collections;
import java.util.List;
import org.junit.jupiter.api.Test;

class SearchTextTest {

    @Test
    void foldsTitleTagsAndIngredientsOnePerLine() {
        assertThat(SearchText.of("Crème brûlée", List.of("Œufs", "Sucre"), List.of("été")))
                .isEqualTo("creme brulee\nete\noeufs\nsucre");
    }

    @Test
    void theLongestRecipeAcceptedFits() {
        String text = SearchText.of("t".repeat(120), Collections.nCopies(100, "n".repeat(120)),
                Collections.nCopies(10, "e".repeat(30)));
        assertThat(text.length()).isLessThanOrEqualTo(SearchText.MAX_LENGTH);
    }

    @Test
    void likeWildcardsAreEscaped() {
        assertThat(RecipeSpecifications.escape("50%_\\")).isEqualTo("50\\%\\_\\\\");
    }
}
