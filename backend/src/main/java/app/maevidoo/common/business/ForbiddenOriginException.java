package app.maevidoo.common.business;

/**
 * A write (POST, PUT, PATCH, DELETE) sent by a page of another site: its {@code Origin} is not the one of
 * the app. {@code forbidden_origin}, nothing is changed.
 */
public class ForbiddenOriginException extends BusinessException {

    public ForbiddenOriginException() {
        super(CommonErrorCode.FORBIDDEN_ORIGIN);
    }
}
