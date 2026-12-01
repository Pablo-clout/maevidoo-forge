package app.maevidoo.recipes;

import app.maevidoo.common.FieldCode;
import app.maevidoo.common.FieldError;
import app.maevidoo.common.InvalidInputException;
import java.math.BigDecimal;
import java.util.ArrayList;
import java.util.List;

/**
 * Input rules of a recipe (HTTP contract § Limits): strips the spaces around texts,
 * checks each limit and returns the cleaned input, or throws {@link InvalidInputException}
 * with one error per faulty field ({@code i} = index in the array sent).
 */
final class RecipeValidator {

    static final int TITLE_MAX = 120;
    static final int SERVINGS_MIN = 1;
    static final int SERVINGS_MAX = 100;
    static final int LIST_MAX = 100;
    static final int NAME_MAX = 120;
    static final int UNIT_MAX = 20;
    static final int TEXT_MAX = 2000;
    static final int DECIMALS_MAX = 3;
    static final BigDecimal QUANTITY_MAX = BigDecimal.valueOf(1_000_000);

    private RecipeValidator() {
    }

        /** Validates a creation; returns the cleaned input (blanks removed, empty unit → null, quantity normalized). */
    static RecipeInput validate(RecipeInput input) {
        List<FieldError> errors = new ArrayList<>();
        RecipeInput cleaned = check(input, errors);
        lancerSi(errors);
        return cleaned;
    }

        /** Validates an edit: the input, plus the required {@code version}. */
    static RecipeInput validate(RecipeEdit edit) {
        List<FieldError> errors = new ArrayList<>();
        RecipeInput cleaned = check(edit.input(), errors);
        if (edit.version() == null) {
            errors.add(FieldError.of("version", FieldCode.REQUIRED, "error.recipe.version.required"));
        }
        lancerSi(errors);
        return cleaned;
    }

    /**
     * Writes a quantity without trailing zeros nor scientific notation ({@code 0.500} → {@code 0.5},
     * {@code 1E+6} → {@code 1000000}).
     */
    static BigDecimal normaliser(BigDecimal quantity) {
        if (quantity == null) {
            return null;
        }
        BigDecimal sansZeros = quantity.stripTrailingZeros();
        return sansZeros.scale() < 0 ? sansZeros.setScale(0) : sansZeros;
    }

    /**
     * Strips the spaces around, like {@code String.prototype.trim()} in JavaScript (the front counts
     * the lengths that way): Unicode spaces, tabs, line ends, U+FEFF.
     */
    static String nettoyer(String text) {
        if (text == null) {
            return null;
        }
        int start = 0;
        int end = text.length();
        while (start < end && estBlanc(text.charAt(start))) {
            start++;
        }
        while (end > start && estBlanc(text.charAt(end - 1))) {
            end--;
        }
        return text.substring(start, end);
    }

    private static boolean estBlanc(char c) {
        return c == '\t' || c == '\n' || c == '\u000B' || c == '\f' || c == '\r' || c == '﻿'
                || c == ' ' || c == ' ' || Character.getType(c) == Character.SPACE_SEPARATOR;
    }

    private static RecipeInput check(RecipeInput input, List<FieldError> errors) {
        String title = nettoyer(input.title());
        if (title == null || title.isEmpty()) {
            errors.add(FieldError.of("title", FieldCode.REQUIRED, "error.recipe.title.required"));
        } else if (title.length() > TITLE_MAX) {
            errors.add(FieldError.of("title", FieldCode.TOO_LONG, "error.recipe.title.too_long", TITLE_MAX));
        }

        Integer servings = input.servings();
        if (servings == null) {
            errors.add(FieldError.of("servings", FieldCode.REQUIRED, "error.recipe.servings.required"));
        } else if (servings < SERVINGS_MIN || servings > SERVINGS_MAX) {
            errors.add(FieldError.of("servings", FieldCode.OUT_OF_RANGE, "error.recipe.servings.out_of_range",
                    SERVINGS_MIN, SERVINGS_MAX));
        }

        List<Ingredient> ingredients = checkIngredients(input.ingredients(), errors);
        List<Step> steps = checkSteps(input.steps(), errors);
        return new RecipeInput(title, servings, ingredients, steps);
    }

