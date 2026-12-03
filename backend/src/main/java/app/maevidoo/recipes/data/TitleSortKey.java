package app.maevidoo.recipes.data;

import java.text.Normalizer;
import java.util.Locale;
import java.util.regex.Pattern;

/**
 * The key the recipe list is sorted on, stored beside the title so that the database can sort
 * and page it: the title in lower case, without accents, with the French ligatures spelled out
 * ({@code "Œufs à la neige"} → {@code "oeufs a la neige"}). Compared code unit by code unit.
 */
public final class TitleSortKey {

    /** Length of the {@code title_sort_key} column; a longer key is cut (the order past it does not matter). */
    public static final int MAX_LENGTH = 500;

    private static final Pattern MARKS = Pattern.compile("\\p{M}+");

    private TitleSortKey() {
    }

    public static String of(String title) {
        String withoutAccents = MARKS.matcher(Normalizer.normalize(title, Normalizer.Form.NFD)).replaceAll("");
        String key = withoutAccents.toLowerCase(Locale.ROOT)
                .replace("œ", "oe")
                .replace("æ", "ae")
                .replace("ß", "ss");
        return key.length() > MAX_LENGTH ? key.substring(0, MAX_LENGTH) : key;
    }
}
