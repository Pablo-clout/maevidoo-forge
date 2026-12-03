package app.maevidoo.recipes.api;

/** One tag in use ({@code GET /api/recipes/tags}): its name and how many recipes carry it. */
public record TagSummary(String name, long recipes) {
}
