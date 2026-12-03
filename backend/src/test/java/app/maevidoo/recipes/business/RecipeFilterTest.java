package app.maevidoo.recipes.business;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import app.maevidoo.common.business.FieldError;
import app.maevidoo.common.business.InvalidInputException;
import app.maevidoo.recipes.api.RecipeCategory;
import java.util.List;
import org.junit.jupiter.api.Test;

class RecipeFilterTest {

    @Test
    void nothingSentFiltersNothing() {
        assertThat(RecipeFilter.of(null, null, null)).isEqualTo(RecipeFilter.NONE);
        assertThat(RecipeFilter.of("   ", "", List.of(" "))).isEqualTo(RecipeFilter.NONE);
    }

    @Test
    void wordsAreFoldedAndSplitOnSpaces() {
        RecipeFilter filter = RecipeFilter.of("  Tarte   AUX Pommes tarte ", "dessert", List.of("  Été ", "rapide", "été"));
        assertThat(filter.words()).containsExactly("tarte", "aux", "pommes");
        assertThat(filter.category()).isEqualTo(RecipeCategory.DESSERT);
        assertThat(filter.tags()).containsExactly("été", "rapide");
    }

    @Test
    void moreTagsThanARecipeCanCarryAreRefused() {
        List<String> eleven = java.util.stream.IntStream.range(0, 11).mapToObj(i -> "t" + i).toList();
        assertThatThrownBy(() -> RecipeFilter.of(null, null, eleven))
                .isInstanceOfSatisfying(InvalidInputException.class, ex -> assertThat(ex.errors())
                        .extracting(FieldError::field).containsExactly("tag"));
    }

    @Test
    void queryTooLongAndUnknownCategoryAreRefused() {
        assertThatThrownBy(() -> RecipeFilter.of("a".repeat(101), "pizza", null))
                .isInstanceOfSatisfying(InvalidInputException.class, ex -> assertThat(ex.errors())
                        .extracting(FieldError::field).containsExactly("q", "category"));
        assertThat(RecipeFilter.of("a".repeat(100), null, null).words()).hasSize(1);
    }
}
