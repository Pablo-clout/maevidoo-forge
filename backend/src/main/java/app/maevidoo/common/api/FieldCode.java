package app.maevidoo.common.api;

/** Stable codes of a field error, read by clients (HTTP contract). */
public enum FieldCode {
    REQUIRED("required"),
    TOO_LONG("too_long"),
    OUT_OF_RANGE("out_of_range"),
    TOO_MANY_DECIMALS("too_many_decimals"),
    LIST_EMPTY("list_empty"),
    LIST_TOO_LONG("list_too_long"),
    FORMAT("format"),
    CONFLICT("conflict");

    private final String value;

    FieldCode(String value) {
        this.value = value;
    }

    /** The value written in the JSON ({@code required}, {@code too_long}…). */
    public String value() {
        return value;
    }
}
