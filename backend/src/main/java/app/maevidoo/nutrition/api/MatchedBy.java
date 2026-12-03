package app.maevidoo.nutrition.api;

import com.fasterxml.jackson.annotation.JsonValue;

/** How the food counted for an ingredient was found (HTTP contract). */
public enum MatchedBy {
    /** By the name: the default foods, then the food names. */
    AUTOMATIC("automatic"),
    /** The cook's choice for this ingredient name. */
    CHOSEN("chosen"),
    /** No food found. */
    NONE("none");

    private final String code;

    MatchedBy(String code) {
        this.code = code;
    }

    @JsonValue
    public String code() {
        return code;
    }
}
