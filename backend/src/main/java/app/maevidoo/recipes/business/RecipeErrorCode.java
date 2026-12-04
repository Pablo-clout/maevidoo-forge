package app.maevidoo.recipes.business;

import app.maevidoo.common.business.ErrorCode;
import app.maevidoo.common.business.ErrorKind;

/** Error codes of the recipes zone. */
public enum RecipeErrorCode implements ErrorCode {
    RECIPE_NOT_FOUND("recipe_not_found", ErrorKind.NOT_FOUND,
            "error.recipe_not_found.title", "error.recipe_not_found.detail"),
    PHOTO_NOT_FOUND("photo_not_found", ErrorKind.NOT_FOUND,
            "error.photo_not_found.title", "error.photo_not_found.detail");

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
