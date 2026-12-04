package app.maevidoo.nutrition.data;

import java.io.IOException;
import java.io.InputStream;
import java.io.UncheckedIOException;
import java.nio.charset.StandardCharsets;
import java.util.ArrayList;
import java.util.List;
import org.springframework.core.io.ClassPathResource;

/**
 * Reads a CSV data file of the zone (RFC 4180: comma, double quotes, {@code ""} for a quote) from the class path.
 * A line starting with {@code #} is a comment. The first remaining line is the header, checked against
 * the expected one. A broken file stops the start-up: the data ship with the code.
 */
final class CsvFile {

    private static final char SEPARATOR = ',';
    private static final char QUOTE = '"';
    private static final char COMMENT = '#';

    private CsvFile() {
    }

    /** The rows after the header, each with as many fields as the header. */
    static List<List<String>> read(String path, List<String> header) {
        List<List<String>> rows = parse(path, load(path));
        if (rows.isEmpty() || !rows.getFirst().equals(header)) {
            throw new IllegalStateException(path + ": header must be " + header);
        }
        List<List<String>> body = rows.subList(1, rows.size());
        for (int i = 0; i < body.size(); i++) {
            if (body.get(i).size() != header.size()) {
                throw new IllegalStateException(path + ": row " + (i + 1) + " has " + body.get(i).size()
                        + " fields, expected " + header.size());
            }
        }
        return List.copyOf(body);
    }

    private static String load(String path) {
        try (InputStream stream = new ClassPathResource(path).getInputStream()) {
            return new String(stream.readAllBytes(), StandardCharsets.UTF_8);
        } catch (IOException e) {
            throw new UncheckedIOException("cannot read " + path, e);
        }
    }

    static List<List<String>> parse(String path, String text) {
        List<List<String>> rows = new ArrayList<>();
        List<String> row = new ArrayList<>();
        StringBuilder field = new StringBuilder();
        boolean quoted = false;
        boolean rowStart = true;
        int i = 0;
        while (i < text.length()) {
            char c = text.charAt(i);
            if (rowStart && !quoted && c == COMMENT) {
                int end = text.indexOf('\n', i);
                i = end < 0 ? text.length() : end + 1;
                continue;
            }
            rowStart = false;
            if (quoted) {
                if (c == QUOTE && i + 1 < text.length() && text.charAt(i + 1) == QUOTE) {
                    field.append(QUOTE);
                    i++;
                } else if (c == QUOTE) {
                    quoted = false;
                } else {
                    field.append(c);
                }
            } else if (c == QUOTE) {
                quoted = true;
            } else if (c == SEPARATOR) {
                row.add(field.toString());
                field.setLength(0);
            } else if (c == '\n' || c == '\r') {
                if (c == '\r' && i + 1 < text.length() && text.charAt(i + 1) == '\n') {
                    i++;
                }
                row.add(field.toString());
                field.setLength(0);
                rows.add(List.copyOf(row));
                row.clear();
                rowStart = true;
            } else {
                field.append(c);
            }
            i++;
        }
        if (quoted) {
            throw new IllegalStateException(path + ": a quoted field is not closed");
        }
        if (!rowStart) {
            row.add(field.toString());
            rows.add(List.copyOf(row));
        }
        return rows;
    }
}
