package app.maevidoo.common.business;

import static org.assertj.core.api.Assertions.assertThat;

import org.junit.jupiter.api.Test;

class InputTextTest {

    @Test
    void trimStripsSpacesAroundLikeJavaScript() {
        assertThat(InputText.trim(" \t Œufs ﻿\n")).isEqualTo("Œufs");
        assertThat(InputText.trim("  a  b  ")).isEqualTo("a  b");
        assertThat(InputText.trim(null)).isNull();
        assertThat(InputText.trim("   ")).isEmpty();
    }

    @Test
    void cleanAlsoReducesInnerSpaces() {
        assertThat(InputText.clean("  Été \t  rapide ")).isEqualTo("Été rapide");
        assertThat(InputText.clean("huile  d'olive")).isEqualTo("huile d'olive");
        assertThat(InputText.clean(null)).isNull();
    }

    @Test
    void isTextRefusesControlCharactersButSpacesAndLoneSurrogates() {
        assertThat(InputText.isText("sel fin\tde Guérande 😀\n")).isTrue();
        assertThat(InputText.isText("sel\u0007")).isFalse();
        assertThat(InputText.isText("\u0000")).isFalse();
        assertThat(InputText.isText("\u0085")).isFalse();
        assertThat(InputText.isText("a\ud83d")).isFalse();
        assertThat(InputText.isText("\ude00a")).isFalse();
    }

    @Test
    void isTextRefusesTheSeparatorsAndOtherSpacingControlsButKeepsTabLineEndsAndNoBreakSpace() {
        for (char c = '\u001C'; c <= '\u001F'; c++) {
            assertThat(InputText.isText("sel" + c)).as("U+%04X", (int) c).isFalse();
        }
        assertThat(InputText.isText("sel\u000B")).isFalse();
        assertThat(InputText.isText("sel\u000C")).isFalse();
        assertThat(InputText.isText("sel\tfin\r\n")).isTrue();
        assertThat(InputText.isText("sel\u00A0fin")).isTrue();
        assertThat(InputText.withoutControls("s\u001Ce\u001Fl\t")).isEqualTo("sel\t");
    }

    @Test
    void withoutControlsDropsWhatIsTextRefuses() {
        assertThat(InputText.withoutControls("s\u0007el 😀\ud83d\t")).isEqualTo("sel 😀\t");
        assertThat(InputText.withoutControls("sel")).isEqualTo("sel");
        assertThat(InputText.withoutControls(null)).isNull();
    }
}
