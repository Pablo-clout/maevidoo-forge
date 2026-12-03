package app.maevidoo.nutrition.business;

import app.maevidoo.common.api.FieldCode;
import app.maevidoo.common.business.FieldError;
import app.maevidoo.common.business.InputText;
import app.maevidoo.common.business.InvalidInputException;
import app.maevidoo.nutrition.api.CompositionInput;
import app.maevidoo.nutrition.api.IngredientLine;
import app.maevidoo.nutrition.data.IngredientChoiceEntity;
import java.math.BigDecimal;
import java.util.ArrayList;
import java.util.List;

/**
 * Input rules of the nutrition API (HTTP contract § Limits, the same as a recipe's): returns the cleaned input,
 * or throws {@link InvalidInputException} with one error per faulty field ({@code i} = index in the array sent).
 */
public final class NutritionValidator {

    /**
     * The limits of a recipe ({@code docs/api-recipes.md} § Limits): a zone cannot read the other's constants,
     * so {@code IngredientLimitsTest} holds them equal to {@code RecipeValidator}'s.
     */
    static final int SERVINGS_MIN = 1;
    static final int SERVINGS_MAX = 100;
    static final int LIST_MAX = 100;
    static final int NAME_MAX = 120;
    static final int UNIT_MAX = 20;
    static final int DECIMALS_MAX = 3;
    static final BigDecimal QUANTITY_MAX = BigDecimal.valueOf(1_000_000);
    static final int QUERY_MAX = 100;

    /** Field paths and parameter names of the HTTP contract. */
    static final String SERVINGS = "servings";
    static final String INGREDIENTS = "ingredients";
    static final String NAME = "name";
    static final String QUANTITY = "quantity";
    static final String UNIT = "unit";
    public static final String QUERY = "q";
    public static final String INGREDIENT = "ingredient";
    static final String FOOD_CODE = "foodCode";

    private NutritionValidator() {
    }

    /** Validates a composition request; returns it with names trimmed and an empty unit as null. */
    static CompositionInput validate(CompositionInput input) {
        List<FieldError> errors = new ArrayList<>();
        Integer servings = input.servings();
        if (servings == null) {
            errors.add(FieldError.of(SERVINGS, FieldCode.REQUIRED, "error.nutrition.servings.required"));
        } else if (servings < SERVINGS_MIN || servings > SERVINGS_MAX) {
            errors.add(FieldError.of(SERVINGS, FieldCode.OUT_OF_RANGE, "error.nutrition.servings.out_of_range",
                    SERVINGS_MIN, SERVINGS_MAX));
        }
        List<IngredientLine> lines = checkLines(input.ingredients(), errors);
        throwIfAny(errors);
        return new CompositionInput(servings, lines);
    }

    /**
     * Validates the text of a food search (HTTP contract § Food search): required, at most {@value #QUERY_MAX}
     * characters, no control character; returns its words by the key's rule (articles and brackets dropped,
     * singular), distinct — none left is {@code required}. Errors go to {@code errors}; empty list then.
     */
    static List<String> validateQuery(String query, List<FieldError> errors) {
        String q = InputText.trim(query);
        if (q == null || q.isEmpty()) {
            errors.add(FieldError.of(QUERY, FieldCode.REQUIRED, "error.nutrition.query.required"));
            return List.of();
        }
        if (q.length() > QUERY_MAX) {
            errors.add(FieldError.of(QUERY, FieldCode.TOO_LONG, "error.nutrition.query.too_long", QUERY_MAX));
            return List.of();
        }
        if (!isText(q)) {
            errors.add(FieldError.of(QUERY, FieldCode.FORMAT, "error.nutrition.query.format"));
            return List.of();
        }
        List<String> words = NameWords.ofIngredient(q).stream().distinct().toList();
        if (words.isEmpty()) {
            errors.add(FieldError.of(QUERY, FieldCode.REQUIRED, "error.nutrition.query.required"));
        }
        return words;
    }

    /**
     * Validates the ingredient name of a choice: 1..{@value #NAME_MAX} once cleaned, no control character, and a key
     * (HTTP contract § Ingredient name key) neither empty ({@code required}) nor longer than the stored column
     * ({@code too_long}); returns the name cleaned.
     */
    static String validateIngredient(String ingredient, List<FieldError> errors) {
        String cleaned = IngredientKey.clean(ingredient);
        if (cleaned == null || cleaned.isEmpty()) {
            errors.add(FieldError.of(INGREDIENT, FieldCode.REQUIRED, "error.nutrition.ingredient.required"));
        } else if (cleaned.length() > NAME_MAX) {
            errors.add(FieldError.of(INGREDIENT, FieldCode.TOO_LONG, "error.nutrition.ingredient.too_long", NAME_MAX));
        } else if (!isText(cleaned)) {
            errors.add(FieldError.of(INGREDIENT, FieldCode.FORMAT, "error.nutrition.ingredient.format"));
        } else {
            String key = IngredientKey.of(cleaned);
            if (key.isEmpty()) {
                errors.add(FieldError.of(INGREDIENT, FieldCode.REQUIRED, "error.nutrition.ingredient.no_word"));
            } else if (key.length() > IngredientChoiceEntity.KEY_LENGTH) {
                errors.add(FieldError.of(INGREDIENT, FieldCode.TOO_LONG, "error.nutrition.ingredient.key_too_long"));
            }
        }
        return cleaned;
    }

