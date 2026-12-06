package app.maevidoo.recipes.api;

import java.util.Arrays;
import java.util.Optional;

/**
 * Who reads a photo of a recipe ({@code POST /api/recipes/readings?reader=}): Ollama, a vision model served on
 * the cook's own computer (the default), or Claude (Anthropic API), only when the cook asked for it.
 */
public enum ReaderChoice {
    OLLAMA("ollama"),
    CLAUDE("claude");

    /** Name of the query parameter, also the {@code field} of its error. */
    public static final String PARAMETER = "reader";
    /** The reader of a request that names none. */
    public static final ReaderChoice DEFAULT = OLLAMA;

    private final String code;

    ReaderChoice(String code) {
        this.code = code;
    }

    public String code() {
        return code;
    }

    /** The reader of this exact code ({@code ollama}, {@code claude}); empty for any other value. */
    public static Optional<ReaderChoice> fromCode(String code) {
        return Arrays.stream(values()).filter(r -> r.code.equals(code)).findFirst();
    }
}
