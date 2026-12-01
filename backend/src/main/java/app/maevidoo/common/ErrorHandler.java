package app.maevidoo.common;

import java.util.List;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.context.MessageSource;
import org.springframework.context.i18n.LocaleContextHolder;
import org.springframework.dao.OptimisticLockingFailureException;
import org.springframework.http.HttpStatus;
import org.springframework.http.HttpStatusCode;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.http.converter.HttpMessageNotReadableException;
import org.springframework.web.ErrorResponse;
import org.springframework.web.bind.annotation.ExceptionHandler;
import org.springframework.web.bind.annotation.RestControllerAdvice;
import tools.jackson.core.JacksonException;
import tools.jackson.core.exc.InputCoercionException;
import tools.jackson.core.exc.StreamReadException;

/**
 * Turns every failure into an {@link ErrorBody} response: never a stack trace nor a class name,
 * texts read from {@code messages.properties} by their key.
 */
@RestControllerAdvice
class ErrorHandler {

    private static final Logger LOG = LoggerFactory.getLogger(ErrorHandler.class);
    private static final String TYPE = "about:blank";

    private final MessageSource messages;

    ErrorHandler(MessageSource messages) {
        this.messages = messages;
    }

    @ExceptionHandler(ErrorApiException.class)
    ResponseEntity<ErrorBody> errorApi(ErrorApiException ex) {
        List<FieldError> fields = ex instanceof InvalidInputException input ? input.errors() : null;
        return reponse(ex.status(), ex.code(), ex.keyTitle(), ex.keyDetail(), fields);
    }

    /** Two edits with the same version: the second one fails when writing (version column). */
    @ExceptionHandler(OptimisticLockingFailureException.class)
    ResponseEntity<ErrorBody> versionStale(OptimisticLockingFailureException ex) {
        return errorApi(new StaleVersionException());
    }

    /**
     * Unreadable body. A value of the wrong type ({@code "servings": 2.5}) becomes a
     * {@code format} error on this field; broken or missing JSON, {@code unreadable_request}.
     */
    @ExceptionHandler(HttpMessageNotReadableException.class)
    ResponseEntity<ErrorBody> unreadable(HttpMessageNotReadableException ex) {
        String field = fieldFautif(ex.getCause());
        if (field != null) {
            return reponse(HttpStatus.BAD_REQUEST, "invalid_input", "error.invalid_input.title",
                    "error.invalid_input.detail",
                    List.of(FieldError.of(field, FieldCode.FORMAT, "error.field.format")));
        }
        return reponse(HttpStatus.BAD_REQUEST, "unreadable_request", "error.unreadable_request.title",
                "error.unreadable_request.detail", null);
    }

    @ExceptionHandler(Exception.class)
    ResponseEntity<ErrorBody> unexpected(Exception ex) {
        // Errors of the web framework (unknown route, refused method or content type): their 4xx status is kept.
        if (ex instanceof ErrorResponse cadre && cadre.getStatusCode().is4xxClientError()) {
            return reponse(cadre.getStatusCode(), "unreadable_request", "error.unreadable_request.title",
                    "error.unreadable_request.detail", null);
        }
        LOG.error("Unexpected error", ex);
        return reponse(HttpStatus.INTERNAL_SERVER_ERROR, "internal_error", "error.internal_error.title",
                "error.internal_error.detail", null);
    }

    /** JSON path of the value of the wrong type ({@code ingredients[2].quantity}), or null when the JSON is broken. */
    private static String fieldFautif(Throwable cause) {
        if (!(cause instanceof JacksonException jackson) || jackson.getPath().isEmpty()) {
            return null;
        }
        if (cause instanceof StreamReadException && !(cause instanceof InputCoercionException)) {
            return null;
        }
        StringBuilder path = new StringBuilder();
        for (JacksonException.Reference ref : jackson.getPath()) {
            if (ref.getPropertyName() != null) {
                if (!path.isEmpty()) {
                    path.append('.');
                }
                path.append(ref.getPropertyName());
            } else if (ref.getIndex() >= 0) {
                path.append('[').append(ref.getIndex()).append(']');
            }
        }
        return path.isEmpty() ? null : path.toString();
    }

    private ResponseEntity<ErrorBody> reponse(HttpStatusCode status, String code, String keyTitle, String keyDetail,
            List<FieldError> fields) {
        List<ErrorBody.Field> errors = fields == null ? null : fields.stream()
                .map(c -> new ErrorBody.Field(c.field(), c.code().value(), text(c.keyMessage(), c.arguments().toArray())))
                .toList();
        ErrorBody body = new ErrorBody(TYPE, text(keyTitle), status.value(), text(keyDetail), code, errors);
        return ResponseEntity.status(status).contentType(MediaType.APPLICATION_PROBLEM_JSON).body(body);
    }

    private String text(String key, Object... arguments) {
        return messages.getMessage(key, arguments, LocaleContextHolder.getLocale());
    }
}
