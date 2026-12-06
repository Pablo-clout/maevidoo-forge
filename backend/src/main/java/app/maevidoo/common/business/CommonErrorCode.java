package app.maevidoo.common.business;

/** Error codes shared by every zone. */
public enum CommonErrorCode implements ErrorCode {
    INVALID_INPUT("invalid_input", ErrorKind.INVALID,
            "error.invalid_input.title", "error.invalid_input.detail"),
    UNREADABLE_REQUEST("unreadable_request", ErrorKind.UNREADABLE,
            "error.unreadable_request.title", "error.unreadable_request.detail"),
    /** A write sent by a page of another site (its {@code Origin} is not the app's). */
    FORBIDDEN_ORIGIN("forbidden_origin", ErrorKind.FORBIDDEN,
            "error.forbidden_origin.title", "error.forbidden_origin.detail"),
    STALE_VERSION("stale_version", ErrorKind.CONFLICT,
            "error.stale_version.title", "error.stale_version.detail"),
    INTERNAL_ERROR("internal_error", ErrorKind.UNEXPECTED,
            "error.internal_error.title", "error.internal_error.detail");

    private final String code;
    private final ErrorKind kind;
    private final String titleKey;
    private final String detailKey;

    CommonErrorCode(String code, ErrorKind kind, String titleKey, String detailKey) {
        this.code = code;
        this.kind = kind;
        this.titleKey = titleKey;
        this.detailKey = detailKey;
    }

    @Override
    public String code() {
        return code;
    }

    @Override
    public ErrorKind kind() {
        return kind;
    }

    @Override
    public String titleKey() {
        return titleKey;
    }

    @Override
    public String detailKey() {
        return detailKey;
    }
}
