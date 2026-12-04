package app.maevidoo.recipes.api;

import java.util.Arrays;
import java.util.Optional;

/** Which bytes of a photo are asked for ({@code ?size=}): the image as sent, or the server's thumbnail. */
public enum PhotoSize {
    FULL("full"),
    THUMBNAIL("thumbnail");

    /** Name of the query parameter, also the {@code field} of its error. */
    public static final String PARAMETER = "size";

    private final String code;

    PhotoSize(String code) {
        this.code = code;
    }

    public String code() {
        return code;
    }

    /** The size of this exact code ({@code full}, {@code thumbnail}); empty for any other value. */
    public static Optional<PhotoSize> fromCode(String code) {
        return Arrays.stream(values()).filter(s -> s.code.equals(code)).findFirst();
    }
}
