package app.maevidoo.common.business;

import java.util.regex.Pattern;

/**
 * How a text sent by the front end is cleaned before it is checked or stored, the same in every zone:
 * {@link #trim} strips the spaces around as the front end does when it counts lengths, {@link #clean}
 * also reduces the inner spaces to one.
 */
public final class InputText {

    private static final Pattern INNER_SPACES = Pattern.compile("[\\s\\p{Zs}]+");
    private static final String ONE_SPACE = " ";

    private InputText() {
    }

    /**
     * Strips the spaces around, like {@code String.prototype.trim()} in JavaScript (the front counts
     * the lengths that way): Unicode spaces, tabs, line ends, U+FEFF. Null stays null.
     */
    public static String trim(String text) {
        if (text == null) {
            return null;
        }
        int start = 0;
        int end = text.length();
        while (start < end && isBlank(text.charAt(start))) {
            start++;
        }
        while (end > start && isBlank(text.charAt(end - 1))) {
            end--;
        }
        return text.substring(start, end);
    }

    /** {@link #trim} then every run of inner spaces reduced to one ({@code "  Été   rapide "} → {@code "Été rapide"}). */
    public static String clean(String text) {
        String trimmed = trim(text);
        return trimmed == null ? null : INNER_SPACES.matcher(trimmed).replaceAll(ONE_SPACE);
    }

    /**
     * Whether a text holds only characters a person can type and read back: no control character other than
     * tab, carriage return and line feed, and no lone half of a surrogate pair. A name with one ({@code "sel\u0007"})
     * is refused rather than stored, so that whatever reads it later (the nutrition zone) never chokes on it.
     */
    public static boolean isText(String text) {
        for (int i = 0; i < text.length(); i++) {
            char c = text.charAt(i);
            if (Character.isHighSurrogate(c) && i + 1 < text.length() && Character.isLowSurrogate(text.charAt(i + 1))) {
                i++;
            } else if (isRefused(c)) {
                return false;
            }
        }
        return true;
    }

    /**
     * The text without the characters {@link #isText} refuses (control characters other than tab, carriage
     * return and line feed, lone surrogate halves). Null stays null.
     */
    public static String withoutControls(String text) {
        if (text == null || isText(text)) {
            return text;
        }
        StringBuilder kept = new StringBuilder(text.length());
        for (int i = 0; i < text.length(); i++) {
            char c = text.charAt(i);
            if (Character.isHighSurrogate(c) && i + 1 < text.length() && Character.isLowSurrogate(text.charAt(i + 1))) {
                kept.append(c).append(text.charAt(++i));
            } else if (!isRefused(c)) {
                kept.append(c);
            }
        }
        return kept.toString();
    }

    /** A lone surrogate half, or a control character other than tab, carriage return and line feed. */
    private static boolean isRefused(char c) {
        return Character.isSurrogate(c)
                || (Character.getType(c) == Character.CONTROL && c != '\t' && c != '\r' && c != '\n');
    }

    private static boolean isBlank(char c) {
        return c == '\t' || c == '\n' || c == '\u000B' || c == '\f' || c == '\r' || c == '﻿'
                || c == ' ' || c == ' ' || Character.getType(c) == Character.SPACE_SEPARATOR;
    }
}
