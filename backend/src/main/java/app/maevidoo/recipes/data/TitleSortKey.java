package app.maevidoo.recipes.data;

import app.maevidoo.common.business.TextFold;

/**
 * The key the recipe list is sorted on, stored beside the title so that the database can sort
 * and page it: the title folded by {@link TextFold} ({@code "Œufs à la neige"} → {@code "oeufs a la neige"}).
 * Compared code unit by code unit.
 */
public final class TitleSortKey {

    /** Length of the {@code title_sort_key} column; a longer key is cut (the order past it does not matter). */
    public static final int MAX_LENGTH = 500;

    private TitleSortKey() {
    }

    public static String of(String title) {
        String key = TextFold.fold(title);
        return key.length() > MAX_LENGTH ? key.substring(0, MAX_LENGTH) : key;
    }
}
