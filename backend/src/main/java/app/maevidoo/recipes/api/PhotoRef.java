package app.maevidoo.recipes.api;

/** A photo of a recipe, by its id (never reused; the content of a photo never changes). */
public record PhotoRef(long id) {
}
