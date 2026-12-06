package app.maevidoo.recipes.service;

import static app.maevidoo.recipes.business.PhotoImageTest.image;
import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.multipart;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import java.io.IOException;
import java.io.InputStream;
import java.io.InputStreamReader;
import java.nio.charset.StandardCharsets;
import java.time.Duration;
import java.util.Properties;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.http.MediaType;
import org.springframework.mock.web.MockMultipartFile;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.web.servlet.MockMvc;

/**
 * AC-5 of import-photo/T01, AC-2/AC-3 of import-photo/T03: where the settings of the reading come from, and the
 * real readers without a key or an url (the test profile empties both: never a call to Anthropic nor to an Ollama
 * in a test) → 503 {@code reading_unavailable}.
 */
@SpringBootTest
@AutoConfigureMockMvc
@ActiveProfiles("test")
class RecipeReadingConfigurationTest {

    @Autowired
    MockMvc mvc;

    @Autowired
    ReadingProperties properties;

    @Autowired
    OllamaProperties ollama;

    private static Properties application() throws IOException {
        Properties application = new Properties();
        try (InputStream stream = RecipeReadingConfigurationTest.class.getResourceAsStream("/application.properties")) {
            application.load(new InputStreamReader(stream, StandardCharsets.UTF_8));
        }
        return application;
    }

    @Test
    void ollamaHasItsDefaultsAndTheTestProfileTurnsItOff() throws IOException {
        Properties application = application();
        assertThat(application.getProperty("maevidoo.reading.ollama.url")).isEqualTo("http://localhost:11434");
        assertThat(application.getProperty("maevidoo.reading.ollama.model")).isEqualTo("qwen3-vl:32b");
        assertThat(ollama.model()).isEqualTo("qwen3-vl:32b");
        assertThat(ollama.timeout()).isEqualTo(Duration.ofSeconds(120));
        assertThat(ollama.hasUrl()).isFalse();
    }

    @Test
    void withoutAnOllamaUrlTheDefaultReadingAnswers503ReadingUnavailable() throws Exception {
        mvc.perform(multipart(RecipeReadingApiTest.READINGS)
                        .file(new MockMultipartFile("file", "page.jpg", MediaType.IMAGE_JPEG_VALUE, image("jpg", 20, 20))))
                .andExpect(status().isServiceUnavailable())
                .andExpect(jsonPath("$.code").value("reading_unavailable"));
    }

    @Test
    void theKeyComesFromTheEnvironmentNeverFromTheRepository() throws IOException {
        assertThat(application().getProperty("maevidoo.reading.api-key")).isEqualTo("${ANTHROPIC_API_KEY:}");
    }

    @Test
    void modelAndTimeoutHaveTheirDefaults() {
        assertThat(properties.model()).isEqualTo("claude-opus-5-5");
        assertThat(properties.timeout()).isEqualTo(Duration.ofSeconds(60));
        assertThat(properties.hasApiKey()).isFalse();
    }

    @Test
    void withoutAKeyAClaudeReadingAnswers503ReadingUnavailable() throws Exception {
        mvc.perform(multipart(RecipeReadingApiTest.READINGS).queryParam("reader", "claude")
                        .file(new MockMultipartFile("file", "page.jpg", MediaType.IMAGE_JPEG_VALUE, image("jpg", 20, 20))))
                .andExpect(status().isServiceUnavailable())
                .andExpect(jsonPath("$.code").value("reading_unavailable"));
    }

    @Test
    void withoutAKeyAFileRefusedIsStill400() throws Exception {
        mvc.perform(multipart(RecipeReadingApiTest.READINGS))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.errors[0].code").value("required"));
    }
}