    /**
     * False when the text holds a control character other than the spaces {@link InputText} reduces (NUL, U+0007…)
     * or half of a surrogate pair: such a name cannot be shown nor stored as typed.
     */
    static boolean isText(String text) {
        for (int i = 0; i < text.length(); i++) {
            char c = text.charAt(i);
            if (Character.isHighSurrogate(c) && i + 1 < text.length() && Character.isLowSurrogate(text.charAt(i + 1))) {
                i++;
            } else if (Character.isSurrogate(c)
                    || (Character.getType(c) == Character.CONTROL && !Character.isWhitespace(c))) {
                return false;
            }
        }
        return true;
    }

    /** A food code that is not one of the table. */
    static FieldError unknownFood() {
        return FieldError.of(FOOD_CODE, FieldCode.FORMAT, "error.nutrition.food_code.format");
    }

    static void throwIfAny(List<FieldError> errors) {
        if (!errors.isEmpty()) {
            throw new InvalidInputException(errors);
        }
    }

    private static List<IngredientLine> checkLines(List<IngredientLine> sent, List<FieldError> errors) {
        if (sent == null || sent.isEmpty()) {
            errors.add(FieldError.of(INGREDIENTS, FieldCode.LIST_EMPTY, "error.nutrition.ingredients.list_empty"));
            return List.of();
        }
        if (sent.size() > LIST_MAX) {
            errors.add(FieldError.of(INGREDIENTS, FieldCode.LIST_TOO_LONG,
                    "error.nutrition.ingredients.list_too_long", LIST_MAX));
            return List.of(); // no per-entry check: the response stays bounded by the size sent
        }
        List<IngredientLine> cleaned = new ArrayList<>();
        for (int i = 0; i < sent.size(); i++) {
            IngredientLine line = sent.get(i) == null ? new IngredientLine(null, null, null) : sent.get(i);
            cleaned.add(checkLine(line, i, errors));
        }
        return cleaned;
    }

    private static IngredientLine checkLine(IngredientLine sent, int index, List<FieldError> errors) {
        String prefix = INGREDIENTS + "[" + index + "].";
        int number = index + 1;
        String name = InputText.trim(sent.name());
        if (name == null || name.isEmpty()) {
            errors.add(FieldError.of(prefix + NAME, FieldCode.REQUIRED, "error.nutrition.ingredient.name.required", number));
        } else if (name.length() > NAME_MAX) {
            errors.add(FieldError.of(prefix + NAME, FieldCode.TOO_LONG, "error.nutrition.ingredient.name.too_long",
                    number, NAME_MAX));
        }
        if (name != null && !name.isEmpty() && name.length() <= NAME_MAX && !isText(name)) {
            errors.add(FieldError.of(prefix + NAME, FieldCode.FORMAT, "error.nutrition.ingredient.name.format", number));
        }
        checkQuantity(sent.quantity(), prefix + QUANTITY, number, errors);
        String unit = InputText.trim(sent.unit());
        if (unit != null && unit.isEmpty()) {
            unit = null;
        }
        if (unit != null && unit.length() > UNIT_MAX) {
            errors.add(FieldError.of(prefix + UNIT, FieldCode.TOO_LONG, "error.nutrition.ingredient.unit.too_long",
                    number, UNIT_MAX));
        } else if (unit != null && !isText(unit)) {
            errors.add(FieldError.of(prefix + UNIT, FieldCode.FORMAT, "error.nutrition.ingredient.unit.format", number));
        }
        return new IngredientLine(sent.quantity(), unit, name);
    }

    /**
     * Range checked before the decimals: signum and compareTo stay fast even for 1e1000000000, whereas
     * stripTrailingZeros on such an exponent takes minutes (same order as the recipes' check).
     */
    private static void checkQuantity(BigDecimal quantity, String field, int number, List<FieldError> errors) {
        if (quantity == null) {
            return;
        }
        if (quantity.signum() <= 0 || quantity.compareTo(QUANTITY_MAX) > 0) {
            errors.add(FieldError.of(field, FieldCode.OUT_OF_RANGE, "error.nutrition.ingredient.quantity.out_of_range",
                    number, QUANTITY_MAX.toPlainString()));
        } else if (quantity.stripTrailingZeros().scale() > DECIMALS_MAX) {
            errors.add(FieldError.of(field, FieldCode.TOO_MANY_DECIMALS,
                    "error.nutrition.ingredient.quantity.too_many_decimals", number, DECIMALS_MAX));
        }
    }
}
