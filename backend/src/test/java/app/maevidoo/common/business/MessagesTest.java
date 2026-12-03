package app.maevidoo.common.business;

import static org.assertj.core.api.Assertions.assertThat;

import java.io.IOException;
import java.io.InputStream;
import java.io.InputStreamReader;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.Properties;
import java.util.Set;
import java.util.TreeSet;
import java.util.regex.Matcher;
import java.util.regex.Pattern;
import java.util.stream.Stream;
import org.junit.jupiter.api.Test;

/**
 * AC-11: every message key quoted in the Java code exists in {@code messages.properties}.
 * Convention: a key is always written whole, between quotes, and starts with {@code error.}
 * (never built by concatenation), so that this test sees it.
 */
class MessagesTest {

    private static final Path SOURCES = Path.of("src/main/java");
    private static final Pattern KEY = Pattern.compile("\"(error\\.[A-Za-z0-9_.]+)\"");

    @Test
    void everyKeyUsedExistsInMessagesProperties() throws IOException {
        Set<String> used = usedKeys();
        Properties messages = new Properties();
        try (InputStream stream = getClass().getResourceAsStream("/messages.properties")) {
            assertThat(stream).as("messages.properties").isNotNull();
            messages.load(new InputStreamReader(stream, StandardCharsets.UTF_8));
        }
        // Safeguard: the scan really finds the keys (otherwise the test would pass empty).
        assertThat(used).contains("error.recipe.title.required", "error.internal_error.title");
        assertThat(used).allSatisfy(key -> assertThat(messages.getProperty(key)).as(key).isNotBlank());
    }

    private static Set<String> usedKeys() throws IOException {
        Set<String> keys = new TreeSet<>();
        try (Stream<Path> files = Files.walk(SOURCES)) {
            for (Path file : files.filter(f -> f.toString().endsWith(".java")).toList()) {
                Matcher m = KEY.matcher(Files.readString(file, StandardCharsets.UTF_8));
                while (m.find()) {
                    keys.add(m.group(1));
                }
            }
        }
        return keys;
    }
}
