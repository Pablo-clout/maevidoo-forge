package app.maevidoo.recipes;

import app.maevidoo.common.ErrorApiException;
import org.springframework.http.HttpStatus;

/** No recipe with this id (unknown, deleted or non-numeric): 404 {@code recipe_not_found}. */
class RecipeNotFoundException extends ErrorApiException {

    RecipeNotFoundException() {
        super(HttpStatus.NOT_FOUND, "recipe_not_found", "error.recipe_not_found.title",
                "error.recipe_not_found.detail");
    }
}
