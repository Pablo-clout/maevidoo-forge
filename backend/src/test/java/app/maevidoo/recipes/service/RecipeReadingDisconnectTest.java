package app.maevidoo.recipes.service;

import static app.maevidoo.recipes.business.PhotoImageTest.image;
import static org.assertj.core.api.Assertions.assertThat;

import java.io.ByteArrayOutputStream;
import java.io.IOException;
import java.io.OutputStream;
import java.net.InetAddress;
import java.net.Socket;
import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.nio.charset.StandardCharsets;
import java.time.Duration;
import java.util.concurrent.TimeUnit;
import org.junit.jupiter.api.AfterAll;
import org.junit.jupiter.api.Test;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.test.web.server.LocalServerPort;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.context.DynamicPropertyRegistry;
import org.springframework.test.context.DynamicPropertySource;

/**
 * A3 of the end review of import-photo: the real server (Tomcat on a free port) and a simulated Ollama that sees
 * its connection. When the cook goes away (« Annuler », leaving the screen: the browser closes the connection),
 * the reading stops and the connection to Ollama is closed, so Ollama stops generating and the next photo does
 * not wait behind it. A reading that takes longer than a few probes still answers as before.
 */
@SpringBootTest(webEnvironment = SpringBootTest.WebEnvironment.RANDOM_PORT)
@ActiveProfiles("test")
class RecipeReadingDisconnectTest {

    private static final String BOUNDARY = "----maevidoo-reading";
    private static final SlowOllama OLLAMA = start();

    @LocalServerPort
    int port;

    private static SlowOllama start() {
        try {
            return SlowOllama.silent();
        } catch (IOException e) {
            throw new IllegalStateException(e);
        }
    }

    @DynamicPropertySource
    static void ollamaIsTheSimulatedOne(DynamicPropertyRegistry registry) {
        registry.add("maevidoo.reading.ollama.url", OLLAMA::url);
    }

    @AfterAll
    static void stopOllama() throws IOException {
        OLLAMA.close();
    }

    private static byte[] multipart(byte[] photo) throws IOException {
        ByteArrayOutputStream body = new ByteArrayOutputStream();
        body.write(("--" + BOUNDARY + "\r\nContent-Disposition: form-data; name=\"file\"; filename=\"page.jpg\"\r\n"
                + "Content-Type: image/jpeg\r\n\r\n").getBytes(StandardCharsets.US_ASCII));
        body.write(photo);
        body.write(("\r\n--" + BOUNDARY + "--\r\n").getBytes(StandardCharsets.US_ASCII));
        return body.toByteArray();
    }

    @Test
    void aClientThatGoesAwayStopsTheReadingAndClosesTheConnectionToOllama() throws Exception {
        OLLAMA.next(null, Duration.ZERO);
        byte[] body = multipart(image("jpg", 20, 20));
        try (Socket browser = new Socket(InetAddress.getLoopbackAddress(), port)) {
            OutputStream out = browser.getOutputStream();
            out.write(("POST /api/recipes/readings HTTP/1.1\r\nHost: localhost\r\n"
                    + "Content-Type: multipart/form-data; boundary=" + BOUNDARY + "\r\n"
                    + "Content-Length: " + body.length + "\r\n\r\n").getBytes(StandardCharsets.US_ASCII));
            out.write(body);
            out.flush();
            assertThat(OLLAMA.received.await(10, TimeUnit.SECONDS)).as("the reading reached Ollama").isTrue();
        }
        // the browser closed its connection (« Annuler »): a probe sees it, the reading is interrupted
        assertThat(OLLAMA.closed.await(10, TimeUnit.SECONDS)).as("Ollama sees its connection closed").isTrue();
    }

    @Test
    void aReadingLongerThanAFewProbesStillAnswersTheDraft() throws Exception {
        OLLAMA.next(OllamaRecipeReaderTest.chat(OllamaRecipeReaderTest.RECIPE),
                ReadingRunner.PROBE.multipliedBy(3));
        HttpRequest request = HttpRequest.newBuilder(URI.create("http://127.0.0.1:" + port + "/api/recipes/readings"))
                .header("Content-Type", "multipart/form-data; boundary=" + BOUNDARY)
                .POST(HttpRequest.BodyPublishers.ofByteArray(multipart(image("jpg", 20, 20))))
                .build();
        try (HttpClient client = HttpClient.newHttpClient()) {
            HttpResponse<String> response = client.send(request, HttpResponse.BodyHandlers.ofString());
            assertThat(response.statusCode()).isEqualTo(200);
            assertThat(response.body()).contains("\"title\":\"Tarte aux pommes de mamie\"");
        }
    }
}
