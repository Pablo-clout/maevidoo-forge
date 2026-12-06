package app.maevidoo.recipes.business;

import static org.assertj.core.api.Assertions.assertThat;

import app.maevidoo.recipes.api.Ingredient;
import app.maevidoo.recipes.api.RecipeCategory;
import app.maevidoo.recipes.api.RecipeInput;
import app.maevidoo.recipes.api.RecipeReading;
import app.maevidoo.recipes.api.Step;
import java.math.BigDecimal;
import java.util.ArrayList;
import java.util.Arrays;
import java.util.List;
import java.util.stream.IntStream;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.CsvSource;
import org.junit.jupiter.params.provider.ValueSource;

/** AC-2 of import-photo/T01: what was read is brought within the limits of the contract, never refused. */
class RecipeReadingCleanerTest {

    private static RawRecipeReading raw(String title, BigDecimal servings, String category,
                                        List<Ingredient> ingredients, List<String> steps, List<String> tags) {
        return new RawRecipeReading(title, servings, category, ingredients, steps, tags);
    }

    private static RawRecipeReading withIngredients(Ingredient... ingredients) {
        return raw("Tarte", null, null, Arrays.asList(ingredients), List.of(), List.of());
    }

    private static RawRecipeReading withTags(String... tags) {
        return raw("Tarte", null, null, List.of(), List.of(), Arrays.asList(tags));
    }

    private static RecipeReading clean(RawRecipeReading raw) {
        return RecipeReadingCleaner.clean(raw);
    }

    @Test
    void aCleanReadingIsKeptAsRead() {
        RecipeReading reading = clean(raw(" Tarte aux pommes ", new BigDecimal("6"), "dessert",
                List.of(new Ingredient(new BigDecimal("250"), "g", "farine"),
                        new Ingredient(new BigDecimal("0.50"), null, "citron")),
                List.of("Mélanger.", "Cuire 30 min."), List.of("Rapide")));
        assertThat(reading).isEqualTo(new RecipeReading("Tarte aux pommes", 6, RecipeCategory.DESSERT,
                List.of(new Ingredient(new BigDecimal("250"), "g", "farine"),
                        new Ingredient(new BigDecimal("0.5"), null, "citron")),
                List.of(new Step("Mélanger."), new Step("Cuire 30 min.")), List.of("rapide")));
    }

    @Test
    void nothingReadGivesNullsAndEmptyLists() {
        assertThat(clean(raw(null, null, null, null, null, null)))
                .isEqualTo(new RecipeReading(null, null, null, List.of(), List.of(), List.of()));
        assertThat(clean(raw("  ", null, " ", List.of(), List.of(" ", ""), List.of(" , "))))
                .isEqualTo(new RecipeReading(null, null, null, List.of(), List.of(), List.of()));
    }

    @Test
    void textsAreCutToTheirMaximumLength() {
        RecipeReading reading = clean(raw("T".repeat(500), null, null,
                List.of(new Ingredient(null, "u".repeat(25), "n".repeat(130))),
                List.of("s".repeat(2500)), List.of()));
        assertThat(reading.title()).hasSize(RecipeValidator.TITLE_MAX);
        assertThat(reading.ingredients().getFirst().name()).hasSize(RecipeValidator.NAME_MAX);
        assertThat(reading.ingredients().getFirst().unit()).hasSize(RecipeValidator.UNIT_MAX);
        assertThat(reading.steps().getFirst().text()).hasSize(RecipeValidator.TEXT_MAX);
    }

    @Test
    void aCutNeverSplitsAnEmojiNorLeavesASpaceAtTheEnd() {
        String emojiAcrossTheLimit = "a".repeat(RecipeValidator.TITLE_MAX - 1) + "😀";
        assertThat(clean(raw(emojiAcrossTheLimit, null, null, null, null, null)).title())
                .isEqualTo("a".repeat(RecipeValidator.TITLE_MAX - 1));
        String spaceAtTheLimit = "a".repeat(RecipeValidator.TITLE_MAX - 1) + " suite";
        assertThat(clean(raw(spaceAtTheLimit, null, null, null, null, null)).title())
                .isEqualTo("a".repeat(RecipeValidator.TITLE_MAX - 1));
    }

    @Test
    void listsAreCutToTheirMaximumAfterBlankLinesAreDropped() {
        List<Ingredient> ingredients = new ArrayList<>();
        ingredients.add(new Ingredient(null, null, " "));
        IntStream.range(0, 150).forEach(i -> ingredients.add(new Ingredient(null, null, "i" + i)));
        List<String> steps = new ArrayList<>();
        steps.add("");
        IntStream.range(0, 150).forEach(i -> steps.add("s" + i));
        RecipeReading reading = clean(raw("Tarte", null, null, ingredients, steps, List.of()));
        assertThat(reading.ingredients()).hasSize(RecipeValidator.LIST_MAX);
        assertThat(reading.ingredients().getFirst().name()).isEqualTo("i0");
        assertThat(reading.steps()).hasSize(RecipeValidator.LIST_MAX);
        assertThat(reading.steps().getFirst().text()).isEqualTo("s0");
    }

