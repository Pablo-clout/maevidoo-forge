package app.maevidoo.common.service;

import app.maevidoo.common.api.ErrorBody;
import app.maevidoo.common.api.FieldCode;
import app.maevidoo.common.api.Upload;
import app.maevidoo.common.business.BusinessException;
import app.maevidoo.common.business.CommonErrorCode;
import app.maevidoo.common.business.ErrorCode;
import app.maevidoo.common.business.ErrorKind;
import app.maevidoo.common.business.FieldError;
import app.maevidoo.common.business.InvalidInputException;
import app.maevidoo.common.business.StaleVersionException;
import java.util.List;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.boot.servlet.autoconfigure.MultipartProperties;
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
import org.springframework.web.method.annotation.MethodArgumentTypeMismatchException;
import org.springframework.web.multipart.MaxUploadSizeExceededException;
import org.springframework.web.multipart.MultipartException;
import tools.jackson.core.JacksonException;
import tools.jackson.core.exc.InputCoercionException;
import tools.jackson.core.exc.StreamReadException;

/**
 * Turns every failure into an {@link ErrorBody} response: never a stack trace nor a class name,
 * texts read from {@code messages.properties} by their key. The only place that knows HTTP statuses.
 */
@RestControllerAdvice
class ErrorHandler {

    private static final Logger LOG = LoggerFactory.getLogger(ErrorHandler.class);
    private static final String TYPE = "about:blank";
    private static final String FORMAT_MESSAGE_KEY = "error.field.format";
    private static final String UPLOAD_TOO_LONG_MESSAGE_KEY = "error.upload.file.too_long";

    private final MessageSource messages;
    private final MultipartProperties multipart;

    ErrorHandler(MessageSource messages, MultipartProperties multipart) {
        this.messages = messages;
        this.multipart = multipart;
    }

    @ExceptionHandler(BusinessException.class)
    ResponseEntity<ErrorBody> business(BusinessException ex) {
        List<FieldError> fields = ex instanceof InvalidInputException input ? input.errors() : null;
        ErrorCode code = ex.errorCode();
        return response(status(code.kind()), code, fields);
    }

    /** A write sent by a page of another site ({@link OriginCheck}): 403 {@code forbidden_origin}. */
    @ExceptionHandler(ForbiddenOriginException.class)
    ResponseEntity<ErrorBody> forbiddenOrigin(ForbiddenOriginException ex) {
        return response(HttpStatus.FORBIDDEN, ForbiddenOriginException.CODE, ForbiddenOriginException.TITLE_KEY,
                ForbiddenOriginException.DETAIL_KEY, null);
    }

    /** Two edits with the same version: the second one fails when writing (version column). */
    @ExceptionHandler(OptimisticLockingFailureException.class)
    ResponseEntity<ErrorBody> staleVersion(OptimisticLockingFailureException ex) {
        return business(new StaleVersionException());
    }

    /**
     * Unreadable body. A value of the wrong type ({@code "servings": 2.5}) becomes a
     * {@code format} error on this field; broken or missing JSON, {@code unreadable_request}.
     */
    @ExceptionHandler(HttpMessageNotReadableException.class)
    ResponseEntity<ErrorBody> unreadable(HttpMessageNotReadableException ex) {
        String field = faultyField(ex.getCause());
        if (field != null) {
            return response(HttpStatus.BAD_REQUEST, CommonErrorCode.INVALID_INPUT,
                    List.of(FieldError.of(field, FieldCode.FORMAT, FORMAT_MESSAGE_KEY)));
        }
        return response(HttpStatus.BAD_REQUEST, CommonErrorCode.UNREADABLE_REQUEST, null);
    }

