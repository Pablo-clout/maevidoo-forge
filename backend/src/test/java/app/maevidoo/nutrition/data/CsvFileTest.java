package app.maevidoo.nutrition.data;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import java.util.List;
import org.junit.jupiter.api.Test;

class CsvFileTest {

    @Test
    void quotedFieldsCommentsAndLineEnds() {
        String text = "# a comment, with a comma\na,b\r\n\"x, \"\"y\"\"\",2\n3,\"line\nbreak\"";
        assertThat(CsvFile.parse("test", text)).containsExactly(
                List.of("a", "b"), List.of("x, \"y\"", "2"), List.of("3", "line\nbreak"));
    }

    @Test
    void anUnclosedQuoteStopsTheStartUp() {
        assertThatThrownBy(() -> CsvFile.parse("test", "a,\"b\n")).isInstanceOf(IllegalStateException.class);
    }
}
