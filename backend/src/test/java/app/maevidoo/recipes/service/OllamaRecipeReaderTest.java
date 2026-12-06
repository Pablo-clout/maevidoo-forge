package app.maevidoo.recipes.service;

import static app.maevidoo.recipes.business.PhotoImageTest.image;
import static org.assertj.core.api.Assertions.assertThat;

import app.maevidoo.recipes.api.Ingredient;
import app.maevidoo.recipes.api.PhotoFormat;
import app.maevidoo.recipes.business.RawRecipeReading;
import app.maevidoo.recipes.business.RecipeErrorCode;
import app.maevidoo.recipes.business.RecipeReadingException;
import com.sun.net.httpserver.HttpExchange;
import com.sun.net.httpserver.HttpServer;
import java.io.IOException;
import java.io.OutputStream;
import java.net.InetAddress;
import java.net.InetSocketAddress;
import java.net.ServerSocket;
import java.nio.charset.StandardCharsets;
import java.time.Duration;
import java.util.Base64;
import java.util.List;
import java.util.Map;
import java.util.concurrent.CountDownLatch;
import java.util.concurrent.Executors;
import java.util.concurrent.TimeUnit;
import java.util.concurrent.atomic.AtomicReference;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.springframework.boot.test.system.CapturedOutput;
import org.springframework.boot.test.system.OutputCaptureExtension;
import tools.jackson.databind.JsonNode;

/**
 * The Ollama reader against a simulated Ollama (the JDK's HTTP server on a free local port; never a real Ollama):
 * the request it sends (AC-2 of import-photo/T03), its reading of the answer, every failure (AC-3) and what the
 * logs never hold.
 */
@ExtendWith(OutputCaptureExtension.class)
class OllamaRecipeReaderTest {

    private static final String RECIPE = """
            {"title": "Tarte aux pommes de mamie", "servings": 6, "category": "dessert",
             "ingredients": [{"quantity": 250, "unit": "g", "name": "farine"},
                             {"quantity": null, "unit": null, "name": "sel"}],
             "steps": ["Mélanger la farine."], "tags": ["automne"]}
            """;

    private HttpServer server;
    /** What the simulated Ollama answers: a status and a body. */
    private volatile int status = 200;
    private volatile String answer;
    /** Held while set: the simulated Ollama answers only once it is released. */
    private volatile CountDownLatch hold;
    private final AtomicReference<String> pathAsked = new AtomicReference<>();
    private final AtomicReference<String> contentType = new AtomicReference<>();
    private final AtomicReference<String> bodySent = new AtomicReference<>();

    @BeforeEach
    void startTheSimulatedOllama() throws IOException {
        answer = chat(RECIPE);
        server = HttpServer.create(new InetSocketAddress(InetAddress.getLoopbackAddress(), 0), 0);
        server.setExecutor(Executors.newCachedThreadPool());
        server.createContext("/", this::answer);
        server.start();
    }

    @AfterEach
    void stopTheSimulatedOllama() {
        if (hold != null) {
            hold.countDown();
        }
        server.stop(0);
    }

    private void answer(HttpExchange exchange) throws IOException {
        pathAsked.set(exchange.getRequestMethod() + " " + exchange.getRequestURI().getPath());
        contentType.set(exchange.getRequestHeaders().getFirst("Content-Type"));
        bodySent.set(new String(exchange.getRequestBody().readAllBytes(), StandardCharsets.UTF_8));
        CountDownLatch waiting = hold;
        if (waiting != null) {
            try {
                waiting.await(10, TimeUnit.SECONDS);
            } catch (InterruptedException e) {
                Thread.currentThread().interrupt();
            }
        }
        byte[] bytes = answer.getBytes(StandardCharsets.UTF_8);
        exchange.getResponseHeaders().set("Content-Type", "application/json; charset=utf-8");
        exchange.sendResponseHeaders(status, bytes.length);
        try (OutputStream out = exchange.getResponseBody()) {
            out.write(bytes);
        }
    }

