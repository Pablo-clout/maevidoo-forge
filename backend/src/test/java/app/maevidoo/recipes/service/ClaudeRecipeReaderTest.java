package app.maevidoo.recipes.service;

import static app.maevidoo.recipes.business.PhotoImageTest.image;
import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.when;

import app.maevidoo.recipes.api.Ingredient;
import app.maevidoo.recipes.api.PhotoFormat;
import app.maevidoo.recipes.business.RawRecipeReading;
import app.maevidoo.recipes.business.RecipeErrorCode;
import app.maevidoo.recipes.business.RecipeReadingException;
import com.anthropic.client.AnthropicClient;
import com.anthropic.client.okhttp.AnthropicOkHttpClient;
import com.anthropic.core.ObjectMappers;
import com.anthropic.errors.AnthropicIoException;
import com.anthropic.models.beta.messages.BetaMessage;
import com.anthropic.models.beta.messages.MessageCreateParams;
import java.math.BigDecimal;
import java.time.Duration;
import java.util.Base64;
import java.util.List;
import java.util.concurrent.TimeUnit;
import java.util.concurrent.atomic.AtomicReference;
import org.junit.jupiter.api.Test;
import org.mockito.Mockito;

/**
 * The Claude reader without network (AC-1, AC-4, AC-5): the request it builds, its reading of a simulated
 * answer of the API (JSON as the API sends it), and every failure turned into {@code reading_failed}.
 */
class ClaudeRecipeReaderTest {

    private static final ReadingProperties PROPERTIES =
            new ReadingProperties("sk-ant-test-key", "claude-opus-5-5", Duration.ofSeconds(90));

    /** A message of the API as JSON, the text of its last block being {@code text}. */
    static BetaMessage answer(String stopReason, String text) throws Exception {
        String json = """
                {"id": "msg_01", "type": "message", "role": "assistant", "model": "claude-opus-5-5",
                 "content": [{"type": "thinking", "thinking": "", "signature": "sig"},
                             {"type": "text", "text": %s}],
                 "stop_reason": %s, "stop_sequence": null,
                 "usage": {"input_tokens": 1500, "output_tokens": 300}}
                """.formatted(ObjectMappers.jsonMapper().writeValueAsString(text),
                stopReason == null ? "null" : "\"" + stopReason + "\"");
        return ObjectMappers.jsonMapper().readValue(json, BetaMessage.class);
    }

    private static final String RECIPE = """
            {"title": "Tarte aux pommes", "servings": 6, "category": "dessert",
             "ingredients": [{"quantity": 250, "unit": "g", "name": "farine"},
                             {"quantity": 0.5, "unit": null, "name": "citron"},
                             {"quantity": null, "unit": null, "name": "sel"}],
             "steps": ["Mélanger.", "Cuire 30 min."], "tags": ["rapide"]}
            """;

    private static RecipeErrorCode failure(Runnable reading) {
        try {
            reading.run();
            return null;
        } catch (RecipeReadingException e) {
            return (RecipeErrorCode) e.errorCode();
        }
    }

    @Test
    void readsTheStructuredAnswer() throws Exception {
        RawRecipeReading raw = ClaudeRecipeReader.draft(answer("end_turn", RECIPE));
        assertThat(raw).isEqualTo(new RawRecipeReading("Tarte aux pommes", new BigDecimal("6"), "dessert",
                List.of(new Ingredient(new BigDecimal("250"), "g", "farine"),
                        new Ingredient(new BigDecimal("0.5"), null, "citron"),
                        new Ingredient(null, null, "sel")),
                List.of("Mélanger.", "Cuire 30 min."), List.of("rapide")));
    }

    @Test
    void anAnswerWithNothingReadGivesNulls() throws Exception {
        RawRecipeReading raw = ClaudeRecipeReader.draft(answer("end_turn", """
                {"title": null, "servings": null, "category": null, "ingredients": [], "steps": [], "tags": []}"""));
        assertThat(raw).isEqualTo(new RawRecipeReading(null, null, null, List.of(), List.of(), List.of()));
    }

    @Test
    void aRefusalACutAnswerOrAnUnreadableOneIsReadingFailed() {
        assertThat(failure(() -> draft("refusal", "{}"))).isEqualTo(RecipeErrorCode.READING_FAILED);
        assertThat(failure(() -> draft("max_tokens", "{\"title\": \"Tar"))).isEqualTo(RecipeErrorCode.READING_FAILED);
        assertThat(failure(() -> draft(null, RECIPE))).isEqualTo(RecipeErrorCode.READING_FAILED);
        assertThat(failure(() -> draft("end_turn", "Voici la recette : tarte"))).isEqualTo(RecipeErrorCode.READING_FAILED);
        assertThat(failure(() -> draft("end_turn", ""))).isEqualTo(RecipeErrorCode.READING_FAILED);
        assertThat(failure(() -> draft("end_turn", "{\"servings\": \"six\"}"))).isEqualTo(RecipeErrorCode.READING_FAILED);
    }

