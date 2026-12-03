package app.maevidoo.recipes.business;

import app.maevidoo.common.api.FieldCode;
import app.maevidoo.common.business.FieldError;
import app.maevidoo.common.business.InvalidInputException;
import app.maevidoo.recipes.api.Ingredient;
import app.maevidoo.recipes.api.RecipeCategory;
import app.maevidoo.recipes.api.RecipeEdit;
import app.maevidoo.recipes.api.RecipeInput;
import app.maevidoo.recipes.api.Step;
import java.math.BigDecimal;
import java.util.ArrayList;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Locale;
import java.util.Set;
import java.util.regex.Pattern;

/**
 * Input rules of a recipe (HTTP contract § Limits): strips the spaces around texts,
 * checks each limit and returns the cleaned input, or throws {@link InvalidInputException}
 * with one error per faulty field ({@code i} = index in the array sent).
 */
public final class RecipeValidator {

    static final int TITLE_MAX = 120;
    static final int SERVINGS_MIN = 1;
    static final int SERVINGS_MAX = 100;
    static final int LIST_MAX = 100;
    static final int NAME_MAX = 120;
    static final int UNIT_MAX = 20;
    static final int TEXT_MAX = 2000;
    static final int DECIMALS_MAX = 3;
    static final BigDecimal QUANTITY_MAX = BigDecimal.valueOf(1_000_000);
    static final int TAGS_MAX = 10;
    static final int TAG_MAX = 30;
    /** Separator of the tags in the form: a tag never holds one. */
    static final String TAG_SEPARATOR = ",";
    private static final Pattern INNER_SPACES = Pattern.compile("[\\s\\p{Zs}]+");
    private static final String ONE_SPACE = " ";

    /** Field paths of the HTTP contract, as the client sent them. */
    private static final String TITLE = "title";
    private static final String SERVINGS = "servings";
    private static final String VERSION = "version";
    private static final String INGREDIENTS = "ingredients";
    private static final String STEPS = "steps";
    private static final String NAME = "name";
    private static final String QUANTITY = "quantity";
    private static final String UNIT = "unit";
    private static final String TEXT = "text";
    private static final String CATEGORY = "category";
    private static final String TAGS = "tags";

    private RecipeValidator() {
    }

    /** Validates a creation; returns the cleaned input (blanks removed, empty unit → null, quantity normalized). */
    public static RecipeInput validate(RecipeInput input) {
        List<FieldError> errors = new ArrayList<>();
        RecipeInput cleaned = check(input, errors);
        throwIfAny(errors);
        return cleaned;
    }

    /** Validates an edit: the input, plus the required {@code version}. */
    public static RecipeInput validate(RecipeEdit edit) {
        List<FieldError> errors = new ArrayList<>();
        RecipeInput cleaned = check(edit.input(), errors);
        if (edit.version() == null) {
            errors.add(FieldError.of(VERSION, FieldCode.REQUIRED, "error.recipe.version.required"));
        }
        throwIfAny(errors);
        return cleaned;
    }

    /**
     * Writes a quantity without trailing zeros nor scientific notation ({@code 0.500} → {@code 0.5},
     * {@code 1E+6} → {@code 1000000}).
     */
    static BigDecimal normalize(BigDecimal quantity) {
        if (quantity == null) {
            return null;
        }
        BigDecimal stripped = quantity.stripTrailingZeros();
        return stripped.scale() < 0 ? stripped.setScale(0) : stripped;
    }

    /**
     * Strips the spaces around, like {@code String.prototype.trim()} in JavaScript (the front counts
     * the lengths that way): Unicode spaces, tabs, line ends, U+FEFF.
     */
    static String trim(String text) {
        if (text == null) {
            return null;
        }
        int start = 0;
        int end = text.length();
        while (start < end && isBlank(text.charAt(start))) {
            start++;
        }
        while (end > start && isBlank(text.charAt(end - 1))) {
            end--;
        }
        return text.substring(start, end);
    }

