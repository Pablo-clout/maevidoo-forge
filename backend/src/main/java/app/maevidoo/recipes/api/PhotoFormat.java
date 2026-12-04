package app.maevidoo.recipes.api;

/** The image formats a photo can be stored in, with the media type it is served with. */
public enum PhotoFormat {
    JPEG("image/jpeg"),
    PNG("image/png");

    private final String mediaType;

    PhotoFormat(String mediaType) {
        this.mediaType = mediaType;
    }

    /** The {@code Content-Type} of the bytes ({@code image/jpeg}). */
    public String mediaType() {
        return mediaType;
    }
}
