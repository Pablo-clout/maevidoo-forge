package app.maevidoo.recipes.business;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import app.maevidoo.common.business.FieldError;
import app.maevidoo.common.business.InvalidInputException;
import app.maevidoo.recipes.api.Ingredient;
import app.maevidoo.recipes.api.RecipeEdit;
import app.maevidoo.recipes.api.RecipeInput;
import app.maevidoo.recipes.api.Step;
import java.math.BigDecimal;
import java.util.ArrayList;
import java.util.Collections;
import java.util.List;
import org.junit.jupiter.api.Test;

class RecipeValidatorTest {

    private static Ingredient ingredient(String name) {
        return new Ingredient(null, null, name);
    }

    private static RecipeInput input(String title, Integer servings, List<Ingredient> ingredients, List<Step> steps) {
        return new RecipeInput(title, servings, "main", ingredients, steps, List.of());
    }

    private static RecipeInput valid() {
        return input("Tarte", 4, List.of(ingredient("Farine")), List.of(new Step("Cuire")));
    }

    /** The errors thrown, in the form "field:code". */
    private static List<String> errors(RecipeInput input) {
        try {
            RecipeValidator.validate(input);
            return List.of();
        } catch (InvalidInputException ex) {
            return ex.errors().stream().map(e -> e.field() + ":" + e.code().value()).toList();
        }
    }

    private static String text(int length) {
        return "a".repeat(length);
    }

    @Test
    void validInputIsReturnedCleaned() {
        RecipeInput cleaned = RecipeValidator.validate(input("  Tarte  ", 4,
                List.of(new Ingredient(new BigDecimal("0.500"), "  ", " Farine\t")),
                List.of(new Step("\n Cuire 　"))));
        assertThat(cleaned.title()).isEqualTo("Tarte");
        assertThat(cleaned.ingredients()).containsExactly(new Ingredient(new BigDecimal("0.5"), null, "Farine"));
        assertThat(cleaned.steps()).containsExactly(new Step("Cuire"));
    }

    @Test
    void titleRequiredAfterRemovingBlanks() {
        assertThat(errors(input(null, 4, List.of(ingredient("a")), List.of(new Step("b"))))).containsExactly("title:required");
        assertThat(errors(input(" \t ﻿ ", 4, List.of(ingredient("a")), List.of(new Step("b"))))).containsExactly("title:required");
    }

    @Test
    void titleOf120AcceptedAnd121Refused() {
        assertThat(errors(input("  " + text(120) + "  ", 4, List.of(ingredient("a")), List.of(new Step("b"))))).isEmpty();
        assertThat(errors(input(text(121), 4, List.of(ingredient("a")), List.of(new Step("b"))))).containsExactly("title:too_long");
    }

    @Test
    void lengthInUtf16Units() {
        String emoji = "🍰"; // 2 UTF-16 units
        assertThat(errors(input(emoji.repeat(60), 4, List.of(ingredient("a")), List.of(new Step("b"))))).isEmpty();
        assertThat(errors(input(emoji.repeat(60) + "a", 4, List.of(ingredient("a")), List.of(new Step("b"))))).containsExactly("title:too_long");
    }

    @Test
    void servingsBetween1And100() {
        assertThat(errors(input("T", 1, List.of(ingredient("a")), List.of(new Step("b"))))).isEmpty();
        assertThat(errors(input("T", 100, List.of(ingredient("a")), List.of(new Step("b"))))).isEmpty();
        assertThat(errors(input("T", 0, List.of(ingredient("a")), List.of(new Step("b"))))).containsExactly("servings:out_of_range");
        assertThat(errors(input("T", 101, List.of(ingredient("a")), List.of(new Step("b"))))).containsExactly("servings:out_of_range");
        assertThat(errors(input("T", null, List.of(ingredient("a")), List.of(new Step("b"))))).containsExactly("servings:required");
    }

    @Test
    void listsEmptyOrMissing() {
        assertThat(errors(input("T", 4, null, List.of()))).containsExactly("ingredients:list_empty", "steps:list_empty");
        assertThat(errors(input("T", 4, List.of(), null))).containsExactly("ingredients:list_empty", "steps:list_empty");
    }

    @Test
    void hundredEntriesAcceptedHundredOneRefused() {
        List<Ingredient> hundred = Collections.nCopies(100, ingredient("a"));
        List<Step> hundredSteps = Collections.nCopies(100, new Step("b"));
        assertThat(errors(input("T", 4, hundred, hundredSteps))).isEmpty();
        List<Ingredient> hundredOne = new ArrayList<>(hundred);
        hundredOne.add(ingredient("a"));
        List<Step> hundredOneSteps = new ArrayList<>(hundredSteps);
        hundredOneSteps.add(new Step("b"));
        assertThat(errors(input("T", 4, hundredOne, hundredOneSteps))).containsExactly("ingredients:list_too_long", "steps:list_too_long");
        // Mend X2: faulty entries of a list that is too long are not detailed.
        List<Ingredient> blankTooMany = Collections.nCopies(101, ingredient(" "));
        assertThat(errors(input("T", 4, blankTooMany, hundredSteps))).containsExactly("ingredients:list_too_long");
    }

