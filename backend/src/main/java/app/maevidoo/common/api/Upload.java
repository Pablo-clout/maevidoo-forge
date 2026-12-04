package app.maevidoo.common.api;

/** Conventions of the uploads of the API (HTTP contract): the file travels in one multipart part. */
public final class Upload {

    /** Name of the multipart part that holds the file, also the {@code field} of its errors. */
    public static final String FILE_PART = "file";

    private Upload() {
    }
}
