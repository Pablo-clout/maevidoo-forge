package app.maevidoo.nutrition.business;

import app.maevidoo.common.data.TextFold;
import app.maevidoo.nutrition.data.NutritionFiles;
import java.util.Arrays;
import java.util.Collections;
import java.util.List;
import java.util.Locale;
import java.util.Set;
import java.util.regex.Matcher;
import java.util.regex.Pattern;
import java.util.stream.Collectors;

/**
 * The words a name is compared on, for the choice key, the food matching, the food search and the units:
 * folded by {@link TextFold}, text between parentheses left out (unless asked), split on everything that is
 * not a letter or a digit, and each word without its plural {@code s} or {@code x}
 * ({@code "Pommes de terre (nouvelles)"} → {@code [pomme, de, terre]}).
 * Both sides of a comparison go through it, so a plural on either side still matches.
 * When the words in brackets of an ingredient name are kept, a bracket that is a note ({@code note-words.csv}, or a
 * quantity with its unit) is left out, and so is every bracket of a name with no word outside them (nutrition/T04).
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
    /** A quantity in a bracket ({@code "200"}), or a quantity glued to its unit ({@code "200g"}: the unit in group 1). */
    private static final Pattern NUMBER = Pattern.compile("\\p{N}+");
    private static final Pattern NUMBER_AND_UNIT = Pattern.compile("\\p{N}+(\\p{L}+)");
    /** The notes of {@code note-words.csv}, as words ({@code "au goût"} → {@code [au, gout]}). */
    private static final List<List<String>> NOTES = NutritionFiles.readNoteWords().stream()
            .map(NameWords::of).filter(words -> !words.isEmpty()).toList();
    /** The units of {@code units.csv} by {@link #unitKey}, and the most words one of them has. */
    private static final Set<String> UNITS = NutritionFiles.readUnits().stream()
            .map(unit -> unitKey(unit.unit())).collect(Collectors.toUnmodifiableSet());
    private static final int UNIT_WORDS_MAX = UNITS.stream().mapToInt(key -> key.split(SPACE).length).max().orElse(0);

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

    /**
     * As {@link #ofIngredient(String)}; with {@code keepBrackets} the words in brackets are kept as words, except the
     * notes ({@link #withoutNotes}).
     */
    static List<String> ofIngredient(String name, boolean keepBrackets) {
        String kept = keepBrackets ? withoutNotes(name) : name;
        return singular(withoutArticles(split(TextFold.fold(kept), keepBrackets)));
    }

    /**
     * The name without the brackets that are notes, not variants: a bracket holding a word of {@code note-words.csv}
     * ({@code "(pour le moule)"}, {@code "(facultatif)"}) or a quantity followed by a unit of {@code units.csv}
     * ({@code "(200 g)"}, {@code "(1 c. à soupe)"}); {@code "(T45)"} stays. A name with no word outside its brackets
     * ({@code "(facultatif)"}, {@code "(T45)"}, {@code "()"}) has none left: it is an empty name.
     */
    static String withoutNotes(String name) {
        if (split(name, false).isEmpty()) {
            return "";
        }
        return PARENTHESES.matcher(name).replaceAll(bracket -> isNote(bracket.group())
                ? SPACE : Matcher.quoteReplacement(bracket.group()));
    }

    /**
     * The default-food key with its accents: lower case, ligatures spelled out, articles at the head dropped,
     * no plural taken off ({@code "Pâtes"} → {@code "pâtes"}, {@code "du pâté"} → {@code "pâté"}). It tells apart
     * the names the folded key mixes up ({@code pâte}, {@code pâtes}, {@code pâté} all fold to {@code pate}).
     */
    static String accentKey(String name, boolean keepBrackets) {
        String lower = (keepBrackets ? withoutNotes(name) : name).toLowerCase(Locale.ROOT).replace("œ", "oe").replace("æ", "ae");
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

    private static boolean isNote(String bracket) {
        List<String> words = singular(split(TextFold.fold(bracket), true));
        if (NOTES.stream().anyMatch(note -> Collections.indexOfSubList(words, note) >= 0)) {
            return true;
        }
        for (int i = 0; i < words.size(); i++) {
            Matcher glued = NUMBER_AND_UNIT.matcher(words.get(i));
            if (glued.matches() && UNITS.contains(glued.group(1))) {
                return true;
            }
            if (NUMBER.matcher(words.get(i)).matches() && unitFollows(words, i + 1)) {
                return true;
            }
        }
        return false;
    }

    /** Whether the words from {@code from} start with a unit ({@code [c, a, soupe]} for {@code "c. à soupe"}). */
    private static boolean unitFollows(List<String> words, int from) {
        for (int length = 1; length <= UNIT_WORDS_MAX && from + length <= words.size(); length++) {
            if (UNITS.contains(key(words.subList(from, from + length)))) {
                return true;
            }
        }
        return false;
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