    @Test
    void nameUnitAndTextAtTheLimitsWithTheIndexSent() {
        assertThat(errors(input("T", 4,
                List.of(ingredient("ok"), new Ingredient(null, text(20), text(120))),
                List.of(new Step(text(2000)))))).isEmpty();
        assertThat(errors(input("T", 4,
                List.of(ingredient("ok"), new Ingredient(null, text(21), text(121)), ingredient("  ")),
                List.of(new Step("x"), new Step(text(2001)), new Step(" "))))).containsExactly(
                        "ingredients[1].name:too_long", "ingredients[1].unit:too_long", "ingredients[2].name:required",
                        "steps[1].text:too_long", "steps[2].text:required");
    }

    @Test
    void nullEntryInAList() {
        List<Ingredient> ingredients = new ArrayList<>();
        ingredients.add(null);
        List<Step> steps = new ArrayList<>();
        steps.add(null);
        assertThat(errors(input("T", 4, ingredients, steps))).containsExactly("ingredients[0].name:required", "steps[0].text:required");
    }

    @Test
    void quantityAtTheLimits() {
        assertThat(errors(quantity("0.001"))).isEmpty();
        assertThat(errors(quantity("1000000"))).isEmpty();
        assertThat(errors(quantity("1000000.000"))).isEmpty();
        assertThat(errors(quantity("1.250"))).isEmpty();
        assertThat(errors(quantity("0"))).containsExactly("ingredients[0].quantity:out_of_range");
        assertThat(errors(quantity("-1"))).containsExactly("ingredients[0].quantity:out_of_range");
        assertThat(errors(quantity("1000000.001"))).containsExactly("ingredients[0].quantity:out_of_range");
        assertThat(errors(quantity("0.0001"))).containsExactly("ingredients[0].quantity:too_many_decimals");
        // Mend X1: huge exponents, refused without normalizing.
        assertThat(errors(quantity("1e1000000000"))).containsExactly("ingredients[0].quantity:out_of_range");
        assertThat(errors(quantity("-1e1000000000"))).containsExactly("ingredients[0].quantity:out_of_range");
        assertThat(errors(quantity("1e-1000000000"))).containsExactly("ingredients[0].quantity:too_many_decimals");
    }

    @Test
    void quantityNormalized() {
        assertThat(RecipeValidator.normalize(new BigDecimal("1E+6")).toString()).isEqualTo("1000000");
        assertThat(RecipeValidator.normalize(new BigDecimal("0.500")).toString()).isEqualTo("0.5");
        assertThat(RecipeValidator.normalize(new BigDecimal("12.000")).toString()).isEqualTo("12");
    }

    @Test
    void versionRequiredOnEdit() {
        RecipeInput s = valid();
        assertThatThrownBy(() -> RecipeValidator.validate(
                new RecipeEdit(s.title(), s.servings(), s.category(), s.ingredients(), s.steps(), s.tags(), null)))
                .isInstanceOfSatisfying(InvalidInputException.class,
                        ex -> assertThat(ex.errors()).extracting(FieldError::field).containsExactly("version"));
    }

    private static RecipeInput quantity(String value) {
        return input("T", 4, List.of(new Ingredient(new BigDecimal(value), "g", "Sucre")), List.of(new Step("b")));
    }

    private static RecipeInput withCategoryAndTags(String category, List<String> tags) {
        RecipeInput v = valid();
        return new RecipeInput(v.title(), v.servings(), category, v.ingredients(), v.steps(), tags);
    }

    // AC-1
    @Test
    void tagsAreCleanedAndMerged() {
        RecipeInput cleaned = RecipeValidator.validate(withCategoryAndTags("dessert",
                List.of("  Été  ", "RAPIDE", "été", "fait   maison")));
        assertThat(cleaned.tags()).containsExactly("été", "rapide", "fait maison");
        assertThat(RecipeValidator.validate(withCategoryAndTags("main", null)).tags()).isEmpty();
    }

    // AC-2
    @Test
    void tagsLimits() {
        assertThat(errors(withCategoryAndTags("main", java.util.Collections.nCopies(11, "x"))))
                .containsExactly("tags:list_too_long");
        assertThat(errors(withCategoryAndTags("main", java.util.Collections.nCopies(10, "x")))).isEmpty();
        assertThat(errors(withCategoryAndTags("main", List.of(text(30), text(31), " ", "a,b"))))
                .containsExactly("tags[1]:too_long", "tags[2]:required", "tags[3]:format");
    }

    @Test
    void categoryRequiredAndKnown() {
        assertThat(errors(withCategoryAndTags(null, List.of()))).containsExactly("category:required");
        assertThat(errors(withCategoryAndTags("pizza", List.of()))).containsExactly("category:format");
        for (app.maevidoo.recipes.api.RecipeCategory category : app.maevidoo.recipes.api.RecipeCategory.values()) {
            assertThat(errors(withCategoryAndTags(category.code(), List.of()))).isEmpty();
        }
    }
}
