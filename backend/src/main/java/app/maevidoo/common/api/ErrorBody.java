package app.maevidoo.common.api;

import com.fasterxml.jackson.annotation.JsonInclude;
import java.util.List;

/**
 * Body of every error response (RFC 9457, {@code application/problem+json}),
 * with the stable {@code code} clients read and, for a 400 on input, one error per faulty field.
 */
@JsonInclude(JsonInclude.Include.NON_NULL)
public record ErrorBody(String type, String title, int status, String detail, String code, List<Field> errors) {

    /** An error on one input field: {@code field} = path in the JSON sent ({@code ingredients[2].name}). */
    public record Field(String field, String code, String message) {
    }
}
