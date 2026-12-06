package app.maevidoo.recipes.service;

import app.maevidoo.recipes.api.Ingredient;
import app.maevidoo.recipes.api.PhotoFormat;
import app.maevidoo.recipes.api.RecipeCategory;
import app.maevidoo.recipes.business.RawRecipeReading;
import app.maevidoo.recipes.business.RecipeErrorCode;
import app.maevidoo.recipes.business.RecipeReader;
import app.maevidoo.recipes.business.RecipeReadingException;
import com.anthropic.client.AnthropicClient;
import com.anthropic.client.okhttp.AnthropicOkHttpClient;
import com.anthropic.core.JsonValue;
import com.anthropic.core.ObjectMappers;
import com.anthropic.errors.AnthropicServiceException;
import com.anthropic.models.beta.AnthropicBeta;
import com.anthropic.models.beta.messages.BetaBase64ImageSource;
import com.anthropic.models.beta.messages.BetaContentBlock;
import com.anthropic.models.beta.messages.BetaContentBlockParam;
import com.anthropic.models.beta.messages.BetaImageBlockParam;
import com.anthropic.models.beta.messages.BetaJsonOutputFormat;
import com.anthropic.models.beta.messages.BetaMessage;
import com.anthropic.models.beta.messages.BetaOutputConfig;
import com.anthropic.models.beta.messages.BetaStopReason;
import com.anthropic.models.beta.messages.BetaTextBlock;
import com.anthropic.models.beta.messages.MessageCreateParams;
import com.fasterxml.jackson.core.JacksonException;
import java.math.BigDecimal;
import java.util.Arrays;
import java.util.Base64;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.stream.Collectors;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;

/**
 * The {@link RecipeReader} of the application: Claude (Anthropic API, vision) reads the photo and answers JSON
 * in the shape of a recipe (structured output). The image and the text read are never logged, nor the key.
 * Without a key, every reading fails with {@code reading_unavailable}; without network access in the tests,
 * {@link #draft(BetaMessage)} is tested on a simulated answer.
 */
class ClaudeRecipeReader implements RecipeReader, AutoCloseable {

    private static final Logger LOG = LoggerFactory.getLogger(ClaudeRecipeReader.class);

    /** Room for the thinking (always on with Claude Opus 5.5) and for a long recipe in JSON. */
    static final long MAX_TOKENS = 16_000L;
    /** Reading a page is extraction, not reasoning: medium (the model's default) is enough. */
    static final BetaOutputConfig.Effort EFFORT = BetaOutputConfig.Effort.MEDIUM;
    /** A refusal by the model is retried server-side on a fallback model before it reaches us. */
    static final AnthropicBeta FALLBACK_BETA = AnthropicBeta.SERVER_SIDE_FALLBACK_2026_07_01;
    /** The timeout is the whole wait the cook accepts: no retry on top of it. */
    private static final int MAX_RETRIES = 0;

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
    static final String REQUEST = "Read the recipe on this photo.";

    private final AnthropicClient client;
    private final String model;

    /** The reader of the application: a client is made only when a key is configured. */
    ClaudeRecipeReader(ReadingProperties properties) {
        this(properties, properties.hasApiKey() ? AnthropicOkHttpClient.builder()
                .apiKey(properties.apiKey())
                .timeout(properties.timeout())
                .maxRetries(MAX_RETRIES)
                .build() : null);
    }

    /** A reader on a given client (tests); a null client means "no key configured". */
    ClaudeRecipeReader(ReadingProperties properties, AnthropicClient client) {
        this.client = client;
        this.model = properties.model();
    }

    @Override
    public RawRecipeReading read(byte[] image, PhotoFormat format) {
        if (client == null) {
            throw new RecipeReadingException(RecipeErrorCode.READING_UNAVAILABLE);
        }
        BetaMessage answer;
        try {
            answer = client.beta().messages().create(request(image, format));
        } catch (AnthropicServiceException e) {
            LOG.warn("Reading a photo failed: the Claude API answered {}", e.statusCode());
            throw failed();
        } catch (RuntimeException e) {
            // Timeout, network, broken answer: only the kind of failure is logged, never the message
            // (it could quote the request).
            LOG.warn("Reading a photo failed: {}", e.getClass().getSimpleName());
            throw failed();
        }
        return draft(answer);
    }