    private static boolean isBlank(char c) {
        return c == '\t' || c == '\n' || c == '\u000B' || c == '\f' || c == '\r' || c == '﻿'
                || c == ' ' || c == ' ' || Character.getType(c) == Character.SPACE_SEPARATOR;
    }

    private static RecipeInput check(RecipeInput input, List<FieldError> errors) {
        String title = trim(input.title());
        if (title == null || title.isEmpty()) {
            errors.add(FieldError.of(TITLE, FieldCode.REQUIRED, "error.recipe.title.required"));
        } else if (title.length() > TITLE_MAX) {
            errors.add(FieldError.of(TITLE, FieldCode.TOO_LONG, "error.recipe.title.too_long", TITLE_MAX));
        }

        Integer servings = input.servings();
        if (servings == null) {
            errors.add(FieldError.of(SERVINGS, FieldCode.REQUIRED, "error.recipe.servings.required"));
        } else if (servings < SERVINGS_MIN || servings > SERVINGS_MAX) {
            errors.add(FieldError.of(SERVINGS, FieldCode.OUT_OF_RANGE, "error.recipe.servings.out_of_range",
                    SERVINGS_MIN, SERVINGS_MAX));
        }

        String category = input.category();
        if (category == null) {
            errors.add(FieldError.of(CATEGORY, FieldCode.REQUIRED, "error.recipe.category.required"));
        } else if (RecipeCategory.fromCode(category).isEmpty()) {
            errors.add(FieldError.of(CATEGORY, FieldCode.FORMAT, "error.recipe.category.format"));
        }

        List<Ingredient> ingredients = checkIngredients(input.ingredients(), errors);
        List<Step> steps = checkSteps(input.steps(), errors);
        List<String> tags = checkTags(input.tags(), errors);
        return new RecipeInput(title, servings, category, ingredients, steps, tags);
    }

    private static List<Ingredient> checkIngredients(List<Ingredient> sent, List<FieldError> errors) {
        if (sent == null || sent.isEmpty()) {
            errors.add(FieldError.of(INGREDIENTS, FieldCode.LIST_EMPTY, "error.recipe.ingredients.list_empty"));
            return List.of();
        }
        if (sent.size() > LIST_MAX) {
            errors.add(FieldError.of(INGREDIENTS, FieldCode.LIST_TOO_LONG,
                    "error.recipe.ingredients.list_too_long", LIST_MAX));
            return List.of(); // no per-entry check: the response stays bounded by the size sent
        }
        List<Ingredient> cleaned = new ArrayList<>();
        for (int i = 0; i < sent.size(); i++) {
            Ingredient ingredient = sent.get(i) == null ? new Ingredient(null, null, null) : sent.get(i);
            cleaned.add(checkIngredient(ingredient, i, errors));
        }
        return cleaned;
    }

    private static Ingredient checkIngredient(Ingredient sent, int index, List<FieldError> errors) {
        String prefix = INGREDIENTS + "[" + index + "].";
        int number = index + 1;

        String name = trim(sent.name());
        if (name == null || name.isEmpty()) {
            errors.add(FieldError.of(prefix + NAME, FieldCode.REQUIRED,
                    "error.recipe.ingredient.name.required", number));
        } else if (name.length() > NAME_MAX) {
            errors.add(FieldError.of(prefix + NAME, FieldCode.TOO_LONG,
                    "error.recipe.ingredient.name.too_long", number, NAME_MAX));
        }

        BigDecimal quantity = sent.quantity();
        boolean quantityInRange = checkQuantity(quantity, prefix + QUANTITY, number, errors);

        String unit = trim(sent.unit());
        if (unit != null && unit.isEmpty()) {
            unit = null;
        }
        if (unit != null && unit.length() > UNIT_MAX) {
            errors.add(FieldError.of(prefix + UNIT, FieldCode.TOO_LONG,
                    "error.recipe.ingredient.unit.too_long", number, UNIT_MAX));
        }
        return new Ingredient(quantityInRange ? normalize(quantity) : quantity, unit, name);
    }

