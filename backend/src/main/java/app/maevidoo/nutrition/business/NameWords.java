package app.maevidoo.nutrition.business;

import app.maevidoo.common.business.TextFold;
import java.util.Arrays;
import java.util.List;
import java.util.Set;
import java.util.regex.Pattern;

/**
 * The words a name is compared on, for the food matching and the units: folded by {@link TextFold},
 * text between parentheses left out, split on everything that is not a letter or a digit, and each word
 * without its plural {@code s} or {@code x} ({@code "Pommes de terre (nouvelles)"} → {@code [pomme, de, terre]}).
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

    /** The words of a name or a food name. */
    static List<String> of(String text) {
        return split(text).stream().map(NameWords::singular).toList();
    }

    /** The words of an ingredient name, without the articles at its head (a name made only of one is kept). */
    static List<String> ofIngredient(String name) {
        List<String> words = split(name);
        int start = 0;
        while (start < words.size() - 1 && ARTICLES.contains(words.get(start))) {
            start++;
        }
        return words.subList(start, words.size()).stream().map(NameWords::singular).toList();
    }

    /** The key a unit is looked up by: its words, the dots of an abbreviation removed first ({@code "c.à.s."} → {@code "cas"}). */
    static String unitKey(String unit) {
        return String.join(SPACE, of(DOTS.matcher(unit).replaceAll("")));
    }

    /** The key a default food is looked up by. */
    static String key(List<String> words) {
        return String.join(SPACE, words);
    }

    private static List<String> split(String text) {
        String folded = PARENTHESES.matcher(TextFold.fold(text)).replaceAll(SPACE);
        return Arrays.stream(SEPARATORS.split(folded)).filter(w -> !w.isEmpty()).toList();
    }

    private static String singular(String word) {
        boolean plural = word.length() >= PLURAL_MIN_LENGTH && (word.endsWith("s") || word.endsWith("x"));
        return plural ? word.substring(0, word.length() - 1) : word;
    }
}
