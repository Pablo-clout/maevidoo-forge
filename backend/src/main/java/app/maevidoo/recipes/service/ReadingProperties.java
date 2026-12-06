package app.maevidoo.recipes.service;

import java.time.Duration;
import org.springframework.boot.context.properties.ConfigurationProperties;

/**
 * Settings of the reading of a photo by Claude ({@code maevidoo.reading.*}, defaults in
 * {@code application.properties}). The key comes from the environment ({@code ANTHROPIC_API_KEY}), never from
 * the repository; blank means "reading off": the route answers 503 {@code reading_unavailable}. The model and
 * the timeout are checked when the application starts: a missing or wrong one stops it with its name (checked
 * here rather than with Bean Validation: two records do not justify a new dependency, and the check also holds
 * for a record built in a test).
 *
 * @param apiKey  the Anthropic API key; never logged nor printed ({@link #toString()} hides it)
 * @param model   the Claude model that reads ({@code claude-opus-5-5})
 * @param timeout the longest a reading may take before it fails with {@code reading_failed}
 */
@ConfigurationProperties(ReadingProperties.PREFIX)
record ReadingProperties(String apiKey, String model, Duration timeout) {

    static final String PREFIX = "maevidoo.reading";
    private static final String HIDDEN = "***";

    ReadingProperties {
        require(model != null && !model.isBlank(), PREFIX + ".model", "must not be blank");
        require(positive(timeout), PREFIX + ".timeout", "must be over 0");
    }

    /** Stops the start with the name of the wrong setting (its value is not quoted: it may be a secret). */
    static void require(boolean valid, String name, String rule) {
        if (!valid) {
            throw new IllegalArgumentException(name + " " + rule);
        }
    }

    static boolean positive(Duration duration) {
        return duration != null && duration.isPositive();
    }

    /** Whether a key is configured (reading on). */
    boolean hasApiKey() {
        return apiKey != null && !apiKey.isBlank();
    }

    @Override
    public String toString() {
        return "ReadingProperties[apiKey=" + (hasApiKey() ? HIDDEN : "") + ", model=" + model
                + ", timeout=" + timeout + "]";
    }
}
