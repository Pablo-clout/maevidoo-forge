package app.maevidoo.recipes.business;

import app.maevidoo.common.business.InputText;
import app.maevidoo.recipes.api.Ingredient;
import app.maevidoo.recipes.api.RecipeCategory;
import app.maevidoo.recipes.api.RecipeReading;
import app.maevidoo.recipes.api.Step;
import java.math.BigDecimal;
import java.math.RoundingMode;
import java.util.ArrayList;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Locale;
import java.util.Set;

/**
 * Brings what was read on a photo within the limits of the contract (§ Limits, the same as
 * {@link RecipeValidator}), so that the form never opens with a value the API would refuse without the cook
 * having typed it. Nothing is refused here: too long is cut, out of range becomes {@code null}, blank is dropped.
 */
public final class RecipeReadingCleaner {

    /**
     * Smallest quantity kept: below, rounding to 3 decimals gives 0. Compared first, so that a tiny quantity
     * such as {@code 1E-1000000000} never reaches {@code setScale} (which would overflow).
     */
    private static final BigDecimal QUANTITY_MIN = new BigDecimal("0.0005");

    private RecipeReadingCleaner() {
    }

    /**
     * The draft within the limits: texts without control characters, trimmed and cut to their maximum length
     * (a tag also until its folded key fits its column), lists cut to their maximum,
     * blank lines and nameless ingredients dropped, an empty unit null, a quantity out of range null and one
     * with more than 3 decimals rounded, servings outside 1..100 (or not whole) null, an unknown category null,
     * tags split at commas, cleaned and merged before the list is cut to its maximum.
     */
    public static RecipeReading clean(RawRecipeReading raw) {
        return new RecipeReading(
                text(raw.title(), RecipeValidator.TITLE_MAX),
                servings(raw.servings()),
                category(raw.category()),
                ingredients(raw.ingredients()),
                steps(raw.steps()),
                tags(raw.tags()));
    }

    private static Integer servings(BigDecimal read) {
        // Range first: compareTo stays fast for any exponent, stripTrailingZeros does not (see RecipeValidator).
        if (read == null || read.compareTo(BigDecimal.valueOf(RecipeValidator.SERVINGS_MIN)) < 0
                || read.compareTo(BigDecimal.valueOf(RecipeValidator.SERVINGS_MAX)) > 0) {
            return null;
        }
        BigDecimal whole = read.stripTrailingZeros();
        return whole.scale() > 0 ? null : whole.intValueExact();
    }

    private static RecipeCategory category(String read) {
        String code = InputText.trim(read);
        return code == null ? null : RecipeCategory.fromCode(code.toLowerCase(Locale.ROOT)).orElse(null);
    }

    private static List<Ingredient> ingredients(List<Ingredient> read) {
        List<Ingredient> kept = new ArrayList<>();
        if (read == null) {
            return kept;
        }
        for (Ingredient ingredient : read) {
            if (kept.size() == RecipeValidator.LIST_MAX) {
                break;
            }
            String name = ingredient == null ? null : text(ingredient.name(), RecipeValidator.NAME_MAX);
            if (name != null) {
                kept.add(new Ingredient(quantity(ingredient.quantity()), text(ingredient.unit(),
                        RecipeValidator.UNIT_MAX), name));
            }
        }
        return kept;
    }

    /** Null when out of range (or 0 once rounded); more than 3 decimals → rounded half up; written plain. */
    static BigDecimal quantity(BigDecimal read) {
        if (read == null || read.compareTo(QUANTITY_MIN) < 0 || read.compareTo(RecipeValidator.QUANTITY_MAX) > 0) {
            return null;
        }
        BigDecimal rounded = read.stripTrailingZeros().scale() > RecipeValidator.DECIMALS_MAX
                ? read.setScale(RecipeValidator.DECIMALS_MAX, RoundingMode.HALF_UP) : read;
        return RecipeValidator.normalize(rounded);
    }

    private static List<Step> steps(List<String> read) {
        List<Step> kept = new ArrayList<>();
        if (read == null) {
            return kept;
        }
        for (String step : read) {
            if (kept.size() == RecipeValidator.LIST_MAX) {
                break;
            }
            String text = text(step, RecipeValidator.TEXT_MAX);
            if (text != null) {
                kept.add(new Step(text));
            }
        }
        return kept;
    }

    private static List<String> tags(List<String> read) {
        Set<String> kept = new LinkedHashSet<>();
        if (read == null) {
            return List.of();
        }
        for (String entry : read) {
            if (entry == null) {
                continue;
            }
            for (String part : entry.split(RecipeValidator.TAG_SEPARATOR)) {
                String tag = foldedFit(RecipeValidator.cleanTag(cut(RecipeValidator.cleanTag(
                        InputText.withoutControls(part)), RecipeValidator.TAG_MAX)));
                if (!tag.isEmpty()) {
                    kept.add(tag);
                }
            }
        }
        return kept.stream().limit(RecipeValidator.TAGS_MAX).toList();
    }

    /**
     * A tag cut, from its end, until its folded key fits ({@link RecipeValidator#foldedFits}: a tag of hangul
     * syllables folds longer than it is).
     */
    private static String foldedFit(String tag) {
        String fitting = tag;
        while (!RecipeValidator.foldedFits(fitting)) {
            fitting = cut(fitting, fitting.length() - 1);
        }
        return InputText.trim(fitting);
    }

    /**
     * Without the characters the API refuses (control characters, lone surrogate halves), trimmed and cut to
     * {@code max} characters; null when blank.
     */
    private static String text(String read, int max) {
        String trimmed = InputText.trim(InputText.withoutControls(read));
        if (trimmed == null || trimmed.isEmpty()) {
            return null;
        }
        return InputText.trim(cut(trimmed, max));
    }

    /** The first {@code max} UTF-16 units, one less when the cut would split a surrogate pair (an emoji). */
    private static String cut(String text, int max) {
        if (text.length() <= max) {
            return text;
        }
        int end = Character.isHighSurrogate(text.charAt(max - 1)) ? max - 1 : max;
        return text.substring(0, end);
    }
}
