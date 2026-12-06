package app.maevidoo.common.service;

/**
 * A write (POST, PUT, PATCH, DELETE) sent by a page of another site: its {@code Origin} is not the one of
 * the app ({@link OriginCheck}). A web concern, not a business one: {@link ErrorHandler} answers it
 * 403 {@code forbidden_origin}, nothing is changed.
 */
class ForbiddenOriginException extends RuntimeException {

    /** The {@code code} of the answer, and the {@code messages.properties} keys of its title and detail. */
    static final String CODE = "forbidden_origin";
    static final String TITLE_KEY = "error.forbidden_origin.title";
    static final String DETAIL_KEY = "error.forbidden_origin.detail";

    ForbiddenOriginException() {
        super(CODE);
    }
}