    /** A query parameter that is not of its type ({@code ?page=abc}): a {@code format} error on this parameter. */
    @ExceptionHandler(MethodArgumentTypeMismatchException.class)
    ResponseEntity<ErrorBody> parameterFormat(MethodArgumentTypeMismatchException ex) {
        return response(HttpStatus.BAD_REQUEST, CommonErrorCode.INVALID_INPUT,
                List.of(FieldError.of(ex.getName(), FieldCode.FORMAT, FORMAT_MESSAGE_KEY)));
    }

    /**
     * An upload over the multipart limits ({@code spring.servlet.multipart.*}), refused by the server before any
     * controller runs: a {@code too_long} error on the file part, never a 413 nor a 500. Same text as when a zone
     * refuses the file ({@code error.upload.file.too_long}), quoting the limit in megabytes.
     */
    @ExceptionHandler(MaxUploadSizeExceededException.class)
    ResponseEntity<ErrorBody> uploadTooLong(MaxUploadSizeExceededException ex) {
        return response(HttpStatus.BAD_REQUEST, CommonErrorCode.INVALID_INPUT,
                List.of(FieldError.of(Upload.FILE_PART, FieldCode.TOO_LONG, UPLOAD_TOO_LONG_MESSAGE_KEY,
                        multipart.getMaxFileSize().toMegabytes())));
    }

    /** A multipart body that cannot be read (broken boundaries, cut off): {@code unreadable_request}. */
    @ExceptionHandler(MultipartException.class)
    ResponseEntity<ErrorBody> unreadableMultipart(MultipartException ex) {
        return response(HttpStatus.BAD_REQUEST, CommonErrorCode.UNREADABLE_REQUEST, null);
    }

    @ExceptionHandler(Exception.class)
    ResponseEntity<ErrorBody> unexpected(Exception ex) {
        // Errors of the web framework (unknown route, refused method or content type): their 4xx status is kept.
        if (ex instanceof ErrorResponse framework && framework.getStatusCode().is4xxClientError()) {
            return response(framework.getStatusCode(), CommonErrorCode.UNREADABLE_REQUEST, null);
        }
        LOG.error("Unexpected error", ex);
        return response(HttpStatus.INTERNAL_SERVER_ERROR, CommonErrorCode.INTERNAL_ERROR, null);
    }

    private static HttpStatus status(ErrorKind kind) {
        return switch (kind) {
            case INVALID, UNREADABLE -> HttpStatus.BAD_REQUEST;
            case NOT_FOUND -> HttpStatus.NOT_FOUND;
            case CONFLICT -> HttpStatus.CONFLICT;
            case UNPROCESSABLE -> HttpStatus.UNPROCESSABLE_CONTENT;
            case UPSTREAM_FAILED -> HttpStatus.BAD_GATEWAY;
            case UNAVAILABLE -> HttpStatus.SERVICE_UNAVAILABLE;
            case UNEXPECTED -> HttpStatus.INTERNAL_SERVER_ERROR;
        };
    }

    /** JSON path of the value of the wrong type ({@code ingredients[2].quantity}), or null when the JSON is broken. */
    private static String faultyField(Throwable cause) {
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

    private ResponseEntity<ErrorBody> response(HttpStatusCode status, ErrorCode code, List<FieldError> fields) {
        return response(status, code.code(), code.titleKey(), code.detailKey(), fields);
    }

    private ResponseEntity<ErrorBody> response(HttpStatusCode status, String code, String titleKey, String detailKey,
                                               List<FieldError> fields) {
        List<ErrorBody.Field> errors = fields == null ? null : fields.stream()
                .map(f -> new ErrorBody.Field(f.field(), f.code().value(), text(f.messageKey(), f.arguments().toArray())))
                .toList();
        ErrorBody body = new ErrorBody(TYPE, text(titleKey), status.value(), text(detailKey), code, errors);
        return ResponseEntity.status(status).contentType(MediaType.APPLICATION_PROBLEM_JSON).body(body);
    }

    private String text(String key, Object... arguments) {
        return messages.getMessage(key, arguments, LocaleContextHolder.getLocale());
    }
}
