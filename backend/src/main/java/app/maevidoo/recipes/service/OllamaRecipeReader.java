package app.maevidoo.recipes.service;

import app.maevidoo.recipes.api.PhotoFormat;
import app.maevidoo.recipes.business.RawRecipeReading;
import app.maevidoo.recipes.business.RecipeErrorCode;
import app.maevidoo.recipes.business.RecipeReader;
import app.maevidoo.recipes.business.RecipeReadingException;
import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.nio.charset.StandardCharsets;
import java.time.Duration;
import java.util.Base64;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.concurrent.CompletableFuture;
import java.util.concurrent.ExecutionException;
import java.util.concurrent.TimeUnit;
import java.util.concurrent.TimeoutException;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import tools.jackson.core.JacksonException;

/**
 * The default {@link RecipeReader}: a vision model served by Ollama, usually on the cook's own computer, reads the
 * photo ({@code POST {url}/api/chat}, the image in base64, the JSON schema of the answer as {@code format}, no
 * streaming, no thinking, temperature 0, the model kept loaded, a context large enough for a long recipe). Instructions, schema and parsing are shared with Claude ({@link RecipeReadingPrompt}).
 * The JDK's HTTP client is enough for one JSON request: no Ollama library. The image and the text read are never
 * logged: a failure logs only the HTTP status or the kind of exception.
 */
class OllamaRecipeReader implements RecipeReader, AutoCloseable {

    private static final Logger LOG = LoggerFactory.getLogger(OllamaRecipeReader.class);

    /** Ollama's chat route, added to the configured url. */
    static final String CHAT = "/api/chat";
    private static final String CONTENT_TYPE = "Content-Type";
    private static final String JSON_TYPE = "application/json";
    private static final String SYSTEM = "system";
    private static final String USER = "user";
    /** Reading is copying: the most likely answer, always the same for the same photo. */
    static final int TEMPERATURE = 0;

    private final HttpClient client;
    private final URI chat;
    private final String model;
    private final Duration timeout;
    private final String keepAlive;
    private final int contextLength;

    /** A reader on the configured Ollama; a blank or invalid url means "Ollama off" (no client is made). */
    OllamaRecipeReader(OllamaProperties properties) {
        this.model = properties.model();
        this.timeout = properties.timeout();
        this.keepAlive = properties.keepAlive();
        this.contextLength = properties.contextLength();
        this.chat = properties.hasUrl() ? chatUri(properties.url()) : null;
        this.client = chat == null ? null : HttpClient.newBuilder()
                // short: a computer asleep or off fails at once, not after the whole reading time
                .connectTimeout(properties.connectTimeout())
                .version(HttpClient.Version.HTTP_1_1)
                .build();
    }

    /** {@code {url}/api/chat}, or null (with a warning, the url is not a secret) when the url is not http(s). */
    private static URI chatUri(String url) {
        String base = url.strip().replaceAll("/+$", "");
        try {
            URI uri = URI.create(base + CHAT);
            if (("http".equals(uri.getScheme()) || "https".equals(uri.getScheme())) && uri.getHost() != null) {
                return uri;
            }
        } catch (IllegalArgumentException e) {
            // falls through to the warning below: reading by Ollama stays off, the application starts
        }
        LOG.warn("Reading by Ollama is off: {} is not an http(s) address", OllamaProperties.PREFIX + ".url");
        return null;
    }

    @Override
    public RawRecipeReading read(byte[] image, PhotoFormat format) {
        if (client == null) {
            throw new RecipeReadingException(RecipeErrorCode.READING_UNAVAILABLE);
        }
        HttpRequest request = HttpRequest.newBuilder(chat)
                .timeout(timeout)
                .header(CONTENT_TYPE, JSON_TYPE)
                .POST(HttpRequest.BodyPublishers.ofString(body(image), StandardCharsets.UTF_8))
                .build();
        CompletableFuture<HttpResponse<String>> sent =
                client.sendAsync(request, HttpResponse.BodyHandlers.ofString(StandardCharsets.UTF_8));
        HttpResponse<String> response;
        try {
            // the whole exchange, body included, within the timeout: the request's own timeout stops at the headers
            response = sent.get(timeout.toMillis(), TimeUnit.MILLISECONDS);
        } catch (TimeoutException e) {
            sent.cancel(true);
            LOG.warn("Reading a photo failed: Ollama did not answer within {}", timeout);
            throw RecipeReadingPrompt.failed();
        } catch (ExecutionException e) {
            // refused, unreachable, cut: only the kind of failure, never its message (it could quote the request)
            Throwable cause = e.getCause() == null ? e : e.getCause();
            LOG.warn("Reading a photo failed: Ollama could not be reached ({})", cause.getClass().getSimpleName());
            throw RecipeReadingPrompt.failed();
        } catch (InterruptedException e) {
            // the cook went away (ReadingRunner): cancelling closes the connection, and Ollama stops generating
            sent.cancel(true);
            Thread.currentThread().interrupt();
            throw RecipeReadingPrompt.failed();
        }
        if (response.statusCode() / 100 != 2) {
            // 404: the model is not pulled on the computer that runs Ollama
            LOG.warn("Reading a photo failed: Ollama answered {}", response.statusCode());
            throw RecipeReadingPrompt.failed();
        }
        return draft(response.body());
    }

    /**
     * The request: the model, the instructions, the image, the schema of the answer, no streaming, no thinking
     * (a thinking model would spend the timeout reasoning before it copies), the model kept loaded
     * ({@code keep_alive}), temperature 0 and the context window ({@code options.num_ctx}).
     */
    String body(byte[] image) {
        Map<String, Object> body = new LinkedHashMap<>();
        body.put("model", model);
        body.put("messages", List.of(
                Map.of("role", SYSTEM, "content", RecipeReadingPrompt.INSTRUCTIONS),
                Map.of("role", USER, "content", RecipeReadingPrompt.REQUEST,
                        "images", List.of(Base64.getEncoder().encodeToString(image)))));
        body.put("stream", false);
        body.put("think", false);
        body.put("keep_alive", keepAlive);
        body.put("format", RecipeReadingPrompt.schema());
        Map<String, Object> options = new LinkedHashMap<>();
        options.put("temperature", TEMPERATURE);
        options.put("num_ctx", contextLength);
        body.put("options", options);
        return RecipeReadingPrompt.JSON.writeValueAsString(body);
    }

    /** What the answer of {@code /api/chat} says ({@code message.content}, the JSON of the schema), unchecked. */
    static RawRecipeReading draft(String answer) {
        ChatAnswer chat;
        try {
            chat = RecipeReadingPrompt.JSON.readValue(answer, ChatAnswer.class);
        } catch (JacksonException | IllegalArgumentException e) {
            LOG.warn("Reading a photo failed: the answer of Ollama is not JSON");
            throw RecipeReadingPrompt.failed();
        }
        if (chat == null || chat.message() == null || chat.message().content() == null) {
            LOG.warn("Reading a photo failed: the answer of Ollama holds no message");
            throw RecipeReadingPrompt.failed();
        }
        try {
            return RecipeReadingPrompt.parse(chat.message().content());
        } catch (RecipeReadingException e) {
            LOG.warn("Reading a photo failed: the answer is not the JSON asked for");
            throw e;
        }
    }

    /** Stops what is in flight at once: the application does not wait for a reading to stop. */
    @Override
    public void close() {
        if (client != null) {
            client.shutdownNow();
        }
    }

    /** The part of the answer of {@code /api/chat} that is read; the rest (timings, model…) is ignored. */
    record ChatAnswer(ChatMessage message) {
    }

    record ChatMessage(String content) {
    }
}
