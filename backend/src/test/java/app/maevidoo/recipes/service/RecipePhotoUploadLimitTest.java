package app.maevidoo.recipes.service;

import static org.assertj.core.api.Assertions.assertThat;

import app.maevidoo.recipes.business.PhotoService;
import com.jayway.jsonpath.JsonPath;
import java.io.ByteArrayOutputStream;
import java.io.IOException;
import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.nio.charset.StandardCharsets;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.ValueSource;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.servlet.autoconfigure.MultipartProperties;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.test.web.server.LocalServerPort;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.test.context.ActiveProfiles;

/**
 * AC-2: the multipart limit of the real server (Tomcat) — which MockMvc does not go through — answers
 * 400 {@code too_long} on {@code file}, never a 413 nor a 500.
 */
@SpringBootTest(webEnvironment = SpringBootTest.WebEnvironment.RANDOM_PORT)
@ActiveProfiles("test")
class RecipePhotoUploadLimitTest {

    private static final String BOUNDARY = "photo-boundary-7d1f";

    @LocalServerPort
    int port;

    @Autowired
    JdbcTemplate jdbc;

    @Autowired
    MultipartProperties multipart;

    @Test
    void theMultipartLimitIsTheLimitOfAPhoto() {
        assertThat(multipart.getMaxFileSize().toBytes()).isEqualTo(PhotoService.MAX_BYTES);
        assertThat(multipart.getMaxRequestSize().toBytes()).isGreaterThan(PhotoService.MAX_BYTES);
    }

    @ParameterizedTest
    @ValueSource(ints = {PhotoService.MAX_BYTES + 1, 6 * 1024 * 1024 + 1, 8 * 1024 * 1024, 20 * 1024 * 1024})
    void overTheLimitGives400TooLongOnFile(int length) throws Exception {
        long recipe = recipe();
        HttpResponse<String> response = upload(recipe, new byte[length]);
        assertThat(response.statusCode()).isEqualTo(400);
        assertThat(response.headers().firstValue("Content-Type")).hasValueSatisfying(
                type -> assertThat(type).startsWith("application/problem+json"));
        assertThat((String) JsonPath.read(response.body(), "$.code")).isEqualTo("invalid_input");
        assertThat((String) JsonPath.read(response.body(), "$.errors[0].field")).isEqualTo("file");
        assertThat((String) JsonPath.read(response.body(), "$.errors[0].code")).isEqualTo("too_long");
        // The same text as when the service refuses the file itself (RecipePhotoApiTest).
        assertThat((String) JsonPath.read(response.body(), "$.errors[0].message"))
                .isEqualTo("Le fichier envoyé ne doit pas dépasser 5 Mo.");
        assertThat(jdbc.queryForObject("select count(*) from recipe_photo where recipe_id = ?", Long.class, recipe))
                .isZero();
    }

    @Test
    void atTheLimitTheServerReadsTheFile() throws Exception {
        long recipe = recipe();
        // 5 242 880 bytes that are not an image: through the multipart limit, refused by the content check.
        HttpResponse<String> response = upload(recipe, new byte[PhotoService.MAX_BYTES]);
        assertThat(response.statusCode()).isEqualTo(400);
        assertThat((String) JsonPath.read(response.body(), "$.errors[0].code")).isEqualTo("format");
    }

    @Test
    void aBrokenMultipartBodyIsUnreadable() throws Exception {
        long recipe = recipe();
        HttpResponse<String> response = send(recipe, ("--" + BOUNDARY + "\r\nContent-Disposition: form-da")
                .getBytes(StandardCharsets.US_ASCII));
        assertThat(response.statusCode()).isEqualTo(400);
        assertThat((String) JsonPath.read(response.body(), "$.code")).isEqualTo("unreadable_request");
    }

    private long recipe() throws IOException, InterruptedException {
        jdbc.update("delete from recipe");
        HttpRequest request = HttpRequest.newBuilder(uri("/api/recipes"))
                .header("Content-Type", "application/json")
                .POST(HttpRequest.BodyPublishers.ofString(RecipeApiTest.body("\"Tarte\"", "4")))
                .build();
        HttpResponse<String> response = HttpClient.newHttpClient().send(request, HttpResponse.BodyHandlers.ofString());
        assertThat(response.statusCode()).isEqualTo(201);
        return ((Number) JsonPath.read(response.body(), "$.id")).longValue();
    }

    private HttpResponse<String> upload(long recipe, byte[] file) throws IOException, InterruptedException {
        ByteArrayOutputStream body = new ByteArrayOutputStream();
        body.write(("--" + BOUNDARY + "\r\n"
                + "Content-Disposition: form-data; name=\"file\"; filename=\"photo.jpg\"\r\n"
                + "Content-Type: image/jpeg\r\n\r\n").getBytes(StandardCharsets.US_ASCII));
        body.write(file);
        body.write(("\r\n--" + BOUNDARY + "--\r\n").getBytes(StandardCharsets.US_ASCII));
        return send(recipe, body.toByteArray());
    }

    private HttpResponse<String> send(long recipe, byte[] body) throws IOException, InterruptedException {
        HttpRequest request = HttpRequest.newBuilder(uri("/api/recipes/" + recipe + "/photos"))
                .header("Content-Type", "multipart/form-data; boundary=" + BOUNDARY)
                .POST(HttpRequest.BodyPublishers.ofByteArray(body))
                .build();
        return HttpClient.newHttpClient().send(request, HttpResponse.BodyHandlers.ofString());
    }

    private URI uri(String path) {
        return URI.create("http://127.0.0.1:" + port + path);
    }
}
