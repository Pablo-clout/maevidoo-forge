package app.maevidoo.recipes.business;

import app.maevidoo.common.business.BusinessException;

/**
 * A photo could not give a recipe draft: {@link RecipeErrorCode#NO_RECIPE_FOUND},
 * {@link RecipeErrorCode#READING_FAILED} or {@link RecipeErrorCode#READING_UNAVAILABLE}.
 */
public class RecipeReadingException extends BusinessException {

    public RecipeReadingException(RecipeErrorCode errorCode) {
        super(errorCode);
    }
}