    private static List<Ingredient> checkIngredients(List<Ingredient> envoyes, List<FieldError> errors) {
        if (envoyes == null || envoyes.isEmpty()) {
            errors.add(FieldError.of("ingredients", FieldCode.LIST_EMPTY, "error.recipe.ingredients.list_empty"));
            return List.of();
        }
        if (envoyes.size() > LIST_MAX) {
            errors.add(FieldError.of("ingredients", FieldCode.LIST_TOO_LONG,
                    "error.recipe.ingredients.list_too_long", LIST_MAX));
            return List.of(); // no per-entry check: the response stays bounded by the size sent
        }
        List<Ingredient> nets = new ArrayList<>();
        for (int i = 0; i < envoyes.size(); i++) {
            Ingredient envoye = envoyes.get(i) == null ? new Ingredient(null, null, null) : envoyes.get(i);
            String field = "ingredients[" + i + "].";
            int number = i + 1;

            String name = nettoyer(envoye.name());
            if (name == null || name.isEmpty()) {
                errors.add(FieldError.of(field + "name", FieldCode.REQUIRED,
                        "error.recipe.ingredient.name.required", number));
            } else if (name.length() > NAME_MAX) {
                errors.add(FieldError.of(field + "name", FieldCode.TOO_LONG,
                        "error.recipe.ingredient.name.too_long", number, NAME_MAX));
            }

                        // Range checked before any normalization: signum and compareTo stay fast even for 1e1000000000,
                        // whereas stripTrailingZeros/setScale on such an exponent take minutes or throw an exception.
            BigDecimal quantity = envoye.quantity();
            boolean quantityDansLaPlage = true;
            if (quantity != null) {
                if (quantity.signum() <= 0 || quantity.compareTo(QUANTITY_MAX) > 0) {
                    quantityDansLaPlage = false;
                    errors.add(FieldError.of(field + "quantity", FieldCode.OUT_OF_RANGE,
                            "error.recipe.ingredient.quantity.out_of_range", number, QUANTITY_MAX.toPlainString()));
                } else if (quantity.stripTrailingZeros().scale() > DECIMALS_MAX) {
                    errors.add(FieldError.of(field + "quantity", FieldCode.TOO_MANY_DECIMALS,
                            "error.recipe.ingredient.quantity.too_many_decimals", number, DECIMALS_MAX));
                }
            }

            String unit = nettoyer(envoye.unit());
            if (unit != null && unit.isEmpty()) {
                unit = null;
            }
            if (unit != null && unit.length() > UNIT_MAX) {
                errors.add(FieldError.of(field + "unit", FieldCode.TOO_LONG,
                        "error.recipe.ingredient.unit.too_long", number, UNIT_MAX));
            }
            nets.add(new Ingredient(quantityDansLaPlage ? normaliser(quantity) : quantity, unit, name));
        }
        return nets;
    }

    private static List<Step> checkSteps(List<Step> envoyees, List<FieldError> errors) {
        if (envoyees == null || envoyees.isEmpty()) {
            errors.add(FieldError.of("steps", FieldCode.LIST_EMPTY, "error.recipe.steps.list_empty"));
            return List.of();
        }
        if (envoyees.size() > LIST_MAX) {
            errors.add(FieldError.of("steps", FieldCode.LIST_TOO_LONG,
                    "error.recipe.steps.list_too_long", LIST_MAX));
            return List.of(); // no per-entry check: the response stays bounded by the size sent
        }
        List<Step> nettes = new ArrayList<>();
        for (int i = 0; i < envoyees.size(); i++) {
            String text = envoyees.get(i) == null ? null : nettoyer(envoyees.get(i).text());
            String field = "steps[" + i + "].text";
            int number = i + 1;
            if (text == null || text.isEmpty()) {
                errors.add(FieldError.of(field, FieldCode.REQUIRED, "error.recipe.step.text.required", number));
            } else if (text.length() > TEXT_MAX) {
                errors.add(FieldError.of(field, FieldCode.TOO_LONG, "error.recipe.step.text.too_long",
                        number, TEXT_MAX));
            }
            nettes.add(new Step(text));
        }
        return nettes;
    }

    private static void lancerSi(List<FieldError> errors) {
        if (!errors.isEmpty()) {
            throw new InvalidInputException(errors);
        }
    }
}
