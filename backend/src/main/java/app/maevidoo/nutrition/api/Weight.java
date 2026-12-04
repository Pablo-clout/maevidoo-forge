package app.maevidoo.nutrition.api;

import com.fasterxml.jackson.annotation.JsonValue;

/** How the weight of an ingredient line is known (HTTP contract). */
public enum Weight {
    /** A mass: {@code g}, {@code kg}, {@code mg}. */
    EXACT("exact"),
    /** A volume, a household measure or a typical piece weight. */
    ESTIMATED("estimated"),
    /** No weight: the line is not counted. */
    UNKNOWN("unknown");

    private final String code;

    Weight(String code) {
        this.code = code;
    }

    /** The value written in the JSON and in {@code units.csv}. */
    @JsonValue
    public String code() {
        return code;
    }
}