    /** The request: the image in base64, the instructions, the JSON schema of the answer, refusal fallbacks. */
    MessageCreateParams request(byte[] image, PhotoFormat format) {
        BetaImageBlockParam photo = BetaImageBlockParam.builder()
                .source(BetaBase64ImageSource.builder()
                        .mediaType(format == PhotoFormat.PNG
                                ? BetaBase64ImageSource.MediaType.IMAGE_PNG : BetaBase64ImageSource.MediaType.IMAGE_JPEG)
                        .data(Base64.getEncoder().encodeToString(image))
                        .build())
                .build();
        return MessageCreateParams.builder()
                .model(model)
                .maxTokens(MAX_TOKENS)
                .system(INSTRUCTIONS)
                .addUserMessageOfContentBlockParams(List.of(
                        BetaContentBlockParam.ofImage(photo), BetaContentBlockParam.ofText(REQUEST)))
                .outputConfig(BetaOutputConfig.builder()
                        .effort(EFFORT)
                        .format(BetaJsonOutputFormat.builder().schema(schema()).build())
                        .build())
                .fallbacksDefault()
                .addBeta(FALLBACK_BETA)
                .build();
    }

    /**
     * What the answer says, unchecked: {@code reading_failed} when the model refused, was cut off
     * ({@code max_tokens}) or answered something that is not the JSON asked for.
     */
    static RawRecipeReading draft(BetaMessage answer) {
        BetaStopReason stop = answer.stopReason().orElse(null);
        if (!BetaStopReason.END_TURN.equals(stop)) {
            LOG.warn("Reading a photo failed: the Claude API stopped with {}", stop);
            throw failed();
        }
        String json = answer.content().stream()
                .flatMap(block -> block.text().stream())
                .map(BetaTextBlock::text)
                .collect(Collectors.joining());
        ClaudeRecipe recipe;
        try {
            recipe = ObjectMappers.jsonMapper().readValue(json, ClaudeRecipe.class);
        } catch (JacksonException e) {
            LOG.warn("Reading a photo failed: the answer is not the JSON asked for");
            throw failed();
        }
        if (recipe == null) {
            LOG.warn("Reading a photo failed: empty answer");
            throw failed();
        }
        return recipe.toRaw();
    }

    @Override
    public void close() {
        if (client != null) {
            client.close();
        }
    }

    private static RecipeReadingException failed() {
        return new RecipeReadingException(RecipeErrorCode.READING_FAILED);
    }

    /** JSON schema of the answer ({@link ClaudeRecipe}); every field required, null where nothing is read. */
    static BetaJsonOutputFormat.Schema schema() {
        Map<String, Object> ingredient = object(Map.of(
                "quantity", nullable(Map.of("type", "number")),
                "unit", nullable(Map.of("type", "string")),
                "name", Map.of("type", "string")));
        Map<String, Object> recipe = object(Map.of(
                "title", nullable(Map.of("type", "string")),
                "servings", nullable(Map.of("type", "integer")),
                "category", nullable(Map.of("type", "string", "enum",
                        Arrays.stream(RecipeCategory.values()).map(RecipeCategory::code).toList())),
                "ingredients", Map.of("type", "array", "items", ingredient),
                "steps", Map.of("type", "array", "items", Map.of("type", "string")),
                "tags", Map.of("type", "array", "items", Map.of("type", "string"))));
        BetaJsonOutputFormat.Schema.Builder schema = BetaJsonOutputFormat.Schema.builder();
        recipe.forEach((key, value) -> schema.putAdditionalProperty(key, JsonValue.from(value)));
        return schema.build();
    }

    private static Map<String, Object> object(Map<String, Object> properties) {
        Map<String, Object> object = new LinkedHashMap<>();
        object.put("type", "object");
        object.put("properties", properties);
        object.put("required", properties.keySet().stream().sorted().toList());
        object.put("additionalProperties", false);
        return object;
    }

    private static Map<String, Object> nullable(Map<String, Object> type) {
        return Map.of("anyOf", List.of(type, Map.of("type", "null")));
    }

    /** The answer of the model, as the schema describes it. */
    record ClaudeRecipe(String title, BigDecimal servings, String category, List<ClaudeIngredient> ingredients,
            List<String> steps, List<String> tags) {

        RawRecipeReading toRaw() {
            List<Ingredient> read = ingredients == null ? null : ingredients.stream()
                    .map(i -> i == null ? null : new Ingredient(i.quantity(), i.unit(), i.name()))
                    .toList();
            return new RawRecipeReading(title, servings, category, read, steps, tags);
        }
    }

    record ClaudeIngredient(BigDecimal quantity, String unit, String name) {
    }
}
