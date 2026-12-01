package app.maevidoo.common;

import org.springframework.http.HttpStatus;

/**
 * Expected failure of a use case, returned as is to the client by {@link ErrorHandler}:
 * HTTP status, stable {@code code}, and the keys of {@code messages.properties} for the title and the detail.
 * A zone extends it for its own failures (for example "recipe not found").
 */
public class ErrorApiException extends RuntimeException {

    private final HttpStatus status;
    private final String code;
    private final String keyTitle;
    private final String keyDetail;

    protected ErrorApiException(HttpStatus status, String code, String keyTitle, String keyDetail) {
        super(code);
        this.status = status;
        this.code = code;
        this.keyTitle = keyTitle;
        this.keyDetail = keyDetail;
    }

    public HttpStatus status() {
        return status;
    }

    public String code() {
        return code;
    }

    public String keyTitle() {
        return keyTitle;
    }

    public String keyDetail() {
        return keyDetail;
    }
}
