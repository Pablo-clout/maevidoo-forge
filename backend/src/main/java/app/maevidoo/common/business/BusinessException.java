package app.maevidoo.common.business;

/**
 * Expected failure of a use case, carrying its stable {@link ErrorCode}. It knows nothing of HTTP:
 * the web layer turns it into an error response. A zone extends it for its own failures
 * (for example "recipe not found").
 */
public class BusinessException extends RuntimeException {

    private final transient ErrorCode errorCode;

    protected BusinessException(ErrorCode errorCode) {
        super(errorCode.code());
        this.errorCode = errorCode;
    }

    public ErrorCode errorCode() {
        return errorCode;
    }
}
