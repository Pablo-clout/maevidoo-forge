package app.maevidoo.common.business;

import java.util.List;

/** Input refused: {@code invalid_input} with one error per faulty field. Nothing was written. */
public class InvalidInputException extends BusinessException {

    private final transient List<FieldError> errors;

    public InvalidInputException(List<FieldError> errors) {
        super(CommonErrorCode.INVALID_INPUT);
        this.errors = List.copyOf(errors);
    }

    public List<FieldError> errors() {
        return errors;
    }
}