    /**
     * Range checked before any normalization: signum and compareTo stay fast even for 1e1000000000,
     * whereas stripTrailingZeros/setScale on such an exponent take minutes or throw an exception.
     * Returns false when the quantity is out of range (it must then not be normalized).
     */
    private static boolean checkQuantity(BigDecimal quantity, String field, int number, List<FieldError> errors) {
        if (quantity == null) {
            return true;
        }
        if (quantity.signum() <= 0 || quantity.compareTo(QUANTITY_MAX) > 0) {
            errors.add(FieldError.of(field, FieldCode.OUT_OF_RANGE,
                    "error.recipe.ingredient.quantity.out_of_range", number, QUANTITY_MAX.toPlainString()));
            return false;
        }
        if (quantity.stripTrailingZeros().scale() > DECIMALS_MAX) {
            errors.add(FieldError.of(field, FieldCode.TOO_MANY_DECIMALS,
                    "error.recipe.ingredient.quantity.too_many_decimals", number, DECIMALS_MAX));
        }
        return true;
    }

    private static List<Step> checkSteps(List<Step> sent, List<FieldError> errors) {
        if (sent == null || sent.isEmpty()) {
            errors.add(FieldError.of(STEPS, FieldCode.LIST_EMPTY, "error.recipe.steps.list_empty"));
            return List.of();
        }
        if (sent.size() > LIST_MAX) {
            errors.add(FieldError.of(STEPS, FieldCode.LIST_TOO_LONG,
                    "error.recipe.steps.list_too_long", LIST_MAX));
            return List.of(); // no per-entry check: the response stays bounded by the size sent
        }
        List<Step> cleaned = new ArrayList<>();
        for (int i = 0; i < sent.size(); i++) {
            String text = sent.get(i) == null ? null : trim(sent.get(i).text());
            String field = STEPS + "[" + i + "]." + TEXT;
            int number = i + 1;
            if (text == null || text.isEmpty()) {
                errors.add(FieldError.of(field, FieldCode.REQUIRED, "error.recipe.step.text.required", number));
            } else if (text.length() > TEXT_MAX) {
                errors.add(FieldError.of(field, FieldCode.TOO_LONG, "error.recipe.step.text.too_long",
                        number, TEXT_MAX));
            }
            cleaned.add(new Step(text));
        }
        return cleaned;
    }

    /**
     * A tag as stored: spaces around removed, inner spaces reduced to one, in lower case
     * ({@code "  Été   rapide "} → {@code "été rapide"}). Null stays null.
     */
    public static String cleanTag(String tag) {
        String trimmed = trim(tag);
        return trimmed == null ? null : INNER_SPACES.matcher(trimmed).replaceAll(ONE_SPACE).toLowerCase(Locale.ROOT);
    }

    /** Absent tags: none. Two tags equal once cleaned are kept once, at the place of the first. */
    private static List<String> checkTags(List<String> sent, List<FieldError> errors) {
        if (sent == null) {
            return List.of();
        }
        if (sent.size() > TAGS_MAX) {
            errors.add(FieldError.of(TAGS, FieldCode.LIST_TOO_LONG, "error.recipe.tags.list_too_long", TAGS_MAX));
            return List.of();
        }
        Set<String> cleaned = new LinkedHashSet<>();
        for (int i = 0; i < sent.size(); i++) {
            String tag = cleanTag(sent.get(i));
            String field = TAGS + "[" + i + "]";
            int number = i + 1;
            if (tag == null || tag.isEmpty()) {
                errors.add(FieldError.of(field, FieldCode.REQUIRED, "error.recipe.tag.required", number));
            } else if (tag.length() > TAG_MAX) {
                errors.add(FieldError.of(field, FieldCode.TOO_LONG, "error.recipe.tag.too_long", number, TAG_MAX));
            } else if (tag.contains(TAG_SEPARATOR)) {
                errors.add(FieldError.of(field, FieldCode.FORMAT, "error.recipe.tag.format", number));
            } else {
                cleaned.add(tag);
            }
        }
        return List.copyOf(cleaned);
    }

    private static void throwIfAny(List<FieldError> errors) {
        if (!errors.isEmpty()) {
            throw new InvalidInputException(errors);
        }
    }
}
