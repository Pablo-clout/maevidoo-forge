package app.maevidoo.common.business;

/**
 * A stable error code of the HTTP contract, with its kind and the {@code messages.properties} keys
 * of its title and detail. Implemented by one enum per zone (and {@link CommonErrorCode} for the shared ones).
 */
public interface ErrorCode {

    /** The value written in the JSON ({@code recipe_not_found}, {@code stale_version}…). */
    String code();

    ErrorKind kind();

    String titleKey();

    String detailKey();
}