    @Test
    void anIngredientWithoutNameIsDroppedAndAnEmptyUnitIsNull() {
        RecipeReading reading = clean(withIngredients(new Ingredient(BigDecimal.ONE, "g", null),
                null, new Ingredient(BigDecimal.TWO, "  ", " sel ")));
        assertThat(reading.ingredients()).containsExactly(new Ingredient(BigDecimal.TWO, null, "sel"));
    }

    @ParameterizedTest
    @CsvSource(nullValues = "null", value = {
            "0, null", "-1, null", "1000000.0001, null", "1E+1000000000, null", "1E-1000000000, null",
            "0.0004, null", "0.0005, 0.001", "1.23456, 1.235", "2.5000, 2.5", "1000000, 1000000", "1E+2, 100",
            "999999.9999, 1000000"})
    void aQuantityOutOfRangeIsNullAndOneWithTooManyDecimalsIsRounded(String read, String kept) {
        BigDecimal quantity = RecipeReadingCleaner.quantity(new BigDecimal(read));
        if (kept == null) {
            assertThat(quantity).isNull();
        } else {
            assertThat(quantity.toString()).isEqualTo(kept);
        }
    }

    @ParameterizedTest
    @ValueSource(strings = {"0", "101", "-4", "2.5", "1E+1000000000"})
    void servingsOutsideOneToAHundredOrNotWholeAreNull(String read) {
        assertThat(clean(raw("Tarte", new BigDecimal(read), null, null, null, null)).servings()).isNull();
    }

    @Test
    void wholeServingsWithinTheLimitsAreKept() {
        assertThat(clean(raw("Tarte", new BigDecimal("4.0"), null, null, null, null)).servings()).isEqualTo(4);
        assertThat(clean(raw("Tarte", new BigDecimal("100"), null, null, null, null)).servings()).isEqualTo(100);
        assertThat(clean(raw("Tarte", BigDecimal.ONE, null, null, null, null)).servings()).isEqualTo(1);
    }

    @Test
    void anUnknownCategoryIsNull() {
        assertThat(clean(raw("Tarte", null, "gâteau", null, null, null)).category()).isNull();
        assertThat(clean(raw("Tarte", null, " Dessert ", null, null, null)).category())
                .isEqualTo(RecipeCategory.DESSERT);
    }

    @Test
    void tagsAreSplitAtCommasCleanedMergedThenCutToTen() {
        RecipeReading reading = clean(withTags("Été,  rapide ", "été", "", null, " , ", "a,b,c,d,e,f,g,h,i,j,k"));
        assertThat(reading.tags()).containsExactly("été", "rapide", "a", "b", "c", "d", "e", "f", "g", "h");
    }

    @Test
    void aTagTooLongIsCutAndThenMerged() {
        String longTag = "x".repeat(RecipeValidator.TAG_MAX) + "suite";
        assertThat(clean(withTags(longTag, "x".repeat(RecipeValidator.TAG_MAX))).tags())
                .containsExactly("x".repeat(RecipeValidator.TAG_MAX));
        assertThat(clean(withTags("x".repeat(RecipeValidator.TAG_MAX - 1) + " y")).tags())
                .containsExactly("x".repeat(RecipeValidator.TAG_MAX - 1));
    }

    /** The point of the cleaning: the form opened with the draft (plus what the cook adds) is accepted as is. */
    @Test
    void aCleanedDraftPassesTheRulesOfARecipe() {
        List<Ingredient> ingredients = new ArrayList<>();
        IntStream.range(0, 120).forEach(i -> ingredients.add(
                new Ingredient(new BigDecimal("1.23456789"), " ".repeat(3) + "u".repeat(40), "n".repeat(200))));
        RecipeReading reading = clean(raw("T".repeat(300), new BigDecimal("4"), "main", ingredients,
                List.of("s".repeat(3000)), List.of("t".repeat(50) + ",autre", "A,B,C,D,E,F,G,H,I,J,K,L")));
        RecipeInput input = new RecipeInput(reading.title(), reading.servings(), reading.category().code(),
                reading.ingredients(), reading.steps(), reading.tags());
        assertThat(RecipeValidator.validate(input)).isEqualTo(input);
    }

    /** recipes/T05: what is read stays within what the API accepts (control characters, folded tag length). */
    @Test
    void controlCharactersAreDroppedAndATagIsCutUntilItsFoldedKeyFits() {
        RecipeReading reading = clean(raw("Tar\u0007te", null, null,
                List.of(new Ingredient(null, "g\u0000", "sel\u0007")), List.of("Sa\u0001ler"),
                List.of("각".repeat(30), "été\u0007")));
        assertThat(reading.title()).isEqualTo("Tarte");
        assertThat(reading.ingredients()).containsExactly(new Ingredient(null, "g", "sel"));
        assertThat(reading.steps()).containsExactly(new Step("Saler"));
        assertThat(reading.tags()).containsExactly("각".repeat(20), "été");
    }
}
