package app.maevidoo.recipes.data;

import app.maevidoo.common.business.TextFold;
import java.util.List;
import java.util.stream.Collectors;
import java.util.stream.Stream;

/**
 * What the search looks into, stored beside the recipe so that the database filters and pages it:
 * the title, the tags and the ingredient names, each folded by {@link TextFold}, one per line.
 * A word typed in the search matches when it is found anywhere in it.
 */
public final class SearchText {

    /**
     * Length of the {@code search_text} column: the longest recipe the API accepts fits in it
     * (title 120, 100 names of 120, 10 tags of 30, and their separators). A longer text is cut:
     * the tags come before the ingredients so that they are never the part lost.
     */
    public static final int MAX_LENGTH = 13_000;

    private static final String SEPARATOR = "\n";

    private SearchText() {
    }

    public static String of(String title, List<String> ingredientNames, List<String> tags) {
        String text = Stream.of(Stream.of(title), tags.stream(), ingredientNames.stream())
                .flatMap(s -> s)
                .map(TextFold::fold)
                .collect(Collectors.joining(SEPARATOR));
        return text.length() > MAX_LENGTH ? text.substring(0, MAX_LENGTH) : text;
    }
}
