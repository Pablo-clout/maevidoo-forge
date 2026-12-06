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
    /** The request is refused whatever its content (a write sent by a page of another site). */
    FORBIDDEN,
    /** The resource does not exist. */
    NOT_FOUND,
    /** The resource changed since it was read. */
    CONFLICT,
    /** The input was read, but nothing usable came out of it (a photo where no recipe was found). */
    UNPROCESSABLE,
    /** A service the API depends on (outside this application) failed, refused or was too slow. */
    UPSTREAM_FAILED,
    /** A feature is off on this server (not configured); the rest of the API works. */
    UNAVAILABLE,
    /** A failure nobody expected. */
    UNEXPECTED
}
