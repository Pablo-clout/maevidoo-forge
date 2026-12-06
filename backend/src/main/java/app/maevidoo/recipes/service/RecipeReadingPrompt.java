package app.maevidoo.recipes.service;

import app.maevidoo.recipes.api.Ingredient;
import app.maevidoo.recipes.api.RecipeCategory;
import app.maevidoo.recipes.business.RawRecipeReading;
import app.maevidoo.recipes.business.RecipeErrorCode;
import app.maevidoo.recipes.business.RecipeReadingException;
import java.math.BigDecimal;
import java.util.Arrays;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import tools.jackson.core.JacksonException;
import tools.jackson.databind.DeserializationFeature;
import tools.jackson.databind.json.JsonMapper;

/**
 * What every reader of a photo asks the model, and how its answer is read: the instructions, the JSON schema of
 * the answer (structured output) and its parsing into a {@link RawRecipeReading}. One source for Claude
 * ({@link ClaudeRecipeReader}) and Ollama ({@link OllamaRecipeReader}), so both read the same recipe the same way.
 */
final class RecipeReadingPrompt {

    /** Instructions to the model (not a text for a person: never shown, so not in messages.properties). */
    static final String INSTRUCTIONS = """
            You read a photo of a cooking recipe: a page of a printed cookbook or a handwritten sheet.
            Copy the recipe in the language of the photo: never translate, correct or invent anything.
            - title: the name of the recipe, or null.
            - servings: the number of people or portions when it is written, else null.
            - category: the kind of dish when it is clear, else null.
            - ingredients: one entry per ingredient line, in order. quantity: a decimal number \
            (1/2 -> 0.5, 1 1/2 -> 1.5), null when none is written or it is a range or "to taste". \
            unit: the unit as written (g, ml, c. a soupe, pincee...), null when none. name: the rest of the line.
            - steps: one entry per instruction, in order, as written.
            - tags: a few short keywords only when the page writes them (vegetarian, quick...), else none.
            When the photo holds no recipe, answer null and empty lists.""";
    /** The user's turn, beside the image. */
    static final String REQUEST = "Read the recipe on this photo.";

    /** Writes a request, reads an answer: unknown fields are ignored, a value of the wrong type fails. */
    static final JsonMapper JSON = JsonMapper.builder()
            .disable(DeserializationFeature.FAIL_ON_UNKNOWN_PROPERTIES)
            .build();

    private RecipeReadingPrompt() {
    }

    /**
     * JSON schema of the answer ({@link ReadRecipe}): every field required, null where nothing is read, the
     * category one of the contract's codes, no other field.
     */
    static Map<String, Object> schema() {
        Map<String, Object> ingredient = new LinkedHashMap<>();
        ingredient.put("quantity", nullable(Map.of("type", "number")));
        ingredient.put("unit", nullable(Map.of("type", "string")));
        ingredient.put("name", Map.of("type", "string"));
        // in the order of the page (and of the instructions): a model that fills the fields in the order of the
        // schema, as Ollama's grammar does, reads the title first
        Map<String, Object> recipe = new LinkedHashMap<>();
        recipe.put("title", nullable(Map.of("type", "string")));
        recipe.put("servings", nullable(Map.of("type", "integer")));
        recipe.put("category", nullable(Map.of("type", "string", "enum",
                Arrays.stream(RecipeCategory.values()).map(RecipeCategory::code).toList())));
        recipe.put("ingredients", Map.of("type", "array", "items", object(ingredient)));
        recipe.put("steps", Map.of("type", "array", "items", Map.of("type", "string")));
        recipe.put("tags", Map.of("type", "array", "items", Map.of("type", "string")));
        return object(recipe);
    }

    /**
     * What the model answered (the JSON text of the schema), unchecked.
     *
     * @throws RecipeReadingException {@code reading_failed} when the text is not the JSON asked for; the text
     *                                itself is never put in the exception nor logged by the caller
     */
    static RawRecipeReading parse(String json) {
        ReadRecipe recipe;
        try {
            recipe = JSON.readValue(json, ReadRecipe.class);
        } catch (JacksonException | IllegalArgumentException e) {
            throw failed();
        }
        if (recipe == null) {
            throw failed();
        }
        return recipe.toRaw();
    }

    static RecipeReadingException failed() {
        return new RecipeReadingException(RecipeErrorCode.READING_FAILED);
    }

    private static Map<String, Object> object(Map<String, Object> properties) {
        Map<String, Object> object = new LinkedHashMap<>();
        object.put("type", "object");
        object.put("properties", properties);
        object.put("required", List.copyOf(properties.keySet()));
        object.put("additionalProperties", false);
        return object;
    }

    private static Map<String, Object> nullable(Map<String, Object> type) {
        return Map.of("anyOf", List.of(type, Map.of("type", "null")));
    }

    /** The answer of the model, as the schema describes it. */
    record ReadRecipe(String title, BigDecimal servings, String category, List<ReadIngredient> ingredients,
            List<String> steps, List<String> tags) {

        RawRecipeReading toRaw() {
            List<Ingredient> read = ingredients == null ? null : ingredients.stream()
                    .map(i -> i == null ? null : new Ingredient(i.quantity(), i.unit(), i.name()))
                    .toList();
            return new RawRecipeReading(title, servings, category, read, steps, tags);
        }
    }

    record ReadIngredient(BigDecimal quantity, String unit, String name) {
    }
}
