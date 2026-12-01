package app.maevidoo.common;

import org.springframework.http.HttpStatus;

/**
 * The {@code version} sent is no longer the one in the database (optimistic lock): 409 {@code stale_version},
 * nothing is changed. Thrown when an edit carries a stale version.
 */
public class StaleVersionException extends ErrorApiException {

    public StaleVersionException() {
        super(HttpStatus.CONFLICT, "stale_version", "error.stale_version.title", "error.stale_version.detail");
    }
}
