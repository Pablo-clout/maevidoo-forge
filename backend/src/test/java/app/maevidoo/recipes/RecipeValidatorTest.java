package app.maevidoo.recipes;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import app.maevidoo.common.FieldError;
import app.maevidoo.common.InvalidInputException;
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
        return new RecipeInput(title, servings, ingredients, steps);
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
    void uneInputValidEstRendueNettoyee() {
        RecipeInput cleaned = RecipeValidator.validate(input("  Tarte  ", 4,
                List.of(new Ingredient(new BigDecimal("0.500"), "  ", " Farine\t")),
                List.of(new Step("\n Cuire 　"))));
        assertThat(cleaned.title()).isEqualTo("Tarte");
        assertThat(cleaned.ingredients()).containsExactly(new Ingredient(new BigDecimal("0.5"), null, "Farine"));
        assertThat(cleaned.steps()).containsExactly(new Step("Cuire"));
    }

    @Test
    void titleObligatoireApresRemovalDesBlancs() {
        assertThat(errors(input(null, 4, List.of(ingredient("a")), List.of(new Step("b"))))).containsExactly("title:required");
        assertThat(errors(input(" \t ﻿ ", 4, List.of(ingredient("a")), List.of(new Step("b"))))).containsExactly("title:required");
    }

    @Test
    void titleDe120AccepteEt121Refuse() {
        assertThat(errors(input("  " + text(120) + "  ", 4, List.of(ingredient("a")), List.of(new Step("b"))))).isEmpty();
        assertThat(errors(input(text(121), 4, List.of(ingredient("a")), List.of(new Step("b"))))).containsExactly("title:too_long");
    }

    @Test
    void longueurEnUnitsUtf16() {
        String emoji = "🍰"; // 2 UTF-16 units
        assertThat(errors(input(emoji.repeat(60), 4, List.of(ingredient("a")), List.of(new Step("b"))))).isEmpty();
        assertThat(errors(input(emoji.repeat(60) + "a", 4, List.of(ingredient("a")), List.of(new Step("b"))))).containsExactly("title:too_long");
    }

    @Test
    void servingsEntre1Et100() {
        assertThat(errors(input("T", 1, List.of(ingredient("a")), List.of(new Step("b"))))).isEmpty();
        assertThat(errors(input("T", 100, List.of(ingredient("a")), List.of(new Step("b"))))).isEmpty();
        assertThat(errors(input("T", 0, List.of(ingredient("a")), List.of(new Step("b"))))).containsExactly("servings:out_of_range");
        assertThat(errors(input("T", 101, List.of(ingredient("a")), List.of(new Step("b"))))).containsExactly("servings:out_of_range");
        assertThat(errors(input("T", null, List.of(ingredient("a")), List.of(new Step("b"))))).containsExactly("servings:required");
    }

    @Test
    void listsEmptyOuAbsentes() {
        assertThat(errors(input("T", 4, null, List.of()))).containsExactly("ingredients:list_empty", "steps:list_empty");
        assertThat(errors(input("T", 4, List.of(), null))).containsExactly("ingredients:list_empty", "steps:list_empty");
    }

    @Test
    void centElementsAcceptesCentUnRefuses() {
        List<Ingredient> cent = Collections.nCopies(100, ingredient("a"));
        List<Step> centSteps = Collections.nCopies(100, new Step("b"));
        assertThat(errors(input("T", 4, cent, centSteps))).isEmpty();
        List<Ingredient> centUn = new ArrayList<>(cent);
        centUn.add(ingredient("a"));
        List<Step> centUnSteps = new ArrayList<>(centSteps);
        centUnSteps.add(new Step("b"));
        assertThat(errors(input("T", 4, centUn, centUnSteps))).containsExactly("ingredients:list_too_long", "steps:list_too_long");
                // Mend X2: faulty entries of a list that is too long are not detailed.
        List<Ingredient> emptyTooNombreux = Collections.nCopies(101, ingredient(" "));
        assertThat(errors(input("T", 4, emptyTooNombreux, centSteps))).containsExactly("ingredients:list_too_long");
    }

    @Test
    void nameUnitEtTextAuxLimitsAvecIndexEnvoye() {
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
    void elementNulDansUneList() {
        List<Ingredient> ingredients = new ArrayList<>();
        ingredients.add(null);
        List<Step> steps = new ArrayList<>();
        steps.add(null);
        assertThat(errors(input("T", 4, ingredients, steps))).containsExactly("ingredients[0].name:required", "steps[0].text:required");
    }

    @Test
    void quantityAuxLimits() {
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
    void quantityNormalisee() {
        assertThat(RecipeValidator.normaliser(new BigDecimal("1E+6")).toString()).isEqualTo("1000000");
        assertThat(RecipeValidator.normaliser(new BigDecimal("0.500")).toString()).isEqualTo("0.5");
        assertThat(RecipeValidator.normaliser(new BigDecimal("12.000")).toString()).isEqualTo("12");
    }

    @Test
    void versionObligatoireEnEdit() {
        RecipeInput s = valid();
        assertThatThrownBy(() -> RecipeValidator.validate(
                new RecipeEdit(s.title(), s.servings(), s.ingredients(), s.steps(), null)))
                .isInstanceOfSatisfying(InvalidInputException.class,
                        ex -> assertThat(ex.errors()).extracting(FieldError::field).containsExactly("version"));
    }

    private static RecipeInput quantity(String value) {
        return input("T", 4, List.of(new Ingredient(new BigDecimal(value), "g", "Sucre")), List.of(new Step("b")));
    }
}
