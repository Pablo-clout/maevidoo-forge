package app.maevidoo.common.data;

import static org.assertj.core.api.Assertions.assertThat;

import org.junit.jupiter.api.Test;

class TextFoldTest {

    @Test
    void lowerCaseWithoutAccents() {
        assertThat(TextFold.fold("Crème BRÛLÉE")).isEqualTo("creme brulee");
        assertThat(TextFold.fold("Façon grand-mère")).isEqualTo("facon grand-mere");
    }

    @Test
    void ligaturesAreSpelledOut() {
        assertThat(TextFold.fold("Œufs")).isEqualTo("oeufs");
        assertThat(TextFold.fold("œufs")).isEqualTo("oeufs");
        assertThat(TextFold.fold("Cæsar")).isEqualTo("caesar");
        assertThat(TextFold.fold("Straße")).isEqualTo("strasse");
    }

    @Test
    void combiningMarksAloneFoldToNothing() {
        assertThat(TextFold.fold("́́")).isEmpty();
    }

    @Test
    void aFoldCanBeLongerThanTheText() {
        assertThat(TextFold.fold("각").length()).isEqualTo(3); // Hangul syllable → 3 jamo under NFD
    }
}
