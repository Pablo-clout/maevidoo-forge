package app.maevidoo.recipes.service;

import java.time.Duration;
import org.springframework.boot.context.properties.ConfigurationProperties;

/**
 * Settings of the reading of a photo by Ollama ({@code maevidoo.reading.ollama.*}, defaults in
 * {@code application.properties}; {@code MAEVIDOO_READING_OLLAMA_URL} in the environment points to another
 * computer). A blank url means "Ollama off": a reading by Ollama answers 503 {@code reading_unavailable}.
 *
 * @param url     where Ollama listens ({@code http://localhost:11434}); {@code /api/chat} is added to it
 * @param model   the vision model Ollama serves ({@code qwen3-vl:32b}); it must have been pulled
 * @param timeout the longest a reading may take before it fails with {@code reading_failed}
 */
@ConfigurationProperties(OllamaProperties.PREFIX)
record OllamaProperties(String url, String model, Duration timeout) {

    static final String PREFIX = "maevidoo.reading.ollama";

    /** Whether an url is configured (Ollama on). */
    boolean hasUrl() {
        return url != null && !url.isBlank();
    }
}
