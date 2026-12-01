package app.maevidoo.common;

import java.util.List;
import org.springframework.http.HttpStatus;

/** Input refused: 400 {@code invalid_input} with one error per faulty field. Nothing was written. */
public class InvalidInputException extends ErrorApiException {

    private final transient List<FieldError> errors;

    public InvalidInputException(List<FieldError> errors) {
        super(HttpStatus.BAD_REQUEST, "invalid_input", "error.invalid_input.title", "error.invalid_input.detail");
        this.errors = List.copyOf(errors);
    }

    public List<FieldError> errors() {
        return errors;
    }
}
