package app.maevidoo.nutrition.business;

import app.maevidoo.common.data.TextFold;
import app.maevidoo.nutrition.data.NutritionFiles;
import java.util.Arrays;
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
 * When the words in brackets of an ingredient name are kept, the parts of a bracket that are notes (a part starting
 * with a word of {@code note-words.csv}, or a quantity with its unit) are left out, and so is every bracket of a name
 * with no word outside them (nutrition/T04). The note words and the units come from {@link NutritionFiles}, which
 * reads each file once for the run.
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
    /** The parts of a bracket: split on a comma, except one between two digits ({@code "1,5 l"} is one part). */
    private static final Pattern PARTS = Pattern.compile("(?<!\\p{N}),|,(?!\\p{N})");
    /** A quantity in a bracket ({@code "200"}), or a quantity glued to its unit ({@code "200g"}: the unit in group 1). */
    private static final Pattern NUMBER = Pattern.compile("\\p{N}+");
    private static final Pattern NUMBER_AND_UNIT = Pattern.compile("\\p{N}+(\\p{L}+)");
    /** The notes of {@code note-words.csv}, as words ({@code "au goût"} → {@code [au, gout]}). */
    private static final List<List<String>> NOTES = NutritionFiles.noteWords().stream()
            .map(NameWords::of).filter(words -> !words.isEmpty()).toList();
    /** The units of {@code units.csv} by {@link #unitKey}. */
    private static final Set<String> UNITS = NutritionFiles.sharedUnits().stream()
            .map(unit -> unitKey(unit.unit())).collect(Collectors.toUnmodifiableSet());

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
     * The name without the notes in its brackets. A bracket is split into parts on its commas; a part is a note when it
     * starts with a word of {@code note-words.csv} ({@code "pour le moule"}, {@code "facultatif"},
     * {@code "environ 200 g"}) or is a quantity followed by a unit of {@code units.csv} ({@code "200 g"},
     * {@code "1 c. à soupe"}). Any other part stays: {@code "sucre (glace, pour décorer)"} keeps {@code "glace"},
     * {@code "farine (T45 de préférence)"} and {@code "chocolat (noir pour pâtisserie)"} stay whole. A name with no word
     * outside its brackets ({@code "(facultatif)"}, {@code "(T45)"}, {@code "()"}) has none left: it is an empty name.
     */
    static String withoutNotes(String name) {
        if (split(name, false).isEmpty()) {
            return "";
        }
        return PARENTHESES.matcher(name).replaceAll(bracket -> Matcher.quoteReplacement(withoutNoteParts(bracket.group())));
    }

    /** A bracket (with its brackets) without its note parts; a space when nothing is left. */
    private static String withoutNoteParts(String bracket) {
        String inner = bracket.substring(1, bracket.endsWith(")") ? bracket.length() - 1 : bracket.length());
        List<String> kept = Arrays.stream(PARTS.split(inner)).filter(part -> !isNote(part)).toList();
        return kept.isEmpty() ? SPACE : SPACE + "(" + String.join(",", kept) + ")" + SPACE;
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

    /** Whether a part of a bracket is a note: it starts with a note word, or it is a quantity with its unit. */
    private static boolean isNote(String part) {
        List<String> words = singular(split(TextFold.fold(part), true));
        if (NOTES.stream().anyMatch(note -> words.size() >= note.size() && words.subList(0, note.size()).equals(note))) {
            return true;
        }
        int unitAt = 0;
        while (unitAt < words.size() && NUMBER.matcher(words.get(unitAt)).matches()) {
            unitAt++;
        }
        if (unitAt == words.size() - 1) {
            Matcher glued = NUMBER_AND_UNIT.matcher(words.get(unitAt));
            if (glued.matches() && UNITS.contains(glued.group(1))) {
                return true;
            }
        }
        return unitAt > 0 && isUnit(words.subList(unitAt, words.size()));
    }

    /** Whether these words are a unit of {@code units.csv} ({@code [c, a, soupe]} for {@code "c. à soupe"}). */
    private static boolean isUnit(List<String> words) {
        return !words.isEmpty() && UNITS.contains(key(words));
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
