package app.maevidoo.recipes.data;

/** The cover photo of a recipe, read for a whole page of the list at once. */
public record RecipeCover(Long recipeId, Long photoId) {
}
