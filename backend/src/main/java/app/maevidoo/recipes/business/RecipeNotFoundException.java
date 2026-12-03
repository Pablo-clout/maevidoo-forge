package app.maevidoo.recipes.business;

import app.maevidoo.common.business.BusinessException;

/** No recipe with this id (unknown, deleted or non-numeric): {@code recipe_not_found}. */
public class RecipeNotFoundException extends BusinessException {

    public RecipeNotFoundException() {
        super(RecipeErrorCode.RECIPE_NOT_FOUND);
    }
}
