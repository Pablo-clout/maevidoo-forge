package app.maevidoo.common.business;

/**
 * The {@code version} sent is no longer the one in the database (optimistic lock): {@code stale_version},
 * nothing is changed. Thrown when an edit carries a stale version.
 */
public class StaleVersionException extends BusinessException {

    public StaleVersionException() {
        super(CommonErrorCode.STALE_VERSION);
    }
}