    private static void draft(String stopReason, String text) {
        try {
            ClaudeRecipeReader.draft(answer(stopReason, text));
        } catch (RecipeReadingException e) {
            throw e;
        } catch (Exception e) {
            throw new AssertionError("the simulated answer could not be built", e);
        }
    }

    @Test
    void withoutAKeyEveryReadingIsUnavailable() {
        ReadingProperties noKey = new ReadingProperties(" ", "claude-opus-5-5", Duration.ofSeconds(90));
        try (ClaudeRecipeReader reader = new ClaudeRecipeReader(noKey)) {
            assertThat(failure(() -> reader.read(image("jpg", 10, 10), PhotoFormat.JPEG)))
                    .isEqualTo(RecipeErrorCode.READING_UNAVAILABLE);
        }
    }

    /** With a key, the real client is made at startup (no request sent): the SDK fits the application's classpath. */
    @Test
    void withAKeyTheClientIsMadeAndClosed() {
        try (ClaudeRecipeReader reader = new ClaudeRecipeReader(PROPERTIES)) {
            assertThat(reader.request(image("jpg", 4, 4), PhotoFormat.JPEG).model().asString())
                    .isEqualTo("claude-opus-5-5");
        }
    }

    @Test
    void aTimeoutOrANetworkFailureIsReadingFailed() {
        AnthropicClient client = mock(AnthropicClient.class, Mockito.RETURNS_DEEP_STUBS);
        when(client.beta().messages().create(any(MessageCreateParams.class)))
                .thenThrow(new AnthropicIoException("Request timed out"));
        ClaudeRecipeReader reader = new ClaudeRecipeReader(PROPERTIES, client);
        assertThat(failure(() -> reader.read(image("jpg", 10, 10), PhotoFormat.JPEG)))
                .isEqualTo(RecipeErrorCode.READING_FAILED);
    }

    @Test
    void anAnswerOfTheClientIsReadThroughDraft() throws Exception {
        AnthropicClient client = mock(AnthropicClient.class, Mockito.RETURNS_DEEP_STUBS);
        BetaMessage message = answer("end_turn", RECIPE);
        when(client.beta().messages().create(any(MessageCreateParams.class))).thenReturn(message);
        RawRecipeReading raw = new ClaudeRecipeReader(PROPERTIES, client).read(image("png", 10, 10), PhotoFormat.PNG);
        assertThat(raw.title()).isEqualTo("Tarte aux pommes");
    }

    @Test
    void theRequestSendsTheImageTheModelTheSchemaAndTheRefusalFallbacks() {
        byte[] photo = image("png", 12, 8);
        MessageCreateParams request = new ClaudeRecipeReader(PROPERTIES, null).request(photo, PhotoFormat.PNG);
        assertThat(request.model().asString()).isEqualTo("claude-opus-5-5");
        assertThat(request.maxTokens()).isEqualTo(ClaudeRecipeReader.MAX_TOKENS);
        assertThat(request.betas()).hasValueSatisfying(
                betas -> assertThat(betas).contains(ClaudeRecipeReader.FALLBACK_BETA));
        assertThat(request.fallbacks()).isPresent();
        assertThat(request.outputConfig()).hasValueSatisfying(config -> {
            assertThat(config.effort()).contains(ClaudeRecipeReader.EFFORT);
            assertThat(config.format()).isPresent();
        });
        String body = ObjectMappers.jsonMapper().valueToTree(request._body()).toString();
        assertThat(body).contains("\"media_type\":\"image/png\"")
                .contains(Base64.getEncoder().encodeToString(photo))
                .contains("\"additionalProperties\":false")
                .contains("\"dessert\"")
                .doesNotContain("thinking");
    }

    @Test
    void theKeyNeverAppearsInThePrintedSettings() {
        assertThat(PROPERTIES.toString()).doesNotContain("sk-ant-test-key").contains("claude-opus-5-5");
    }

    /**
     * A3: the cook went away (the reading's thread, a virtual thread, is interrupted): the connection to the API
     * is closed, so the answer is not generated for nobody. A simulated API on a raw socket sees the close.
     */
    @Test
    void anInterruptedReadingClosesItsConnectionToTheApi() throws Exception {
        try (SlowOllama api = SlowOllama.silent();
             ClaudeRecipeReader reader = new ClaudeRecipeReader(PROPERTIES, AnthropicOkHttpClient.builder()
                     .apiKey("sk-ant-test-key").baseUrl(api.url()).timeout(Duration.ofSeconds(30)).maxRetries(0)
                     .build())) {
            AtomicReference<RecipeErrorCode> outcome = new AtomicReference<>();
            Thread reading = Thread.ofVirtual().start(
                    () -> outcome.set(failure(() -> reader.read(image("jpg", 10, 10), PhotoFormat.JPEG))));
            assertThat(api.received.await(5, TimeUnit.SECONDS)).isTrue();
            reading.interrupt();
            assertThat(api.closed.await(5, TimeUnit.SECONDS)).as("the API sees the connection closed").isTrue();
            reading.join(Duration.ofSeconds(5));
            assertThat(outcome.get()).isEqualTo(RecipeErrorCode.READING_FAILED);
        }
    }
}