    /** An answer of {@code /api/chat} (stream false) whose message holds {@code content}. */
    private static String chat(String content) {
        return RecipeReadingPrompt.JSON.writeValueAsString(Map.of(
                "model", "qwen3-vl:32b", "created_at", "2026-12-06T18:40:00Z",
                "message", Map.of("role", "assistant", "content", content),
                "done", true, "done_reason", "stop", "total_duration", 12_000_000_000L));
    }

    private String url() {
        return "http://127.0.0.1:" + server.getAddress().getPort();
    }

    private OllamaRecipeReader reader(String url, Duration timeout) {
        return new OllamaRecipeReader(new OllamaProperties(url, "qwen3-vl:32b", timeout));
    }

    private OllamaRecipeReader reader() {
        return reader(url(), Duration.ofSeconds(10));
    }

    private static RecipeErrorCode failure(Runnable reading) {
        try {
            reading.run();
            return null;
        } catch (RecipeReadingException e) {
            return (RecipeErrorCode) e.errorCode();
        }
    }

    @Test
    void sendsTheImageTheModelTheSchemaNoStreamingAndTemperatureZero() {
        byte[] photo = image("jpg", 30, 20);
        try (OllamaRecipeReader reader = reader()) {
            reader.read(photo, PhotoFormat.JPEG);
        }
        assertThat(pathAsked.get()).isEqualTo("POST /api/chat");
        assertThat(contentType.get()).startsWith("application/json");
        JsonNode body = RecipeReadingPrompt.JSON.readTree(bodySent.get());
        assertThat(body.get("model").asString()).isEqualTo("qwen3-vl:32b");
        assertThat(body.get("stream").asBoolean()).isFalse();
        assertThat(body.get("options").get("temperature").asInt()).isZero();
        JsonNode messages = body.get("messages");
        assertThat(messages.get(0).get("role").asString()).isEqualTo("system");
        assertThat(messages.get(0).get("content").asString()).isEqualTo(RecipeReadingPrompt.INSTRUCTIONS);
        assertThat(messages.get(1).get("role").asString()).isEqualTo("user");
        assertThat(messages.get(1).get("content").asString()).isEqualTo(RecipeReadingPrompt.REQUEST);
        // base64 without a data: prefix
        assertThat(messages.get(1).get("images").get(0).asString())
                .isEqualTo(Base64.getEncoder().encodeToString(photo));
        // the same schema as Claude's, from the one source (AC-4)
        assertThat(body.get("format")).isEqualTo(RecipeReadingPrompt.JSON.valueToTree(RecipeReadingPrompt.schema()));
    }

    @Test
    void readsTheMessageContentAsTheDraft() {
        RawRecipeReading raw;
        try (OllamaRecipeReader reader = reader()) {
            raw = reader.read(image("png", 10, 10), PhotoFormat.PNG);
        }
        assertThat(raw).isEqualTo(new RawRecipeReading("Tarte aux pommes de mamie", new java.math.BigDecimal("6"),
                "dessert", List.of(new Ingredient(new java.math.BigDecimal("250"), "g", "farine"),
                        new Ingredient(null, null, "sel")),
                List.of("Mélanger la farine."), List.of("automne")));
    }

    @Test
    void anUrlEndingWithASlashStillReachesApiChat() {
        try (OllamaRecipeReader reader = reader(url() + "/", Duration.ofSeconds(10))) {
            reader.read(image("jpg", 10, 10), PhotoFormat.JPEG);
        }
        assertThat(pathAsked.get()).isEqualTo("POST /api/chat");
    }

    @Test
    void aBlankOrInvalidUrlIsUnavailable() {
        for (String url : new String[] {"", "  ", null, "localhost:11434", "ftp://pc:11434", "http://"}) {
            try (OllamaRecipeReader reader = reader(url, Duration.ofSeconds(10))) {
                assertThat(failure(() -> reader.read(image("jpg", 10, 10), PhotoFormat.JPEG)))
                        .as(String.valueOf(url)).isEqualTo(RecipeErrorCode.READING_UNAVAILABLE);
            }
        }
        assertThat(pathAsked.get()).isNull();
    }

