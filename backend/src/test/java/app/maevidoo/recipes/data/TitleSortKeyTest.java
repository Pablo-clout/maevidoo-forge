package app.maevidoo.recipes.data;

import static org.assertj.core.api.Assertions.assertThat;

import org.junit.jupiter.api.Test;

class TitleSortKeyTest {

    @Test
    void lowerCaseWithoutAccents() {
        assertThat(TitleSortKey.of("Éclair au CAFÉ")).isEqualTo("eclair au cafe");
        assertThat(TitleSortKey.of("Crème brûlée")).isEqualTo("creme brulee");
        assertThat(TitleSortKey.of("Façon grand-mère")).isEqualTo("facon grand-mere");
    }

    @Test
    void ligaturesAreSpelledOut() {
        assertThat(TitleSortKey.of("Œufs à la neige")).isEqualTo("oeufs a la neige");
        assertThat(TitleSortKey.of("Cæsar")).isEqualTo("caesar");
    }

    @Test
    void aLongKeyIsCut() {
        assertThat(TitleSortKey.of("œ".repeat(300))).hasSize(TitleSortKey.MAX_LENGTH);
    }
}
