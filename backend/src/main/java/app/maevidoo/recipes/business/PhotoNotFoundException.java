package app.maevidoo.recipes.business;

import app.maevidoo.common.business.BusinessException;

/** No photo with this id in this recipe (unknown, deleted, another recipe's or non-numeric): {@code photo_not_found}. */
public class PhotoNotFoundException extends BusinessException {

    public PhotoNotFoundException() {
        super(RecipeErrorCode.PHOTO_NOT_FOUND);
    }
}