    @Test
    void aMissingModelOrAnyStatusNot2xxIsReadingFailed(CapturedOutput output) {
        // the status alone decides: the body would read as a recipe
        for (int refused : new int[] {404, 500, 503, 302}) {
            status = refused;
            try (OllamaRecipeReader reader = reader()) {
                assertThat(failure(() -> reader.read(image("jpg", 10, 10), PhotoFormat.JPEG)))
                        .as("status %d", refused).isEqualTo(RecipeErrorCode.READING_FAILED);
            }
        }
        // what Ollama answers for a model not pulled
        status = 404;
        answer = "{\"error\":\"model 'qwen3-vl:32b' not found\"}";
        try (OllamaRecipeReader reader = reader()) {
            assertThat(failure(() -> reader.read(image("jpg", 10, 10), PhotoFormat.JPEG)))
                    .isEqualTo(RecipeErrorCode.READING_FAILED);
        }
        assertThat(output.getAll()).contains("Ollama answered 404");
    }

    @Test
    void anUnreadableAnswerIsReadingFailed() {
        for (String unreadable : List.of("not json", "", "{}", "{\"message\": null}", "{\"message\": {}}",
                chat("Voici la recette : tarte"), chat("{\"title\": \"Tar"), chat("{\"servings\": \"six\"}"),
                chat("null"))) {
            answer = unreadable;
            try (OllamaRecipeReader reader = reader()) {
                assertThat(failure(() -> reader.read(image("jpg", 10, 10), PhotoFormat.JPEG)))
                        .as(unreadable).isEqualTo(RecipeErrorCode.READING_FAILED);
            }
        }
    }

    @Test
    void aComputerThatRefusesTheConnectionIsReadingFailed() throws IOException {
        int closedPort;
        try (ServerSocket socket = new ServerSocket(0, 1, InetAddress.getLoopbackAddress())) {
            closedPort = socket.getLocalPort();
        }
        try (OllamaRecipeReader reader = reader("http://127.0.0.1:" + closedPort, Duration.ofSeconds(5))) {
            assertThat(failure(() -> reader.read(image("jpg", 10, 10), PhotoFormat.JPEG)))
                    .isEqualTo(RecipeErrorCode.READING_FAILED);
        }
    }

    @Test
    void anAnswerLaterThanTheTimeoutIsReadingFailedAtTheTimeout() {
        hold = new CountDownLatch(1);
        long start = System.nanoTime();
        try (OllamaRecipeReader reader = reader(url(), Duration.ofMillis(300))) {
            assertThat(failure(() -> reader.read(image("jpg", 10, 10), PhotoFormat.JPEG)))
                    .isEqualTo(RecipeErrorCode.READING_FAILED);
        }
        assertThat(Duration.ofNanos(System.nanoTime() - start)).isLessThan(Duration.ofSeconds(5));
    }

    @Test
    void neitherTheImageNorTheTextReadIsEverLogged(CapturedOutput output) {
        byte[] photo = image("jpg", 30, 20);
        String base64 = Base64.getEncoder().encodeToString(photo);
        try (OllamaRecipeReader reader = reader()) {
            reader.read(photo, PhotoFormat.JPEG);
            answer = chat("{\"title\": \"Tarte aux pommes de mamie\", \"servings\": \"six\"}");
            failure(() -> reader.read(photo, PhotoFormat.JPEG));
            status = 404;
            answer = "{\"error\":\"Tarte aux pommes de mamie\"}";
            failure(() -> reader.read(photo, PhotoFormat.JPEG));
        }
        assertThat(output.getAll()).contains("Reading a photo failed")
                .doesNotContain(base64.substring(0, 40))
                .doesNotContain("Tarte aux pommes")
                .doesNotContain("Mélanger");
    }
}
