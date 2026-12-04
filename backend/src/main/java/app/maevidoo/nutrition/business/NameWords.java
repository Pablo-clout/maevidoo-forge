package app.maevidoo.nutrition.business;

import app.maevidoo.common.data.TextFold;
import java.util.Arrays;
import java.util.List;
import java.util.Locale;
import java.util.Set;
import java.util.regex.Pattern;

/**
 * The words a name is compared on, for the choice key, the food matching, the food search and the units:
 * folded by {@link TextFold}, text between parentheses left out (unless asked), split on everything that is
 * not a letter or a digit, and each word without its plural {@code s} or {@code x}
 * ({@code "Pommes de terre (nouvelles)"} → {@code [pomme, de, terre]}).
 * Both sides of a comparison go through it, so a plural on either side still matches.
 */
final class NameWords {

    /** Articles left out at the head of an ingredient name ({@code "de la farine"}, {@code "l'huile"}). */
    private static final Set<String> ARTICLES = Set.of("de", "d", "du", "des", "le", "la", "l", "les");
    private static final Pattern PARENTHESES = Pattern.compile("\\([^)]*\\)?");
    private static final Pattern SEPARATORS = Pattern.compile("[^\\p{L}\\p{N}]+");
    private static final Pattern DOTS = Pattern.compile("\\.");
    /** A shorter word is never a plural ({@code "os"}, {@code "as"}). */
    private static final int PLURAL_MIN_LENGTH = 3;
    private static final String SPACE = " ";

    private NameWords() {
    }

    /** The words of a food name (brackets left out), for the prefix rule of the matching. */
    static List<String> of(String text) {
        return singular(split(TextFold.fold(text), false));
    }

    /** The words of an ingredient name: brackets left out, articles at its head dropped (a name made only of one is kept). */
    static List<String> ofIngredient(String name) {
        return ofIngredient(name, false);
    }

    /** As {@link #ofIngredient(String)}; with {@code keepBrackets} the words in brackets are kept as words. */
    static List<String> ofIngredient(String name, boolean keepBrackets) {
        return singular(withoutArticles(split(TextFold.fold(name), keepBrackets)));
    }

    /**
     * The default-food key with its accents: lower case, ligatures spelled out, articles at the head dropped,
     * no plural taken off ({@code "Pâtes"} → {@code "pâtes"}, {@code "du pâté"} → {@code "pâté"}). It tells apart
     * the names the folded key mixes up ({@code pâte}, {@code pâtes}, {@code pâté} all fold to {@code pate}).
     */
    static String accentKey(String name, boolean keepBrackets) {
        String lower = name.toLowerCase(Locale.ROOT).replace("œ", "oe").replace("æ", "ae");
        return key(withoutArticles(split(lower, keepBrackets)));
    }

    /** The text a food is searched in: the words of its name, brackets kept, singular, one space between. */
    static String searchText(String foodName) {
        return key(singular(split(TextFold.fold(foodName), true)));
    }

    /** The key a unit is looked up by: its words, the dots of an abbreviation removed first ({@code "c.à.s."} → {@code "cas"}). */
    static String unitKey(String unit) {
        return String.join(SPACE, of(DOTS.matcher(unit).replaceAll("")));
    }

    /** Words joined by one space: the key a default food or a choice is looked up by. */
    static String key(List<String> words) {
        return String.join(SPACE, words);
    }

    private static List<String> split(String text, boolean keepBrackets) {
        String kept = keepBrackets ? text : PARENTHESES.matcher(text).replaceAll(SPACE);
        return Arrays.stream(SEPARATORS.split(kept)).filter(w -> !w.isEmpty()).toList();
    }

    private static List<String> withoutArticles(List<String> words) {
        int start = 0;
        while (start < words.size() - 1 && ARTICLES.contains(words.get(start))) {
            start++;
        }
        return words.subList(start, words.size());
    }

    private static List<String> singular(List<String> words) {
        return words.stream().map(NameWords::singular).toList();
    }

    private static String singular(String word) {
        boolean plural = word.length() >= PLURAL_MIN_LENGTH && (word.endsWith("s") || word.endsWith("x"));
        return plural ? word.substring(0, word.length() - 1) : word;
    }
}
