package app.maevidoo.common.business;

/**
 * What kind of failure an {@link ErrorCode} is, independent of any transport.
 * The web layer turns it into an HTTP status.
 */
public enum ErrorKind {
    /** The input breaks a rule; nothing was written. */
    INVALID,
    /** The request could not be read at all. */
    UNREADABLE,
    /** The resource does not exist. */
    NOT_FOUND,
    /** The resource changed since it was read. */
    CONFLICT,
    /** A failure nobody expected. */
    UNEXPECTED
}
