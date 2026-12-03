package app.maevidoo.common.business;

import java.text.Normalizer;
import java.util.Locale;
import java.util.regex.Pattern;

/**
 * A text folded for comparison: lower case, without accents, with the French ligatures spelled out
 * ({@code "Œufs à la neige"} → {@code "oeufs a la neige"}). Shared by every zone: the recipes' sort key and search, the nutrition zone's ingredient keys.
 */
public final class TextFold {

    private static final Pattern MARKS = Pattern.compile("\\p{M}+");

    private TextFold() {
    }

    public static String fold(String text) {
        String withoutAccents = MARKS.matcher(Normalizer.normalize(text, Normalizer.Form.NFD)).replaceAll("");
        return withoutAccents.toLowerCase(Locale.ROOT)
                .replace("œ", "oe")
                .replace("æ", "ae")
                .replace("ß", "ss");
    }
}
