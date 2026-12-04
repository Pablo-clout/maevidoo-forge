package app.maevidoo.recipes.api;

/** The bytes of one size of a photo and the format they are in (the thumbnail is always a JPEG). */
public record PhotoContent(PhotoFormat format, byte[] bytes) {
}
