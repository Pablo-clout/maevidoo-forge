package app.maevidoo.recipes.service;

import app.maevidoo.recipes.api.PhotoFormat;
import app.maevidoo.recipes.business.RawRecipeReading;
import app.maevidoo.recipes.business.RecipeErrorCode;
import app.maevidoo.recipes.business.RecipeReader;
import app.maevidoo.recipes.business.RecipeReadingException;
import com.anthropic.client.AnthropicClient;
import com.anthropic.client.okhttp.AnthropicOkHttpClient;
import com.anthropic.core.JsonValue;
import com.anthropic.errors.AnthropicServiceException;
import com.anthropic.models.beta.AnthropicBeta;
import com.anthropic.models.beta.messages.BetaBase64ImageSource;
import com.anthropic.models.beta.messages.BetaContentBlockParam;
import com.anthropic.models.beta.messages.BetaImageBlockParam;
import com.anthropic.models.beta.messages.BetaJsonOutputFormat;
import com.anthropic.models.beta.messages.BetaMessage;
import com.anthropic.models.beta.messages.BetaOutputConfig;
import com.anthropic.models.beta.messages.BetaStopReason;
import com.anthropic.models.beta.messages.BetaTextBlock;
import com.anthropic.models.beta.messages.MessageCreateParams;
import java.util.Base64;
import java.util.List;
import java.util.stream.Collectors;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;

/**
 * The {@link RecipeReader} used when the cook asks for Claude ({@code ?reader=claude}): Claude (Anthropic API,
 * vision) reads the photo and answers JSON in the shape of a recipe (structured output). Instructions, schema
 * and parsing are shared with Ollama ({@link RecipeReadingPrompt}). The image and the text read are never logged,
 * nor the key.
 * Without a key, every reading fails with {@code reading_unavailable}; without network access in the tests,
 * {@link #draft(BetaMessage)} is tested on a simulated answer.
 */
class ClaudeRecipeReader implements RecipeReader, AutoCloseable {

    private static final Logger LOG = LoggerFactory.getLogger(ClaudeRecipeReader.class);

    /** Room for the thinking (always on with Claude Opus 5.5) and for a long recipe in JSON. */
    static final long MAX_TOKENS = 16_000L;
    /**
     * Reading a page is copying, not reasoning: low effort keeps the thinking short, so that a long page is read
     * within the timeout instead of being paid for and then dropped.
     */
    static final BetaOutputConfig.Effort EFFORT = BetaOutputConfig.Effort.LOW;
    /** A refusal by the model is retried server-side on a fallback model before it reaches us. */
    static final AnthropicBeta FALLBACK_BETA = AnthropicBeta.SERVER_SIDE_FALLBACK_2026_07_01;
    /** The timeout is the whole wait the cook accepts: no retry on top of it. */
    private static final int MAX_RETRIES = 0;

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
                .system(RecipeReadingPrompt.INSTRUCTIONS)
                .addUserMessageOfContentBlockParams(List.of(
                        BetaContentBlockParam.ofImage(photo), BetaContentBlockParam.ofText(RecipeReadingPrompt.REQUEST)))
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
        try {
            return RecipeReadingPrompt.parse(json);
        } catch (RecipeReadingException e) {
            LOG.warn("Reading a photo failed: the answer is not the JSON asked for");
            throw e;
        }
    }

    @Override
    public void close() {
        if (client != null) {
            client.close();
        }
    }

    private static RecipeReadingException failed() {
        return RecipeReadingPrompt.failed();
    }

    /** The shared JSON schema of the answer ({@link RecipeReadingPrompt#schema()}), as the SDK takes it. */
    static BetaJsonOutputFormat.Schema schema() {
        BetaJsonOutputFormat.Schema.Builder schema = BetaJsonOutputFormat.Schema.builder();
        RecipeReadingPrompt.schema().forEach((key, value) -> schema.putAdditionalProperty(key, JsonValue.from(value)));
        return schema.build();
    }
}
