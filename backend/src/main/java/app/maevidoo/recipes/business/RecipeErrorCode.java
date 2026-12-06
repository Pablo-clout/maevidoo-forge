package app.maevidoo.recipes.business;

import app.maevidoo.common.business.ErrorCode;
import app.maevidoo.common.business.ErrorKind;

/** Error codes of the recipes zone. */
public enum RecipeErrorCode implements ErrorCode {
    RECIPE_NOT_FOUND("recipe_not_found", ErrorKind.NOT_FOUND,
            "error.recipe_not_found.title", "error.recipe_not_found.detail"),
    PHOTO_NOT_FOUND("photo_not_found", ErrorKind.NOT_FOUND,
            "error.photo_not_found.title", "error.photo_not_found.detail"),
    /** A photo was read, but neither a title, an ingredient nor a step was found on it. */
    NO_RECIPE_FOUND("no_recipe_found", ErrorKind.UNPROCESSABLE,
            "error.no_recipe_found.title", "error.no_recipe_found.detail"),
    /** The reading service failed, refused the photo, answered something unreadable or was too slow. */
    READING_FAILED("reading_failed", ErrorKind.UPSTREAM_FAILED,
            "error.reading_failed.title", "error.reading_failed.detail"),
    /** Reading photos is off on this server: no API key configured. */
    READING_UNAVAILABLE("reading_unavailable", ErrorKind.UNAVAILABLE,
            "error.reading_unavailable.title", "error.reading_unavailable.detail");

    private final String code;
    private final ErrorKind kind;
    private final String titleKey;
    private final String detailKey;

    RecipeErrorCode(String code, ErrorKind kind, String titleKey, String detailKey) {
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
