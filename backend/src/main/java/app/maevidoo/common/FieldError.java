package app.maevidoo.common;

import java.util.List;

/**
 * A field error found by a validation: the field path, its code and the key of
 * {@code messages.properties} of the message (with its arguments). The text is resolved when answering.
 */
public record FieldError(String field, FieldCode code, String keyMessage, List<Object> arguments) {

    public FieldError {
        arguments = List.copyOf(arguments);
    }

    /** Shortcut: field error with the message arguments, in the order of {@code {0}}, {@code {1}}… */
    public static FieldError of(String field, FieldCode code, String keyMessage, Object... arguments) {
        return new FieldError(field, code, keyMessage, List.of(arguments));
    }
}
