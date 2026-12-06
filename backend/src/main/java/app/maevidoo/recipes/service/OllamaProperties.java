package app.maevidoo.recipes.service;

import java.time.Duration;
import org.springframework.boot.context.properties.ConfigurationProperties;

/**
 * Settings of the reading of a photo by Ollama ({@code maevidoo.reading.ollama.*}, defaults in
 * {@code application.properties}; {@code MAEVIDOO_READING_OLLAMA_URL} in the environment points to another
 * computer). A blank url means "Ollama off": a reading by Ollama answers 503 {@code reading_unavailable}.
 * Every other setting is checked when the application starts: a missing or wrong one stops it with its name.
 *
 * @param url            where Ollama listens ({@code http://localhost:11434}); {@code /api/chat} is added to it
 * @param model          the vision model Ollama serves ({@code qwen3-vl:32b}); it must have been pulled
 * @param timeout        the longest a reading may take before it fails with {@code reading_failed}
 * @param connectTimeout the longest the connection to Ollama may take (5 s): a computer asleep or off fails
 *                       fast, and Claude is offered without waiting for the whole {@code timeout}
 * @param keepAlive      how long Ollama keeps the model loaded after a reading ({@code 30m}): the next photo
 *                       does not wait for the model to load again
 * @param contextLength  the context window asked for ({@code options.num_ctx}, 8192 tokens): room for the image,
 *                       the instructions and a long recipe, where Ollama's default may cut the answer
 */
@ConfigurationProperties(OllamaProperties.PREFIX)
record OllamaProperties(String url, String model, Duration timeout, Duration connectTimeout, String keepAlive,
        Integer contextLength) {

    static final String PREFIX = "maevidoo.reading.ollama";

    OllamaProperties {
        ReadingProperties.require(model != null && !model.isBlank(), PREFIX + ".model", "must not be blank");
        ReadingProperties.require(ReadingProperties.positive(timeout), PREFIX + ".timeout", "must be over 0");
        ReadingProperties.require(ReadingProperties.positive(connectTimeout), PREFIX + ".connect-timeout",
                "must be over 0");
        ReadingProperties.require(keepAlive != null && !keepAlive.isBlank(), PREFIX + ".keep-alive",
                "must not be blank");
        ReadingProperties.require(contextLength != null && contextLength > 0, PREFIX + ".context-length",
                "must be over 0");
    }

    /** Whether an url is configured (Ollama on). */
    boolean hasUrl() {
        return url != null && !url.isBlank();
    }
}
